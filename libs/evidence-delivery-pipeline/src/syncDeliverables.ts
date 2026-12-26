import path from 'node:path';
import {
  assertAcceptanceDelivery,
  checkPublishedImplementationAssets,
  implementationByteDigest,
  validateImplementationManifest,
  verifyImplementationArtifacts,
  type ImplementationPublicationInput,
} from '@evidence/acceptance';
import {
  deliveryStatusFile,
  openApiEntry,
  publishedOpenApiPath,
  readOpenApiContract,
  readPublishedOpenApi,
  type DeliveryContract,
  type RemovalDecision,
} from '@evidence/api';
import {
  checkManagedFiles,
  checkWorkspacePath,
  entryAt,
  offlineDocumentationPage,
  readWorkspaceFile,
  readWorkspaceJson,
  readOfflineDocumentationDigests,
  verifyDirectoryOutput,
  withStagedOutputs,
  WORKSPACE_RELATIVE_PATHS,
  type workspacePaths,
} from '@evidence/model-io';
import {
  compactCanonicalJson,
  digestBytes,
  equalJsonData,
  isRecord,
  prettyCanonicalJson,
  type DomainModelDocument,
} from '@evidence/schema';
import { pendingAssumptionsOf } from '@evidence/model-core';
import {
  assertDeliveryProducts,
  renderDefaultWorkflows,
} from './defaultDeliveryProducts.js';
import {
  bindDefaultProduct,
  resolveExportProducts,
  type ExportProduct,
} from '@evidence/acceptance-compiler/products';
import type { ValidationReport } from '@evidence/acceptance-compiler/verification';
import type { githubActionsProjector } from './githubActionsProjector.js';
import { agentEntriesOf } from './publication/agentEntries.js';
import { includesPublication, markdownFile } from './publishedMarkdown.js';
import { renderDeliverables } from './renderDeliverables.js';
import {
  developmentChanges,
  developmentNavigation,
  readDevelopmentManifest,
  retiredDevelopmentFiles,
  type DevelopmentManifest,
  type DevelopmentSummary,
} from './development.js';
import {
  documentationDigests,
  type DocumentationProjector,
} from './documentationProjector.js';
import {
  renderAgentsEntryBlock,
  renderWorkspaceIndex,
} from './workspaceIndex.js';
import {
  readWorkspaceDeliverableInputs,
  type ResolveEffectiveConfigOptions,
} from './workspaceConfig.js';

type Workspace = ReturnType<typeof workspacePaths>;
type Files = Readonly<Record<string, string>>;
type Rendered = Awaited<ReturnType<typeof renderDeliverables>>;
const acceptanceDigests = 'evidence-output-digests.json';
const topologyFile = 'topology.json';

/** Record all plan and Bruno files in the same directory swap. */
const withAcceptanceDigests = bindDefaultProduct(
  'export',
  'acceptance.plan-digests',
  'pipeline.withAcceptanceDigests',
  function withAcceptanceDigests(files: Files): Files {
    const entries = Object.entries(files);
    return entries.length
      ? {
          ...files,
          [acceptanceDigests]: prettyCanonicalJson(
            Object.fromEntries(
              entries.map(([name, bytes]) => [name, digestBytes(bytes)]),
            ),
          ),
        }
      : files;
  },
);

type Inputs = ReturnType<typeof readWorkspaceDeliverableInputs>;
interface PlanOptions extends ResolveEffectiveConfigOptions {
  removal?: RemovalDecision;
  openapi?: boolean;
  tests?: boolean;
  verify?: boolean;
  /** Clear the previous generated suite when the last story is removed. */
  clearAcceptance?: boolean;
  inputs?: Inputs;
  sourcePaths?: ReadonlyMap<string, string>;
  render?: typeof renderDeliverables;
  documentationProjector?: DocumentationProjector;
  renderWorkflows?: typeof githubActionsProjector;
}

interface ReferencedRelease {
  modelId: string;
  digests: Files;
}

