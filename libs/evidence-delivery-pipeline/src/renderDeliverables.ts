import { posix } from 'node:path';
import {
  WORKSPACE_RELATIVE_PATHS,
  type openWorkspace,
  type ResolvedWorkspaceConfig,
} from '@evidence/model-io';
import { readWorkspaceDeliverableInputs } from './workspaceConfig.js';
import type {
  DeliveryProjectionPolicy,
  DomainModelDocument,
} from '@evidence/schema';
import {
  buildDelivery,
  splitOpenApiContract,
  type ApiSelectionDocument,
  type Diagnostic,
  hasErrors,
  assertOpenApiContract,
  releaseFilesOf,
} from '@evidence/api';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import { indexPaths, renderAcceptanceSuite } from '@evidence/acceptance';
import {
  renderAgentsEntryBlock,
  renderWorkspaceIndex,
} from './workspaceIndex.js';

function validatedDelivery(
  model: DomainModelDocument,
  selection?: ApiSelectionDocument,
  policy?: DeliveryProjectionPolicy,
  includeExample?: Parameters<typeof buildDelivery>[3],
) {
  const delivery = buildDelivery(model, selection, policy, includeExample);
  if (hasErrors(delivery.diagnostics))
    throw new Error(
      delivery.diagnostics
        .map((item) => `${item.code}: ${item.message}`)
        .join('\n'),
    );
  return delivery;
}

/** Compile a baseline through the same delivery validation as an export. */
export async function compileWorkspaceAcceptanceBaseline(
  workspace: ReturnType<typeof openWorkspace>,
  model: DomainModelDocument,
) {
  const { effectiveConfig, selection } =
    readWorkspaceDeliverableInputs(workspace);
  const delivery = validatedDelivery(
    model,
    selection,
    effectiveConfig.delivery,
    () => false,
  );
  await assertOpenApiContract(delivery.openapi);
  return projectAcceptanceTests(
    model,
    delivery.routes,
    undefined,
    delivery.openapi,
    {
      delivery,
      execution: {
        auth: effectiveConfig.delivery.auth,
        acceptance: effectiveConfig.acceptance,
      },
    },
  );
}

export function compileWorkspaceStoryReadiness(
  workspace: ReturnType<typeof openWorkspace>,
  model: DomainModelDocument,
) {
  const {
    effectiveConfig: { delivery, acceptance },
    selection,
  } = readWorkspaceDeliverableInputs(workspace);
  const snapshot = buildDelivery(model, selection, delivery, () => false);
  return projectAcceptanceTests(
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
}

/** Compile everything before the caller atomically publishes a single output tree. */
export async function renderDeliverables(
  model: DomainModelDocument,
  options: {
    openapi: boolean;
    tests: boolean;
    selection?: ApiSelectionDocument;
    effectiveConfig?: ResolvedWorkspaceConfig;
    rulePaths?: ReadonlyMap<string, string>;
  },
) {
  const candidate = validatedDelivery(
    model,
    options.selection,
    options.effectiveConfig?.delivery,
    () => false,
  );
  const projection = projectAcceptanceTests(
    model,
    candidate.routes,
    undefined,
    candidate.openapi,
    {
      delivery: candidate,
      readinessOnly: !options.tests,
      ...(options.effectiveConfig && {
        execution: {
          auth: options.effectiveConfig.delivery.auth,
          acceptance: options.effectiveConfig.acceptance,
        },
      }),
    },
  );
  const exampleRefs = new Set(
    projection.flows.flatMap((flow) =>
      flow.origin === 'authored'
        ? [
            ...flow.steps.map(({ ref }) => ref),
            ...flow.domainSeeds.map(({ ref }) => ref),
          ]
        : [],
    ),
  );
  const delivery = validatedDelivery(
    model,
    options.selection,
    options.effectiveConfig?.delivery,
    (example) => exampleRefs.has(`${example.storyId}#${example.stepId}`),
  );
  const files: Record<string, string> = {};
  const split = splitOpenApiContract(delivery.openapi);
  await assertOpenApiContract(split.files);
  const releaseFiles = options.openapi
    ? Object.fromEntries(
        releaseFilesOf(delivery, split).map(({ path, content }) => [
          path,
          content,
        ]),
      )
    : {};
  if (options.tests)
    Object.assign(
      files,
      renderAcceptanceSuite(projection, {
        sourceUrl: posix.relative(
          WORKSPACE_RELATIVE_PATHS.acceptanceDir,
          indexPaths.openapiEntryFile,
        ),
        indexContext: { delivery, model, split, rulePaths: options.rulePaths },
      }),
    );
  const warnings: Diagnostic[] = delivery.diagnostics.filter(
    (issue) => issue.severity === 'warning',
  );
  for (const story of [
    ...projection.partialStories,
    ...projection.incompleteStories,
  ])
    warnings.push({
      severity: 'warning',
      code: 'STORY_ACCEPTANCE_FRONTIER',
      targetRef: story.storyId,
      message: `${story.storyId}: 已生成 ${story.compiledPrefixLength}/${story.totalSteps} 步；第 ${story.frontierStepSequence} 步：${story.steps[story.compiledPrefixLength]?.ownGaps.map(({ message }) => message).join('；')}`,
    });
  return {
    files,
    releaseFiles,
    workspaceIndex: {
      path: indexPaths.workspaceIndexFile,
      content: renderWorkspaceIndex(),
    },
    agentsEntryBlock: renderAgentsEntryBlock(),
    contexts: delivery.contexts,
    warnings,
    endpointCount: delivery.routes.length,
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
