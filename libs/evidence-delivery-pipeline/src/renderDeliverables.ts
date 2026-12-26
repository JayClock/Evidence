import {
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  type openWorkspace,
  type ResolvedWorkspaceConfig,
} from '@evidence/model-io';
import {
  pendingAssumptionsOf,
  projectModelStories,
} from '@evidence/model-core';
import { publishStoryReports } from './storyReferences.js';
import {
  createScalarDocumentationProjector,
  documentationDigests,
  type DocumentationFiles,
  type DocumentationProjector,
} from './documentationProjector.js';
import { readWorkspaceDeliverableInputs } from './workspaceConfig.js';
import {
  digestBytes,
  prettyCanonicalJson,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  implementationQuerySchema,
  type ImplementationQuery,
} from '@evidence/delivery-contracts';
import {
  buildDelivery,
  protectStoryRemovals,
  type DeliveryContract,
  type RemovalDecision,
  buildDeliveryWithExamples,
  deliveryStatusFile,
  openApiEntry,
  openApiFile,
  type Diagnostic,
  type EvidenceApiSnapshot,
  hasErrors,
  assertOpenApiContract,
  releaseFilesOf,
  releaseTopologyFile,
} from '@evidence/api';
import { bindOpenApiOperations } from '@evidence/api/delivery';
import {
  compileAcceptancePlan,
  projectAcceptanceTests,
  projectCompiledExample,
  readCompiledAcceptancePlan,
  type AcceptanceSnapshot,
} from '@evidence/acceptance-compiler';
import {
  buildImplementationContext,
  implementationView,
  type ImplementationContextView,
} from '@evidence/acceptance-compiler/implementation';
import { bindDefaultProduct } from '@evidence/acceptance-compiler/products';
import {
  projectImplementationArtifacts,
  implementationVerificationDigest,
  renderAcceptanceManifest,
  suiteManifest,
  type ImplementationPublicationInput,
} from '@evidence/acceptance';
import { publishNavigation } from './publishedMarkdown.js';
import { renderDevelopment, type DevelopmentManifest } from './development.js';

const registeredReleaseFiles = bindDefaultProduct(
  'export',
  'openapi.single',
  'api.releaseFilesOf',
  bindDefaultProduct(
    'export',
    'api.relationships',
    'api.releaseFilesOf',
    releaseFilesOf,
  ),
);
const registeredStoryReports = bindDefaultProduct(
  'export',
  'story.reports',
  'pipeline.renderStoryReports',
  publishStoryReports,
);
const renderRegisteredDocumentation = bindDefaultProduct(
  'export',
  'documentation.offline',
  'pipeline.documentationProjector',
  createScalarDocumentationProjector(),
);
const renderDeliveryStatus = bindDefaultProduct(
  'export',
  'delivery.status',
  'pipeline.renderDeliverables',
  prettyCanonicalJson,
);

function validatedDelivery(delivery: EvidenceApiSnapshot) {
  if (hasErrors(delivery.diagnostics))
    throw new Error(
      delivery.diagnostics
        .map((item) => `${item.code}: ${item.message}`)
        .join('\n'),
    );
  return delivery;
}

export function compileWorkspaceStoryContext(
  workspace: ReturnType<typeof openWorkspace>,
  model: DomainModelDocument,
) {
  const {
    effectiveConfig: { delivery, acceptance },
  } = readWorkspaceDeliverableInputs(workspace);
  const snapshot = buildDelivery(model, delivery, () => false);
  const readiness = projectAcceptanceTests(
    model,
    snapshot.routes,
    undefined,
    snapshot.openapi,
    {
      delivery: snapshot,
      execution: { auth: delivery.auth, acceptance },
      readinessOnly: true,
    },
  ).storyReadiness;
  return { readiness, delivery: snapshot };
}

interface ProjectionOptions {
  openapi: boolean;
  tests: boolean;
  effectiveConfig?: ResolvedWorkspaceConfig;
  isolatePrefixes?: boolean;
  previousDevelopment?: DevelopmentManifest;
  published?: DeliveryContract;
  existingRelease?: {
    document: Record<string, unknown>;
    bytes: Buffer;
    topology?: Buffer;
  };
  removal?: RemovalDecision;
  acceptanceSource?: AcceptanceSnapshot;
  sourcePaths?: ReadonlyMap<string, string>;
}