export interface WorkspaceDeliverablesPlan {
  modelId: string;
  implementationInput?: ImplementationPublicationInput;
  releaseFiles?: Files;
  releaseBaselineDigest?: string;
  referencedRelease?: ReferencedRelease;
  restoreReleaseStatusOnly?: boolean;
  storyFiles?: Files;
  documentationFiles?: Files;
  acceptanceFiles?: Files;
  implementationFiles?: Files;
  developmentFiles?: Files;
  development?: DevelopmentSummary;
  previousDevelopment?: DevelopmentManifest;
  retireDevelopment?: boolean;
  workflows?: Files;
  products: readonly ExportProduct[];
  workspaceIndex?: Rendered['workspaceIndex'];
  markdownManifest?: string;
  agentEntryBlock?: string;
  fullNavigation?: { workspaceIndex: string; agentEntryBlock: string };
  effectiveConfig: Inputs['effectiveConfig'];
  warnings: Rendered['warnings'];
  pendingAssumptions: Rendered['pendingAssumptions'];
  stats?: Pick<
    Rendered,
    | 'endpointCount'
    | 'flowCount'
    | 'stepCount'
    | 'authoredFlowCount'
    | 'ruleCounterexampleFlowCount'
    | 'derivedFlowCount'
  >;
}

function releaseBaseline(
  { root, release }: Workspace,
  modelId: string,
  verify: boolean,
  removal: RemovalDecision | undefined,
) {
  if (!removal) {
    const candidate = path.join(release, openApiEntry);
    checkWorkspacePath(root, candidate, 'file');
    // Verify reports the missing asset. Publication can restore it only if
    // checkReleaseOutput can reproduce the previously owned OpenAPI bytes.
    if (!entryAt(candidate)) return undefined;
  }
  const entry = publishedOpenApiPath(root);
  if (!entry) return undefined;
  const statusMissing = !entryAt(path.join(release, deliveryStatusFile));
  if (removal || (!verify && !statusMissing)) {
    const published = readPublishedOpenApi(root, modelId);
    return published && { ...published, restoreStatusOnly: false };
  }
  const { bytes, document } = readOpenApiContract(entry, (file) =>
    checkWorkspacePath(root, file, 'file'),
  );
  // Only read-only verification can use unowned bytes to reconstruct retired
  // operations. Recovery must reproduce every surviving release file from source.
  return {
    bytes,
    document: verify ? document : undefined,
    restoreStatusOnly: !verify,
  };
}

function partialRelease(
  workspace: Workspace,
  modelId: string,
  verify: boolean,
) {
  let contract: ReturnType<typeof readPublishedOpenApi>;
  try {
    contract = readPublishedOpenApi(workspace.root, modelId);
  } catch {
    // Tests-only can render from the model without a usable release.
    return undefined;
  }
  if (!contract) return undefined;
  let topology: Buffer | undefined;
  let documentation = false;
  try {
    topology = readWorkspaceFile(
      workspace.root,
      path.join(workspace.release, topologyFile),
    );
    if (verify && topology) {
      const status = readWorkspaceJson(
        workspace.root,
        path.join(workspace.release, deliveryStatusFile),
      );
      documentation =
        isRecord(status) &&
        isRecord(status.outputs) &&
        status.outputs[openApiEntry] === contract.digest &&
        !!readOfflineDocumentationDigests(status.documentation);
    }
  } catch {
    // An unavailable topology or status does not invalidate the verified OpenAPI file.
  }
  const topologyDigest = topology && digestBytes(topology);
  const topologyOwned = topologyDigest === contract.outputs[topologyFile];
  return {
    ...contract,
    topology: topologyOwned ? topology : undefined,
    topologyDigest: topologyOwned ? topologyDigest : undefined,
    documentation,
  };
}

