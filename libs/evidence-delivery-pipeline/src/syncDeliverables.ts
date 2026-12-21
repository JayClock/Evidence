import path from 'node:path';
import { assertAcceptanceDelivery } from '@evidence/acceptance';
import {
  readPublishedContract,
  type DeliveryContract,
  type RemovalDecision,
} from '@evidence/api';
import {
  checkManagedFiles,
  checkWorkspacePath,
  readWorkspaceFile,
  verifyDirectoryOutput,
  withStagedOutputs,
  type workspacePaths,
} from '@evidence/model-io';
import {
  digestBytes,
  prettyCanonicalJson,
  type DomainModelDocument,
} from '@evidence/schema';
import { pendingAssumptionsOf } from '@evidence/model-core';
import {
  assertDeliveryProducts,
  renderDefaultWorkflows,
  resolveExportProducts,
} from './defaultDeliveryProducts.js';
import {
  bindDefaultProduct,
  type ExportProduct,
} from '@evidence/acceptance-compiler';
import type { renderGithubWorkflows } from './githubWorkflows.js';
import {
  mergeManagedSection,
  verifyManagedSection,
} from './publication/managedSections.js';
import { renderDeliverables } from './renderDeliverables.js';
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

/** Record the complete tree, including index files that cannot be rebuilt from the suite alone. */
const withAcceptanceDigests = bindDefaultProduct(
  'export',
  'acceptance.digests',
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
  rulePaths?: ReadonlyMap<string, string>;
  render?: typeof renderDeliverables;
  renderWorkflows?: typeof renderGithubWorkflows;
}

export interface WorkspaceDeliverablesPlan {
  releaseFiles?: Files;
  storyFiles?: Files;
  acceptanceFiles?: Files;
  workflows?: Files;
  products: readonly ExportProduct[];
  workspaceIndex?: Rendered['workspaceIndex'];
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
  const rendered =
    openapi || tests
      ? await render(document, {
          openapi,
          tests,
          effectiveConfig,
          rulePaths: options.rulePaths,
          published: openapi
            ? (readPublishedContract(workspace.root) as unknown as
                | DeliveryContract
                | undefined)
            : undefined,
          removal: options.removal,
        })
      : undefined;
  if (tests) {
    if (!rendered?.acceptanceInput)
      throw new Error(
        'DEFAULT_PRODUCT_INPUT: required acceptance verification input for .evidence/acceptance',
      );
    assertAcceptanceDelivery(
      rendered.acceptanceInput.compiled,
      rendered.acceptanceInput.routes,
      rendered.files,
    );
  }
  const plan: WorkspaceDeliverablesPlan = {
    storyFiles: rendered?.storyFiles,
    releaseFiles: openapi ? rendered?.releaseFiles : undefined,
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
    agentEntryBlock: agents ? rendered?.agentsEntryBlock : undefined,
    fullNavigation:
      verify && openapi !== tests
        ? {
            workspaceIndex: renderWorkspaceIndex(
              !!document.domainStories?.length,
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
  checkOutputs(workspace, plan, !verify);
  agentEntriesOf(workspace, plan.agentEntryBlock, !verify);
  return plan;
}

function outputsOf(workspace: Workspace, plan: WorkspaceDeliverablesPlan) {
  const outputs: { directory: string; files: Files }[] = [];
  if (plan.releaseFiles)
    outputs.push({ directory: workspace.release, files: plan.releaseFiles });
  if (plan.acceptanceFiles)
    outputs.push({
      directory: workspace.acceptance,
      files: plan.acceptanceFiles,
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
  return (
    plan.workflows && checkManagedFiles(root, plan.workflows, { forWrite })
  );
}

function agentEntriesOf(
  workspace: Workspace,
  block: string | undefined,
  forWrite: boolean,
) {
  if (block === undefined) return [];
  return ['AGENTS.md', 'CLAUDE.md'].map((name) => {
    const file = path.join(workspace.root, name);
    const bytes = readWorkspaceFile(workspace.root, file);
    if (!bytes && name === 'CLAUDE.md')
      return {
        name,
        file,
        status: 'synchronized' as const,
        previous: undefined,
        content: undefined,
      };
    const previous = bytes ?? Buffer.alloc(0);
    const status = verifyManagedSection(previous, block);
    try {
      return {
        name,
        file,
        status,
        previous: bytes,
        content: forWrite
          ? status === 'synchronized'
            ? previous
            : mergeManagedSection(previous, block)
          : undefined,
      };
    } catch (error) {
      throw new Error(
        `${name}: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      );
    }
  });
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
  /** Never replace hand-maintained acceptance files on automatic saves. */
  guardExternalEdits?: boolean;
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
  checkOutputs(workspace, plan, true);
  const outputs = outputsOf(workspace, plan);
  const initial = outputs.map(inspectOutput);
  const changed = outputs.flatMap((output, i) => {
    const { synchronized, missingFiles, staleFiles } = initial[i]!;
    if (synchronized) return [];
    const unchanged = new Set(Object.keys(output.files));
    for (const file of missingFiles) unchanged.delete(file);
    for (const file of staleFiles) unchanged.delete(file);
    return [{ ...output, unchanged }];
  });
  const protectAcceptance =
    hooks.guardExternalEdits &&
    changed.some(({ directory }) => directory === workspace.acceptance);
  // Reject existing user edits before flushing a large replacement tree. The
  // full tree fingerprint is checked again under the publication lock.
  if (protectAcceptance) checkAcceptanceOutput(workspace);
  const files = publicationFiles(workspace, plan);
  const changedFiles = files.flatMap(({ file, content, previous }) =>
    content !== undefined && !previous?.equals(content)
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
        if (changed.length || changedFiles.length) swap();
        return true;
      };
      return hooks.publish ? hooks.publish(commit) : commit();
    },
  );
}

/** Compare the previous tree to the digests published in the same directory swap. */
function checkAcceptanceOutput(workspace: Workspace) {
  const directory = workspace.acceptance;
  if (verifyDirectoryOutput(directory, {}).synchronized) return;
  const bytes = readWorkspaceFile(
    workspace.root,
    path.join(directory, acceptanceDigests),
  );
  if (bytes) {
    let digests: unknown;
    try {
      digests = JSON.parse(bytes.toString('utf8'));
    } catch {
      // Malformed digests cannot authorize replacing files.
    }
    if (
      digests &&
      typeof digests === 'object' &&
      !Array.isArray(digests) &&
      !Object.hasOwn(digests, acceptanceDigests) &&
      Object.values(digests).every(
        (digest) => typeof digest === 'string' && /^[a-f0-9]{64}$/.test(digest),
      ) &&
      verifyDirectoryOutput(
        directory,
        {
          ...digests,
          [acceptanceDigests]: digestBytes(prettyCanonicalJson(digests)),
        },
        { encode: digestBytes },
      ).synchronized
    )
      return;
  }
  throw new Error(
    '验收目录含外部修改、非生成文件或旧版产物，未替换。Run evidence export --tests to regenerate after reviewing local changes.',
  );
}