/** Reproduce the executable inputs without rendering or reading any project files. */
export async function projectDeliverables(
  model: DomainModelDocument,
  options: ProjectionOptions,
) {
  const previewsOnly = options.isolatePrefixes && !options.openapi;
  const {
    value: projection,
    delivery,
    apiContract,
  } = buildDeliveryWithExamples(
    model,
    {
      policy: options.effectiveConfig?.delivery,
      ...(!previewsOnly && {
        contractSnapshot: options.acceptanceSource ?? { kind: 'workspace' },
      }),
    },
    (candidate) => {
      if (!previewsOnly) validatedDelivery(candidate);
      const value = projectAcceptanceTests(
        model,
        candidate.routes,
        undefined,
        candidate.openapi,
        {
          delivery: candidate,
          readinessOnly: !options.tests || previewsOnly,
          isolatePrefixes: previewsOnly,
          ...(options.effectiveConfig && {
            execution: {
              auth: options.effectiveConfig.delivery.auth,
              acceptance: options.effectiveConfig.acceptance,
            },
          }),
        },
      );
      return { value, includeExample: projectCompiledExample(value) };
    },
  );
  if (!previewsOnly) validatedDelivery(delivery);
  if (options.published) await assertOpenApiContract(options.published);
  const contract =
    options.published && options.effectiveConfig
      ? protectStoryRemovals(
          options.published,
          delivery.openapi,
          options.effectiveConfig.delivery,
          options.removal,
        )
      : delivery.openapi;
  if (!previewsOnly) await assertOpenApiContract(contract);
  const compiledAcceptance =
    options.tests && !previewsOnly
      ? compileAcceptancePlan(
          model,
          projection,
          options.acceptanceSource,
          options.effectiveConfig?.delivery,
        )
      : undefined;
  const operationBindings =
    apiContract && bindOpenApiOperations(apiContract, contract);
  return {
    projection,
    compiledAcceptance,
    delivery,
    contract,
    apiContract,
    operationBindings,
  };
}

/** Use the same contract projection for live queries and staged publication. */
export async function projectWorkspaceImplementation(
  model: DomainModelDocument,
  options: Pick<
    ProjectionOptions,
    'effectiveConfig' | 'acceptanceSource' | 'sourcePaths'
  > & {
    publication?: boolean;
  } = {},
) {
  const { compiledAcceptance, delivery } = await projectDeliverables(model, {
    ...options,
    openapi: false,
    tests: true,
  });
  const { plan } = readCompiledAcceptancePlan(compiledAcceptance!);
  const input = { model, delivery, plan, sourcePaths: options.sourcePaths };
  return options.publication
    ? {
        kind: 'publication' as const,
        artifacts: projectImplementationArtifacts(input),
      }
    : {
        kind: 'live' as const,
        context: buildImplementationContext(input),
        delivery,
        plan,
      };
}

/** Query a captured authoring snapshot with the workspace's effective policy. */
export async function queryWorkspaceImplementation(
  rootPath: string,
  model: DomainModelDocument,
  query: ImplementationQuery,
  sourcePaths?: ReadonlyMap<string, string>,
): Promise<ImplementationContextView> {
  const request = implementationQuerySchema.parse(query);
  const projected = await projectWorkspaceImplementation(model, {
    effectiveConfig: resolveWorkspaceConfig(readWorkspaceConfig(rootPath)),
    sourcePaths,
  });
  if (projected.kind !== 'live')
    throw new Error('Expected a live implementation projection');
  return implementationView(
    projected.context,
    request,
    implementationVerificationDigest,
  );
}

function matchingPublishedOpenApi(
  current: DeliveryContract,
  { existingRelease, effectiveConfig }: ProjectionOptions,
): DeliveryContract | undefined {
  if (!existingRelease || !effectiveConfig) return;
  try {
    const withRetiredOperations = protectStoryRemovals(
      existingRelease.document as unknown as DeliveryContract,
      current,
      effectiveConfig.delivery,
    );
    if (
      existingRelease.bytes.equals(
        Buffer.from(openApiFile(withRetiredOperations).content),
      )
    )
      return withRetiredOperations;
  } catch {
    // A release that would require removal approval cannot supply current links.
  }
  return undefined;
}