/** Render and preflight all selected outputs without writing anything. */
export async function planWorkspaceDeliverables(
  workspace: Workspace,
  document: DomainModelDocument,
  options: PlanOptions,
): Promise<WorkspaceDeliverablesPlan> {
  const {
    inputs = readWorkspaceDeliverableInputs(workspace, options),
    verify = false,
    clearAcceptance = false,
    render = renderDeliverables,
  } = options;
  const { config, effectiveConfig } = inputs;
  const { agentsMd } = effectiveConfig.delivery;
  const { openapi, tests, agents, github, products } = resolveExportProducts({
    ...effectiveConfig.delivery,
    openapi: options.openapi,
    tests: options.tests,
    autoSyncWithoutStories:
      clearAcceptance &&
      !(
        document.stories.length ||
        document.readStories.length ||
        document.domainStories?.length
      ),
  });
  const published = openapi
    ? releaseBaseline(workspace, document.manifest.id, verify, options.removal)
    : undefined;
  if (options.removal && !published)
    throw new Error(
      'OPENAPI_BASELINE_MISSING: Removal review requires the published openapi.json. Rebuild it from the corresponding published model version.',
    );
  const existingRelease =
    tests && !openapi
      ? partialRelease(workspace, document.manifest.id, verify)
      : undefined;
  const retireDevelopment = openapi && (tests || clearAcceptance);
  const previousDevelopment =
    openapi || tests ? readDevelopmentManifest(workspace.root) : undefined;
  const rendered =
    openapi || tests
      ? await render(document, {
          openapi,
          tests,
          effectiveConfig,
          sourcePaths: options.sourcePaths,
          published: published?.document as unknown as
            | DeliveryContract
            | undefined,
          existingRelease,
          previousDevelopment: retireDevelopment
            ? undefined
            : previousDevelopment,
          removal: options.removal,
          documentationProjector: options.documentationProjector,
        })
      : undefined;
  if (tests) {
    if (!rendered?.acceptanceInput)
      throw new Error(
        'DEFAULT_PRODUCT_INPUT: required acceptance verification input for .evidence/acceptance',
      );
    assertAcceptanceDelivery(
      rendered.acceptanceInput.compiled,
      rendered.files,
      rendered.acceptanceInput.context,
    );
    if (!rendered.implementationInput || !rendered.implementationFiles)
      throw new Error(
        'DEFAULT_PRODUCT_INPUT: required implementation publication',
      );
    if (!verify) {
      const validation = verifyImplementationArtifacts(
        rendered.implementationInput,
        {
          readImplementation: (file) => rendered.implementationFiles?.[file],
          listImplementation: () => Object.keys(rendered.implementationFiles!),
          readAcceptance: (file) => rendered.files[file],
          readOpenApi: (file) =>
            openapi ? rendered.releaseFiles[file] : existingRelease?.bytes,
          ...(options.sourcePaths && {
            readModelSource: (file) =>
              readWorkspaceFile(
                workspace.root,
                path.join(workspace.model, file),
              ),
          }),
        },
      );
      if (validation.data.conclusion !== 'passed')
        throw new Error(
          `IMPLEMENTATION_ASSETS_INVALID: ${JSON.stringify(validation.data.findings)}`,
        );
    }
  }
  const plan: WorkspaceDeliverablesPlan = {
    modelId: document.manifest.id,
    developmentFiles: rendered?.developmentFiles,
    development: rendered && developmentNavigation(rendered.developmentFiles),
    previousDevelopment,
    retireDevelopment,
    implementationInput: verify ? rendered?.implementationInput : undefined,
    storyFiles: rendered?.storyFiles,
    releaseFiles: openapi ? rendered?.releaseFiles : undefined,
    documentationFiles: openapi ? rendered?.documentationFiles : undefined,
    releaseBaselineDigest: published && digestBytes(published.bytes),
    referencedRelease:
      existingRelease && rendered?.publishedTargets.openapi
        ? {
            modelId: existingRelease.modelId,
            digests: {
              [openApiEntry]: existingRelease.digest,
              ...(rendered.publishedTargets.topology &&
                existingRelease.topologyDigest !== undefined && {
                  [topologyFile]: existingRelease.topologyDigest,
                }),
            },
          }
        : undefined,
    restoreReleaseStatusOnly: published?.restoreStatusOnly,
    implementationFiles:
      rendered?.implementationFiles ?? (clearAcceptance ? {} : undefined),
    acceptanceFiles:
      tests && rendered
        ? withAcceptanceDigests(rendered.files)
        : clearAcceptance
          ? {}
          : undefined,
    workflows: github
      ? renderDefaultWorkflows(
          {
            agentsMd,
            workspaceDelivery: config.delivery,
            concurrency: effectiveConfig.acceptance.concurrency,
          },
          options.renderWorkflows,
        )
      : undefined,
    products,
    workspaceIndex: rendered?.workspaceIndex,
    markdownManifest: rendered?.markdownManifest,
    agentEntryBlock: agents ? rendered?.agentsEntryBlock : undefined,
    fullNavigation:
      verify &&
      openapi !== tests &&
      (openapi ||
        (rendered?.publishedTargets.openapi &&
          rendered.publishedTargets.topology))
        ? {
            workspaceIndex: renderWorkspaceIndex(
              !!document.domainStories?.length,
              {
                openapi: true,
                tests: true,
                documentation:
                  !!rendered?.documentationFiles ||
                  existingRelease?.documentation,
                development:
                  rendered && developmentNavigation(rendered.developmentFiles),
              },
            ),
            agentEntryBlock: renderAgentsEntryBlock(),
          }
        : undefined,
    effectiveConfig,
    warnings: rendered?.warnings ?? [],
    pendingAssumptions:
      rendered?.pendingAssumptions ?? pendingAssumptionsOf(document),
    stats: rendered && {
      endpointCount: rendered.endpointCount,
      flowCount: rendered.flowCount,
      stepCount: rendered.stepCount,
      authoredFlowCount: rendered.authoredFlowCount,
      ruleCounterexampleFlowCount: rendered.ruleCounterexampleFlowCount,
      derivedFlowCount: rendered.derivedFlowCount,
    },
  };
  assertDeliveryProducts(products, {
    ...plan,
    requiredReleaseFiles: rendered?.requiredReleaseFiles,
  });
  checkDocumentationPlan(plan);
  checkOutputs(workspace, plan, !verify);
  agentEntriesOf(workspace, plan.agentEntryBlock, !verify);
  return plan;
}

