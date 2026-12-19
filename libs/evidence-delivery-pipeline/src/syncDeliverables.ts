import path from 'node:path';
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
  withStagedDirectories,
  writeManagedFiles,
  writeWorkspaceFile,
  type workspacePaths,
} from '@evidence/model-io';
import {
  digestBytes,
  prettyCanonicalJson,
  type DomainModelDocument,
} from '@evidence/schema';
import { pendingAssumptionsOf } from '@evidence/model-core';
import { renderGithubWorkflows } from './githubWorkflows.js';
import {
  mergeManagedSection,
  verifyManagedSection,
} from './publication/managedSections.js';
import { renderDeliverables } from './renderDeliverables.js';
import {
  readWorkspaceDeliverableInputs,
  type ResolveEffectiveConfigOptions,
} from './workspaceConfig.js';

type Workspace = ReturnType<typeof workspacePaths>;
type Files = Readonly<Record<string, string>>;
type Rendered = Awaited<ReturnType<typeof renderDeliverables>>;
const acceptanceDigests = 'evidence-output-digests.json';

/** Record the complete tree, including index files that cannot be rebuilt from the suite alone. */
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
}

type Inputs = ReturnType<typeof readWorkspaceDeliverableInputs>;
interface PlanOptions extends ResolveEffectiveConfigOptions {
  removal?: RemovalDecision;
  openapi: boolean;
  tests: boolean;
  verify?: boolean;
  /** Clear the previous generated suite when the last story is removed. */
  clearAcceptance?: boolean;
  /** A blocked delivery may bootstrap missing workflows, but never replace them. */
  workflows?: 'configured' | 'missing-only';
  inputs?: Inputs;
  rulePaths?: ReadonlyMap<string, string>;
  render?: typeof renderDeliverables;
  isolatePrefixes?: boolean;
}

export interface WorkspaceDeliverablesPlan {
  releaseFiles?: Files;
  storyFiles?: Files;
  acceptanceFiles?: Files;
  workflows?: Files;
  workflowsMissingOnly?: boolean;
  workspaceIndex?: Rendered['workspaceIndex'];
  agentEntryBlock?: string;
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

function workflowsOf(
  workspace: Workspace,
  inputs: Inputs,
  mode: PlanOptions['workflows'],
) {
  const { config, effectiveConfig } = inputs;
  const { agentsMd, githubWorkflows } = effectiveConfig.delivery;
  if (
    mode === 'missing-only'
      ? config.delivery?.githubWorkflows !== true
      : !githubWorkflows
  )
    return undefined;
  const files = renderGithubWorkflows({
    agentsMd,
    workspaceDelivery: config.delivery,
    concurrency: effectiveConfig.acceptance.concurrency,
  });
  if (mode !== 'missing-only') return files;
  const { missing } = checkManagedFiles(workspace.root, files);
  return missing.length
    ? Object.fromEntries(
        missing.map((file) => {
          const name = path.basename(file);
          return [name, files[name]!];
        }),
      )
    : undefined;
}

/** Render and preflight all selected outputs without writing anything. */
export async function planWorkspaceDeliverables(
  workspace: Workspace,
  document: DomainModelDocument,
  options: PlanOptions,
): Promise<WorkspaceDeliverablesPlan> {
  const {
    inputs = readWorkspaceDeliverableInputs(workspace, options),
    openapi,
    tests,
    verify = false,
    clearAcceptance = false,
    render = renderDeliverables,
    isolatePrefixes,
  } = options;
  const { effectiveConfig } = inputs;
  const { agentsMd } = effectiveConfig.delivery;
  const rendered =
    openapi || tests
      ? await render(document, {
          openapi,
          tests,
          isolatePrefixes,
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
  const plan: WorkspaceDeliverablesPlan = {
    storyFiles: rendered?.storyFiles,
    releaseFiles: openapi ? rendered?.releaseFiles : undefined,
    acceptanceFiles:
      tests && rendered
        ? withAcceptanceDigests(rendered.files)
        : clearAcceptance
          ? {}
          : undefined,
    workflows: workflowsOf(workspace, inputs, options.workflows),
    workflowsMissingOnly: options.workflows === 'missing-only',
    workspaceIndex: rendered?.workspaceIndex,
    agentEntryBlock: agentsMd ? rendered?.agentsEntryBlock : undefined,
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
  checkOutputs(workspace, plan, !verify);
  agentEntriesOf(workspace, plan, !verify);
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
    plan.workflows &&
    checkManagedFiles(root, plan.workflows, {
      forWrite: forWrite && !plan.workflowsMissingOnly,
    })
  );
}

function agentEntriesOf(
  workspace: Workspace,
  plan: WorkspaceDeliverablesPlan,
  forWrite: boolean,
) {
  const block = plan.agentEntryBlock;
  if (block === undefined) return [];
  return ['AGENTS.md', 'CLAUDE.md'].flatMap((name) => {
    const file = path.join(workspace.root, name);
    const bytes = readWorkspaceFile(workspace.root, file);
    if (!bytes && name === 'CLAUDE.md') return [];
    const previous = bytes ?? Buffer.alloc(0);
    const status = verifyManagedSection(previous, block);
    try {
      return [
        {
          name,
          file,
          status,
          content:
            forWrite && status !== 'synchronized'
              ? mergeManagedSection(previous, block)
              : undefined,
        },
      ];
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
export function verifyWorkspaceDeliverables(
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
  if (plan.workspaceIndex) {
    const { path: relative, content } = plan.workspaceIndex;
    const file = path.join(workspace.root, relative);
    const bytes = readWorkspaceFile(workspace.root, file);
    if (!bytes) add('missing', [file]);
    else if (!bytes.equals(Buffer.from(content))) add('modified', [file]);
  }
  for (const { name, status } of agentEntriesOf(workspace, plan, false))
    if (status !== 'synchronized')
      differences.push({
        kind: status === 'missing' ? 'missing' : 'modified',
        path: name,
        section: 'Evidence',
      });
  return differences;
}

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
  return withStagedDirectories(changed, async (swap) => {
    const commit = async () => {
      if (hooks.beforeCommit && !(await hooks.beforeCommit())) return false;
      checkOutputs(workspace, plan, true);
      const current = outputs.map(inspectOutput);
      const agentEntries = agentEntriesOf(workspace, plan, true);
      if (current.some((item) => !item.synchronized)) {
        if (
          current.some(
            (item, i) => item.fingerprint !== initial[i]?.fingerprint,
          )
        )
          throw Error('DELIVERY_OUTPUT_CHANGED: output changed during staging');
        swap();
      }
      for (const { file, content } of reportsOf(workspace, plan))
        await writeWorkspaceFile(root, file, content);
      if (plan.workspaceIndex)
        await writeWorkspaceFile(
          root,
          path.join(root, plan.workspaceIndex.path),
          plan.workspaceIndex.content,
        );
      for (const { file, content } of agentEntries)
        if (content) await writeWorkspaceFile(root, file, content);
      if (plan.workflows)
        await writeManagedFiles(root, plan.workflows, {
          missingOnly: plan.workflowsMissingOnly,
        });
      return true;
    };
    return hooks.publish ? hooks.publish(commit) : commit();
  });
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