/** Compile everything before the caller atomically publishes a single output tree. */
export async function renderDeliverables(
  model: DomainModelDocument,
  options: ProjectionOptions & {
    documentationProjector?: DocumentationProjector;
  },
) {
  const {
    projection,
    compiledAcceptance,
    delivery,
    contract,
    operationBindings,
  } = await projectDeliverables(model, options);
  const files: Record<string, string> = {};
  const pendingAssumptions = pendingAssumptionsOf(model);
  const releaseFiles: Record<string, string> = {};
  let documentationFiles: DocumentationFiles | undefined;
  if (options.openapi) {
    const outputs = registeredReleaseFiles(delivery, contract);
    for (const { path, content } of outputs) releaseFiles[path] = content;
    documentationFiles = (
      options.documentationProjector ?? renderRegisteredDocumentation
    )(releaseFiles[openApiEntry]!);
    releaseFiles[deliveryStatusFile] = renderDeliveryStatus({
      status: 'synced',
      modelId: delivery.modelId,
      modelDigest: delivery.digests.model,
      issues: delivery.diagnostics,
      pendingAssumptions,
      ...(documentationFiles && {
        documentation: documentationDigests(documentationFiles),
      }),
      outputs: Object.fromEntries(
        outputs.map(({ path, content }) => [path, digestBytes(content)]),
      ),
    });
  }
  const publishedContract = options.openapi
    ? contract
    : compiledAcceptance && matchingPublishedOpenApi(delivery.openapi, options);
  const openapiPublished = publishedContract !== undefined;
  const implementationDelivery =
    publishedContract && publishedContract !== delivery.openapi
      ? { ...delivery, openapi: publishedContract }
      : delivery;
  const publishedTargets = {
    openapi: openapiPublished,
    topology:
      options.openapi ||
      (openapiPublished &&
        options.existingRelease?.topology?.equals(
          Buffer.from(releaseTopologyFile(delivery).content),
        ) === true),
  };
  const implementationInput =
    compiledAcceptance &&
    ({
      model,
      plan: readCompiledAcceptancePlan(compiledAcceptance).plan,
      delivery: implementationDelivery,
      sourcePaths: options.sourcePaths,
      openApiPublication: openapiPublished ? 'release' : 'projection',
    } satisfies ImplementationPublicationInput);
  const implementation =
    implementationInput && projectImplementationArtifacts(implementationInput);
  if (implementation && implementationInput)
    Object.assign(files, implementation.acceptanceFiles, {
      [suiteManifest]: renderAcceptanceManifest(implementationInput.plan),
    });
  const developmentFiles = await renderDevelopment(
    delivery.modelId,
    options.effectiveConfig?.delivery.development,
    releaseFiles[openApiEntry],
    files['evidence-acceptance.json'],
    options.previousDevelopment,
  );
  const warnings: Diagnostic[] = delivery.diagnostics.filter(
    (issue) => issue.severity === 'warning',
  );
  for (const story of [
    ...projection.partialStories,
    ...projection.incompleteStories,
  ]) {
    warnings.push({
      severity: 'warning',
      code: 'STORY_ACCEPTANCE_FRONTIER',
      targetRef: story.storyId,
      message: `${story.storyId}: 已生成 ${story.compiledPrefixLength}/${story.totalSteps} 步；第 ${story.frontierStepSequence} 步待补齐：${story.steps[story.compiledPrefixLength]?.ownGaps.map(({ message }) => message).join('；')}`,
    });
  }
  const storyFiles = options.openapi
    ? registeredStoryReports(
        model,
        delivery,
        projectModelStories(model, {
          allFlows: true,
          readiness: projection.storyReadiness,
        }).projections,
      )
    : undefined;
  return {
    files,
    implementationInput,
    implementationFiles: implementation?.files,
    developmentFiles,
    releaseFiles,
    documentationFiles,
    requiredReleaseFiles: options.openapi ? [openApiEntry] : [],
    publishedTargets,
    acceptanceInput: compiledAcceptance && {
      compiled: compiledAcceptance,
      context: implementation!.context,
    },
    pendingAssumptions,
    storyFiles,
    ...publishNavigation(
      {
        modelId: delivery.modelId,
        modelDigest: delivery.digests.model,
        hasDomainStories: !!model.domainStories?.length,
        agents: options.effectiveConfig?.delivery.agentsMd ?? true,
        documentation: documentationFiles !== undefined,
      },
      storyFiles,
      releaseFiles,
      implementation?.files,
      files,
      developmentFiles,
    ),
    contexts: delivery.contexts,
    warnings,
    endpointCount:
      operationBindings?.data.operations.length ??
      Object.values(contract.paths).reduce(
        (count, methods) => count + Object.keys(methods).length,
        0,
      ),
    storyReadiness: projection.storyReadiness,
    flowCount: options.tests ? projection.flows.length : 0,
    authoredFlowCount: options.tests
      ? projection.flows.filter(({ origin }) => origin === 'authored').length
      : 0,
    ruleCounterexampleFlowCount: options.tests
      ? projection.flows.filter(
          ({ origin }) => origin === 'rule_counterexample',
        ).length
      : 0,
    derivedFlowCount: options.tests
      ? projection.flows.filter(({ origin }) => origin === 'derived').length
      : 0,
    stepCount: options.tests
      ? projection.flows.reduce((total, flow) => total + flow.steps.length, 0)
      : 0,
  };
}