function implementationDirectoryOf({ root }: Workspace) {
  return path.join(root, WORKSPACE_RELATIVE_PATHS.implementationDir);
}

export function verifyWorkspaceImplementation(
  workspace: Workspace,
  plan: WorkspaceDeliverablesPlan,
): ValidationReport | undefined {
  if (!plan.implementationInput) return;
  const directory = implementationDirectoryOf(workspace);
  const read = (base: string, file: string) =>
    readWorkspaceFile(workspace.root, path.join(base, file));
  checkWorkspacePath(workspace.root, directory, 'directory');
  return verifyImplementationArtifacts(plan.implementationInput, {
    diagnosticPath: (source, file) =>
      `${source === 'acceptance' ? WORKSPACE_RELATIVE_PATHS.acceptanceDir : WORKSPACE_RELATIVE_PATHS.releaseDir}/${file}`,
    readImplementation: (file) => read(directory, file),
    listImplementation: () => verifyDirectoryOutput(directory, {}).extraFiles,
    readAcceptance: (file) => read(workspace.acceptance, file),
    readOpenApi: (file) => read(workspace.release, file),
    ...(plan.implementationInput.sourcePaths && {
      readModelSource: (file) => read(workspace.model, file),
    }),
  });
}

function outputsOf(workspace: Workspace, plan: WorkspaceDeliverablesPlan) {
  const outputs: { directory: string; files: Files }[] = [];
  if (plan.releaseFiles)
    outputs.push({ directory: workspace.release, files: plan.releaseFiles });
  if (plan.documentationFiles)
    outputs.push({
      directory: workspace.documentation,
      files: plan.documentationFiles,
    });
  if (plan.acceptanceFiles)
    outputs.push({
      directory: workspace.acceptance,
      files: plan.acceptanceFiles,
    });
  if (plan.implementationFiles)
    outputs.push({
      directory: implementationDirectoryOf(workspace),
      files: plan.implementationFiles,
    });
  return outputs;
}

/** Only these reports are generated. Preserve separate text, JSON and user reports. */
function reportsOf(workspace: Workspace, plan: WorkspaceDeliverablesPlan) {
  return Object.entries(plan.storyFiles ?? {}).map(([name, content]) => ({
    file: path.join(workspace.stories, name),
    content,
  }));
}

function checkOutputs(
  workspace: Workspace,
  plan: WorkspaceDeliverablesPlan,
  forWrite: boolean,
) {
  const { root } = workspace;
  for (const { directory } of outputsOf(workspace, plan))
    checkWorkspacePath(root, directory, 'directory');
  for (const { file } of reportsOf(workspace, plan))
    checkWorkspacePath(root, file, 'file');
  if (plan.workspaceIndex)
    checkWorkspacePath(root, path.join(root, plan.workspaceIndex.path), 'file');
  if (plan.markdownManifest)
    checkWorkspacePath(root, path.join(root, markdownFile), 'file');
  return (
    plan.workflows && checkManagedFiles(root, plan.workflows, { forWrite })
  );
}

export interface DeliverableDifference {
  kind: 'missing' | 'modified' | 'extra';
  path: string;
  section?: 'Evidence';
}

/** Compare current output bytes and managed sections without modifying the workspace. */
export const verifyWorkspaceDeliverables = bindDefaultProduct(
  'verify',
  'verify.managed-artifacts',
  'pipeline.verifyWorkspaceDeliverables',
  function verifyWorkspaceDeliverables(
    workspace: Workspace,
    plan: WorkspaceDeliverablesPlan,
  ): DeliverableDifference[] {
    const managed = checkOutputs(workspace, plan, false);
    const differences: DeliverableDifference[] = [];
    const add = (
      kind: DeliverableDifference['kind'],
      paths: readonly string[],
    ) => {
      for (const file of paths)
        differences.push({ kind, path: path.relative(workspace.root, file) });
    };
    for (const { directory, files } of outputsOf(workspace, plan)) {
      const diff = verifyDirectoryOutput(directory, files);
      add(
        'missing',
        diff.missingFiles.map((file) => path.join(directory, file)),
      );
      add(
        'modified',
        diff.staleFiles.map((file) => path.join(directory, file)),
      );
      add(
        'extra',
        diff.extraFiles.map((file) => path.join(directory, file)),
      );
    }
    for (const { file, content } of reportsOf(workspace, plan)) {
      const bytes = readWorkspaceFile(workspace.root, file);
      if (!bytes) add('missing', [file]);
      else if (!bytes.equals(Buffer.from(content))) add('modified', [file]);
    }
    if (plan.developmentFiles) {
      const directory = path.join(
        workspace.root,
        WORKSPACE_RELATIVE_PATHS.developmentDir,
      );
      for (const [name, content] of Object.entries(plan.developmentFiles)) {
        const file = path.join(directory, name);
        const bytes = readWorkspaceFile(workspace.root, file);
        if (!bytes) add('missing', [file]);
        else if (!bytes.equals(Buffer.from(content))) add('modified', [file]);
      }
      if (plan.retireDevelopment && plan.previousDevelopment)
        for (const name of retiredDevelopmentFiles(
          plan.previousDevelopment,
          plan.developmentFiles,
        )) {
          const file = path.join(directory, name);
          if (entryAt(file)) add('extra', [file]);
        }
    }
    if (managed) {
      add('missing', managed.missing);
      add('modified', managed.stale);
    }
    let agentEntryBlock = plan.agentEntryBlock;
    if (plan.workspaceIndex) {
      const { path: relative, content } = plan.workspaceIndex;
      const file = path.join(workspace.root, relative);
      const bytes = readWorkspaceFile(workspace.root, file);
      if (!bytes) add('missing', [file]);
      else if (!bytes.equals(Buffer.from(content))) {
        if (
          plan.fullNavigation &&
          bytes.equals(Buffer.from(plan.fullNavigation.workspaceIndex))
        ) {
          // The index fixes the generation for both managed agent entries.
          if (agentEntryBlock !== undefined)
            agentEntryBlock = plan.fullNavigation.agentEntryBlock;
        } else add('modified', [file]);
      }
    }
    if (plan.markdownManifest) {
      const file = path.join(workspace.root, markdownFile);
      const bytes = readWorkspaceFile(workspace.root, file);
      if (!bytes) add('missing', [file]);
      else if (
        !bytes.equals(Buffer.from(plan.markdownManifest)) &&
        !includesPublication(
          bytes,
          plan.markdownManifest,
          !!plan.fullNavigation,
        )
      )
        add('modified', [file]);
    }
    for (const { name, status } of agentEntriesOf(
      workspace,
      agentEntryBlock,
      false,
    ))
      if (status !== 'synchronized')
        differences.push({
          kind: status === 'missing' ? 'missing' : 'modified',
          path: name,
          section: 'Evidence',
        });
    return differences;
  },
);

interface CommitHooks {
  /** Serialize only the final generation check and publication, never staging. */
  publish?: (commit: () => Promise<boolean>) => Promise<boolean>;
  /** Return false when the source revision is no longer current. */
  beforeCommit?: () => boolean | Promise<boolean>;
}

function inspectOutput({
  directory,
  files,
}: {
  directory: string;
  files: Files;
}) {
  const tree: string[] = [];
  const { synchronized, missingFiles, staleFiles } = verifyDirectoryOutput(
    directory,
    files,
    {
      observe(relative, kind, bytes) {
        tree.push(
          JSON.stringify([relative, kind, bytes && digestBytes(bytes)]),
        );
      },
    },
  );
  return {
    synchronized,
    missingFiles,
    staleFiles,
    fingerprint: digestBytes(tree.sort().join('\n')),
  };
}

function publicationFiles(
  workspace: Workspace,
  plan: WorkspaceDeliverablesPlan,
) {
  const { root } = workspace;
  const generated = [
    ...reportsOf(workspace, plan),
    ...(plan.markdownManifest
      ? [
          {
            file: path.join(root, markdownFile),
            content: plan.markdownManifest,
          },
        ]
      : []),
    ...(plan.workspaceIndex
      ? [
          {
            file: path.join(root, plan.workspaceIndex.path),
            content: plan.workspaceIndex.content,
          },
        ]
      : []),
    ...Object.entries(plan.workflows ?? {}).map(([name, content]) => ({
      file: path.join(workspace.workflows, name),
      content,
    })),
  ];
  return [
    ...generated.map(({ file, content }) => ({
      file,
      content: Buffer.from(content),
      previous: readWorkspaceFile(root, file),
    })),
    ...agentEntriesOf(workspace, plan.agentEntryBlock, true),
    ...(plan.developmentFiles
      ? developmentChanges(
          root,
          plan.modelId,
          plan.developmentFiles,
          !!plan.retireDevelopment,
          plan.previousDevelopment,
        )
      : []),
  ];
}

/** Publish the selected outputs, leaving byte-identical files and trees untouched. */
export async function commitWorkspaceDeliverables(
  workspace: Workspace,
  plan: WorkspaceDeliverablesPlan,
  hooks: CommitHooks = {},
): Promise<boolean> {
  const { root } = workspace;
  if (hooks.beforeCommit && !(await hooks.beforeCommit())) return false;
  checkDocumentationPlan(plan);
  checkOutputs(workspace, plan, true);
  const outputs = outputsOf(workspace, plan);
  const initial = outputs.map(inspectOutput);
  if (plan.releaseFiles) {
    const bytes = readWorkspaceFile(
      root,
      path.join(workspace.release, openApiEntry),
    );
    const current = bytes && digestBytes(bytes);
    if (
      current !== plan.releaseBaselineDigest &&
      !bytes?.equals(Buffer.from(plan.releaseFiles[openApiEntry]!))
    )
      throw new Error(
        'DELIVERY_OUTPUT_CHANGED: the published OpenAPI changed during planning',
      );
    checkReleaseOutput(
      workspace,
      plan.releaseFiles,
      plan.restoreReleaseStatusOnly,
    );
    checkDocumentationOutput(workspace, plan);
  }
  const changed = outputs.flatMap((output, i) => {
    const { synchronized, missingFiles, staleFiles } = initial[i]!;
    if (synchronized) return [];
    const unchanged = new Set(Object.keys(output.files));
    for (const file of missingFiles) unchanged.delete(file);
    for (const file of staleFiles) unchanged.delete(file);
    return [{ ...output, unchanged }];
  });
  // Reject existing user edits before staging. The full tree fingerprint is
  // checked again under the publication lock.
  const acceptance = changed.find(
    ({ directory }) => directory === workspace.acceptance,
  );
  if (acceptance) checkAcceptanceOutput(workspace, acceptance.files);
  const implementationDirectory = implementationDirectoryOf(workspace);
  if (changed.some(({ directory }) => directory === implementationDirectory))
    checkImplementationOutput(
      workspace,
      implementationDirectory,
      plan.implementationFiles!,
      plan.modelId,
    );
  const files = publicationFiles(workspace, plan);
  const changedFiles = files.flatMap(({ file, content, previous }) =>
    content !== undefined &&
    (content === null ? !!previous : !previous?.equals(content))
      ? [{ file, content }]
      : [],
  );
  return withStagedOutputs(
    { directories: changed, files: changedFiles },
    async (swap) => {
      const commit = async () => {
        if (hooks.beforeCommit && !(await hooks.beforeCommit())) return false;
        checkOutputs(workspace, plan, true);
        const current = outputs.map(inspectOutput);
        if (
          current.some(
            ({ fingerprint }, index) =>
              fingerprint !== initial[index]?.fingerprint,
          )
        )
          throw Error('DELIVERY_OUTPUT_CHANGED: output changed during staging');
        for (const { file, previous } of files) {
          const present = readWorkspaceFile(root, file);
          if (previous ? !present?.equals(previous) : present !== undefined)
            throw Error(
              `DELIVERY_OUTPUT_CHANGED: ${path.relative(root, file)} changed during staging`,
            );
        }
        checkDocumentationPlan(plan);
        if (plan.referencedRelease)
          checkReferencedRelease(workspace, plan.referencedRelease);
        if (changed.length || changedFiles.length) swap();
        return true;
      };
      return hooks.publish ? hooks.publish(commit) : commit();
    },
  );
}

function checkDocumentationPlan(plan: WorkspaceDeliverablesPlan) {
  const { documentationFiles, releaseFiles } = plan;
  if (!releaseFiles) {
    if (documentationFiles)
      throw Error('DOCUMENTATION_RELEASE_MISMATCH: OpenAPI release required');
    return;
  }
  const statusBytes = releaseFiles[deliveryStatusFile];
  const status: unknown = statusBytes && JSON.parse(statusBytes);
  const contract = releaseFiles[openApiEntry];
  if (
    !contract ||
    !documentationFiles ||
    documentationFiles['index.html'] !== offlineDocumentationPage(contract) ||
    !isRecord(status) ||
    !isRecord(status.outputs) ||
    status.outputs[openApiEntry] !== digestBytes(contract) ||
    !equalJsonData(
      status.documentation,
      documentationDigests(documentationFiles),
    )
  )
    throw Error(
      'DOCUMENTATION_RELEASE_MISMATCH: documentation does not match the release plan',
    );
}

function checkDocumentationOutput(
  workspace: Workspace,
  plan: WorkspaceDeliverablesPlan,
) {
  const { root, release, documentation } = workspace;
  const status = readWorkspaceJson(
    root,
    path.join(release, deliveryStatusFile),
  );
  const prior = isRecord(status) && status.documentation;
  const digests = readOfflineDocumentationDigests(prior);
  const next = plan.documentationFiles;
  if (digests && !next)
    throw Error(
      'DOCUMENTATION_ASSETS_MISSING: existing offline documentation requires its projector',
    );
  if (!next && !prior) return;
  checkWorkspacePath(root, documentation, 'directory');
  const diff = verifyDirectoryOutput(documentation, digests ?? next ?? {}, {
    ...(digests && { encode: digestBytes }),
  });
  // A missing file can be rebuilt. Surviving files require prior ownership or
  // an exact match with the newly projected bytes during status recovery.
  if (diff.staleFiles.length || diff.extraFiles.length || (prior && !digests))
    throw Error(
      'DOCUMENTATION_UNOWNED: preserve edited or unmanaged documentation before regenerating',
    );
}

/** Recheck the ownership and bytes of the release files linked by a partial export. */
function checkReferencedRelease(
  { root, release }: Workspace,
  { modelId, digests }: ReferencedRelease,
) {
  const ownerChanged = `DELIVERY_OUTPUT_CHANGED: ${deliveryStatusFile} no longer confirms ownership of the referenced release`;
  let status: unknown;
  try {
    status = readWorkspaceJson(root, path.join(release, deliveryStatusFile));
  } catch (error) {
    if (error instanceof SyntaxError)
      throw new Error(ownerChanged, { cause: error });
    throw error;
  }
  if (
    !isRecord(status) ||
    status.status !== 'synced' ||
    status.modelId !== modelId ||
    !isRecord(status.outputs)
  )
    throw new Error(ownerChanged);
  for (const [file, digest] of Object.entries(digests)) {
    const bytes = readWorkspaceFile(root, path.join(release, file));
    if (!bytes || digestBytes(bytes) !== digest)
      throw new Error(
        `DELIVERY_OUTPUT_CHANGED: ${file} no longer matches the referenced release`,
      );
    if (status.outputs[file] !== digest) throw new Error(ownerChanged);
  }
}

/** Refuse to swap out release files whose ownership or bytes cannot be verified. */
function checkReleaseOutput(
  workspace: Workspace,
  nextFiles: Files,
  restoreStatusOnly = false,
) {
  const directory = workspace.release;
  if (!restoreStatusOnly && verifyDirectoryOutput(directory, {}).synchronized)
    return;
  const unowned =
    'DELIVERY_RELEASE_UNOWNED: The release contains edited or unmanaged files. Preserve the existing release and rebuild it from its corresponding model version before replacing it.';
  const bytes = readWorkspaceFile(
    workspace.root,
    path.join(directory, deliveryStatusFile),
  );
  if (restoreStatusOnly || !bytes) {
    const { missingFiles, staleFiles, extraFiles } = verifyDirectoryOutput(
      directory,
      nextFiles,
    );
    if (
      missingFiles.every((file) => file === deliveryStatusFile) &&
      !staleFiles.length &&
      !extraFiles.length
    )
      return;
    throw new Error(unowned);
  }
  const previous: unknown = JSON.parse(bytes.toString('utf8'));
  const next: unknown = JSON.parse(nextFiles[deliveryStatusFile]!);
  const previousOutputs = isRecord(previous) ? previous.outputs : undefined;
  if (
    isRecord(previous) &&
    isRecord(next) &&
    previous.modelId === next.modelId &&
    isRecord(previousOutputs) &&
    isRecord(next.outputs) &&
    Object.keys(previousOutputs).length === Object.keys(next.outputs).length &&
    Object.keys(next.outputs).every((file) =>
      Object.hasOwn(previousOutputs, file),
    )
  ) {
    const outputs = Object.fromEntries(
      Object.entries(previousOutputs).filter(
        ([, digest]) =>
          typeof digest === 'string' && /^[a-f0-9]{64}$/.test(digest),
      ),
    );
    if (Object.keys(outputs).length === Object.keys(next.outputs).length) {
      const diff = verifyDirectoryOutput(
        directory,
        {
          ...outputs,
          [deliveryStatusFile]: digestBytes(prettyCanonicalJson(previous)),
        },
        { encode: digestBytes },
      );
      if (!diff.extraFiles.length && !diff.staleFiles.length) {
        if (
          diff.missingFiles.includes(openApiEntry) &&
          digestBytes(nextFiles[openApiEntry]!) !== outputs[openApiEntry]
        )
          throw new Error(
            `OPENAPI_BASELINE_MISSING: ${path.relative(workspace.root, path.join(directory, openApiEntry))} cannot be restored from the current model. Rebuild it from the previously published model version.`,
          );
        return;
      }
    }
  }
  throw new Error(unowned);
}

/** A missing generated asset may be rebuilt, while edits and unmanaged files are preserved. */
function checkImplementationOutput(
  { root }: Workspace,
  directory: string,
  next: Files,
  modelId: string,
) {
  const readImplementation = (file: string) =>
    readWorkspaceFile(root, path.join(directory, file));
  const previous = readImplementation('manifest.json');
  const unowned =
    'IMPLEMENTATION_OUTPUT_UNOWNED: Preserve edited or unmanaged implementation files before exporting again.';
  if (!previous) {
    const { staleFiles, extraFiles } = verifyDirectoryOutput(directory, next);
    if (!staleFiles.length && !extraFiles.length) return;
  } else {
    const previousManifest: unknown = JSON.parse(previous.toString('utf8'));
    const manifest = validateImplementationManifest(previousManifest);
    const { data, source } = manifest;
    if (source.modelId !== modelId) throw new Error(unowned);
    const digests = Object.fromEntries(
      [...data.slices, ...Object.values(data.shared)].map(
        ({ file, byteDigest }) => [file, byteDigest],
      ),
    );
    for (const { base, files } of Object.values(data.products))
      if (base === 'implementation-root') Object.assign(digests, files);
    const { staleFiles, extraFiles, missingFiles } = verifyDirectoryOutput(
      directory,
      {
        ...digests,
        'manifest.json': implementationByteDigest(
          compactCanonicalJson(previousManifest) + '\n',
        ),
      },
      { encode: implementationByteDigest },
    );
    if (!staleFiles.length && !extraFiles.length) {
      try {
        checkPublishedImplementationAssets(
          { readImplementation },
          manifest,
          new Set(missingFiles),
        );
      } catch (cause) {
        throw new Error(`${unowned} ${String(cause)}`, { cause });
      }
      return;
    }
  }
  throw new Error(unowned);
}

/** Verify all surviving files before replacing the acceptance tree. */
function checkAcceptanceOutput(workspace: Workspace, next: Files) {
  const { root, acceptance: directory } = workspace;
  const bytes = readWorkspaceFile(
    root,
    path.join(directory, acceptanceDigests),
  );
  const unowned =
    '验收目录含外部修改、非生成文件或旧版产物，未替换。Preserve local changes before regenerating acceptance artifacts.';
  // Without a digest manifest, all surviving files must match the new output.
  let expected = next;
  if (bytes) {
    let digests: unknown;
    try {
      digests = JSON.parse(bytes.toString('utf8'));
    } catch (cause) {
      throw new Error(`${unowned}\n${acceptanceDigests}`, { cause });
    }
    if (
      !isRecord(digests) ||
      Object.hasOwn(digests, acceptanceDigests) ||
      Object.values(digests).some(
        (digest) =>
          typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest),
      )
    )
      throw new Error(`${unowned}\n${acceptanceDigests}`);
    // The implementation manifest independently records the previous acceptance publication.
    const previous = readWorkspaceFile(
      root,
      path.join(implementationDirectoryOf(workspace), 'manifest.json'),
    );
    if (previous) {
      const { data } = validateImplementationManifest(
        JSON.parse(previous.toString('utf8')),
      );
      for (const { base, files } of Object.values(data.products)) {
        if (base !== 'acceptance-root') continue;
        for (const [file, digest] of Object.entries(files)) {
          if (digest !== `sha256:${digests[file]}`)
            throw new Error(`${unowned}\n${file}`);
        }
      }
    }
    expected = {
      ...digests,
      [acceptanceDigests]: digestBytes(prettyCanonicalJson(digests)),
    };
  }
  const { staleFiles, extraFiles } = verifyDirectoryOutput(
    directory,
    expected,
    bytes ? { encode: digestBytes } : undefined,
  );
  if (staleFiles.length || extraFiles.length)
    throw new Error(`${unowned}\n${[...staleFiles, ...extraFiles].join('\n')}`);
}
