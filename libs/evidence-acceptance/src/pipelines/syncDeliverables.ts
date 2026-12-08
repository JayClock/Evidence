import path from 'node:path';
import {
  checkManagedFiles,
  checkWorkspacePath,
  readWorkspaceFile,
  removeWorkspaceFile,
  mergeManagedSection,
  readDeliverySelection,
  readWorkspaceConfig,
  verifyDirectoryOutput,
  verifyManagedSection,
  writeDirectoryAtomically,
  writeManagedFiles,
  writeWorkspaceFile,
  type workspacePaths,
} from '@evidence-poc/evidence-model-io';
import {
  digestBytes,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import { renderGithubWorkflows } from '../renderers/githubWorkflows.js';
import { suiteManifest } from '../suite/schema.js';
import { readAcceptanceSuite } from '../suite/io.js';
import { renderAcceptanceSuite } from '../renderers/suiteRenderer.js';
import { renderDeliverables } from './renderDeliverables.js';
import {
  isBrunoOutputPath,
  resolveEffectiveWorkspaceConfig,
  type ResolveEffectiveConfigOptions,
} from './workspaceConfig.js';

type Workspace = ReturnType<typeof workspacePaths>;
type Files = Readonly<Record<string, string>>;
type Rendered = Awaited<ReturnType<typeof renderDeliverables>>;
type Write = () => Promise<void>;

/** Pin the inputs shared by draft planning and release/acceptance planning. */
export function readWorkspaceDeliverableInputs(
  workspace: Workspace,
  options?: ResolveEffectiveConfigOptions,
) {
  const selection = readDeliverySelection(workspace.root);
  const config = readWorkspaceConfig(workspace.root);
  return {
    selection,
    config,
    effectiveConfig: resolveEffectiveWorkspaceConfig(
      workspace,
      config,
      options,
    ),
  };
}

type Inputs = ReturnType<typeof readWorkspaceDeliverableInputs>;
interface PlanOptions extends ResolveEffectiveConfigOptions {
  openapi: boolean;
  tests: boolean;
  verify?: boolean;
  /** Clear the previous generated suite when the last story is removed. */
  clearAcceptance?: boolean;
  /** Automatic saves do not change repository instructions or the index. */
  workspaceMetadata?: boolean;
  /** A blocked draft may bootstrap missing workflows, but never replace them. */
  workflows?: 'configured' | 'missing-only';
  inputs?: Inputs;
  rulePaths?: ReadonlyMap<string, string>;
  render?: typeof renderDeliverables;
}

export interface WorkspaceDeliverablesPlan {
  releaseFiles?: Files;
  acceptanceFiles?: Files;
  workflows?: Files;
  workflowsMissingOnly?: boolean;
  workspaceIndex?: Rendered['workspaceIndex'];
  agentEntryBlock?: string;
  effectiveConfig: Inputs['effectiveConfig'];
  warnings: Rendered['warnings'];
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
  const { hypermediaFormat, bruno, agentsMd, githubWorkflows } =
    effectiveConfig.delivery;
  if (
    mode === 'missing-only'
      ? config.delivery?.githubWorkflows !== true
      : !githubWorkflows
  )
    return undefined;
  const files = renderGithubWorkflows(hypermediaFormat, {
    bruno,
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
    workspaceMetadata = true,
    render = renderDeliverables,
  } = options;
  const { effectiveConfig, selection } = inputs;
  const { bruno, agentsMd, hypermediaFormat } = effectiveConfig.delivery;
  const rendered =
    openapi || tests
      ? await render(document, {
          openapi,
          tests,
          bruno,
          hypermediaFormat,
          selection,
          rulePaths: options.rulePaths,
        })
      : undefined;
  const plan: WorkspaceDeliverablesPlan = {
    releaseFiles: openapi ? rendered?.releaseFiles : undefined,
    acceptanceFiles: tests ? rendered?.files : clearAcceptance ? {} : undefined,
    workflows: workflowsOf(workspace, inputs, options.workflows),
    workflowsMissingOnly: options.workflows === 'missing-only',
    workspaceIndex: workspaceMetadata ? rendered?.workspaceIndex : undefined,
    agentEntryBlock:
      workspaceMetadata && agentsMd ? rendered?.agentsEntryBlock : undefined,
    effectiveConfig,
    warnings: rendered?.warnings ?? [],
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
  const outputs: { directory: string; files: Files; acceptance?: true }[] = [];
  if (plan.releaseFiles)
    outputs.push({ directory: workspace.release, files: plan.releaseFiles });
  if (plan.acceptanceFiles)
    outputs.push({
      directory: workspace.acceptance,
      files: plan.acceptanceFiles,
      acceptance: true,
    });
  return outputs;
}

function checkOutputs(
  workspace: Workspace,
  plan: WorkspaceDeliverablesPlan,
  forWrite: boolean,
) {
  const { root } = workspace;
  for (const { directory } of outputsOf(workspace, plan))
    checkWorkspacePath(root, directory, 'directory');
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
  for (const { directory, files, acceptance } of outputsOf(workspace, plan)) {
    const diff = verifyDirectoryOutput(directory, files, {
      ignore:
        acceptance && !plan.effectiveConfig.delivery.bruno
          ? isBrunoOutputPath
          : undefined,
    });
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
  /** Return false when the source revision is no longer current. */
  beforeCommit?: () => boolean | Promise<boolean>;
  /** Never replace hand-maintained acceptance files on automatic saves. */
  guardExternalEdits?: boolean;
}

/** Publish the selected outputs, leaving byte-identical files and trees untouched. */
export async function commitWorkspaceDeliverables(
  workspace: Workspace,
  plan: WorkspaceDeliverablesPlan,
  hooks: CommitHooks = {},
): Promise<boolean> {
  const { root } = workspace;
  const preserveBruno = !plan.effectiveConfig.delivery.bruno;
  const publishDirectory = async (
    directory: string,
    files: Files,
    nativeOnly = false,
  ) => {
    checkWorkspacePath(root, directory, 'directory');
    if (
      verifyDirectoryOutput(directory, files, {
        ignore: nativeOnly ? isBrunoOutputPath : undefined,
      }).synchronized
    )
      return;
    if (nativeOnly) {
      const file = path.join(directory, suiteManifest);
      const content = files[suiteManifest];
      if (content !== undefined) await writeWorkspaceFile(root, file, content);
      else removeWorkspaceFile(root, file);
    } else writeDirectoryAtomically(directory, files);
  };
  const acceptance = plan.acceptanceFiles;
  let publishAcceptance: Write | undefined;
  if (acceptance) {
    checkWorkspacePath(root, workspace.acceptance, 'directory');
    const write = () =>
      publishDirectory(workspace.acceptance, acceptance, preserveBruno);
    publishAcceptance = hooks.guardExternalEdits
      ? await prepareAcceptanceOutput(workspace, acceptance, write, {
          preserveBruno,
        })
      : write;
  }
  if (hooks.beforeCommit && !(await hooks.beforeCommit())) return false;
  checkOutputs(workspace, plan, true);
  const agentEntries = agentEntriesOf(workspace, plan, true);
  if (plan.releaseFiles)
    await publishDirectory(workspace.release, plan.releaseFiles);
  await publishAcceptance?.();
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
}

function writeBrunoProof(
  root: string,
  proofFile: string,
  files: Readonly<Record<string, string>>,
) {
  if (!Object.hasOwn(files, 'bruno.json')) return;
  const proof = Object.fromEntries(
    Object.entries(files)
      .filter(([name]) => name !== suiteManifest)
      .map(([name, bytes]) => [name, digestBytes(bytes)]),
  );
  return writeWorkspaceFile(root, proofFile, JSON.stringify(proof) + '\n');
}

/** Never replace hand-maintained files in the automatic export path. */
async function prepareAcceptanceOutput(
  workspace: Workspace,
  files: Readonly<Record<string, string>>,
  write: () => Promise<void>,
  { preserveBruno = false }: { preserveBruno?: boolean } = {},
) {
  const directory = workspace.acceptance;
  const retainedBruno = path.join(workspace.cache, 'retained-bruno.json');
  if (preserveBruno)
    return prepareManifest(
      workspace,
      retainedBruno,
      files[suiteManifest],
      write,
    );
  if (verifyDirectoryOutput(directory, files).synchronized)
    return async () => {
      if (!verifyDirectoryOutput(directory, files).synchronized)
        throw new Error('验收目录已变更，未替换。');
      await writeBrunoProof(workspace.root, retainedBruno, files);
    };
  const hasNative = Boolean(
    readWorkspaceFile(workspace.root, path.join(directory, suiteManifest)),
  );
  const projection = hasNative
    ? await readAcceptanceSuite(directory)
    : undefined;
  const hasBruno = Boolean(
    readWorkspaceFile(workspace.root, path.join(directory, 'bruno.json')),
  );
  const native = projection
    ? renderAcceptanceSuite(projection, { bruno: false })
    : {};
  const previous =
    projection && hasBruno ? renderAcceptanceSuite(projection) : native;
  const matchesRetained = () => {
    if (!hasBruno) return false;
    const bytes = readWorkspaceFile(workspace.root, retainedBruno);
    if (!bytes) return false;
    const proofs: Record<string, string> = JSON.parse(bytes.toString('utf8'));
    const manifest = native[suiteManifest];
    return verifyDirectoryOutput(
      directory,
      {
        ...proofs,
        ...(manifest !== undefined && {
          [suiteManifest]: digestBytes(manifest),
        }),
      },
      { encode: digestBytes },
    ).synchronized;
  };
  return async () => {
    if (verifyDirectoryOutput(directory, files).synchronized) {
      await writeBrunoProof(workspace.root, retainedBruno, files);
      return;
    }
    if (
      !verifyDirectoryOutput(directory, previous).synchronized &&
      !matchesRetained()
    )
      throw new Error('验收目录含外部修改或非生成文件，未替换。');
    await write();
    // Contract index cards also depend on release metadata, not only the suite.
    await writeBrunoProof(workspace.root, retainedBruno, files);
  };
}

/** With Bruno off, verify and replace only the native suite manifest. */
async function prepareManifest(
  workspace: Workspace,
  retainedBruno: string,
  next: string | undefined,
  write: () => Promise<void>,
) {
  const directory = workspace.acceptance;
  const file = path.join(directory, suiteManifest);
  const read = () => readWorkspaceFile(workspace.root, file)?.toString('utf8');
  const current = read();
  if (current === next) return async () => undefined;
  let proof: Readonly<Record<string, string>> | undefined;
  if (current !== undefined) {
    const projection = await readAcceptanceSuite(directory);
    const previous = renderAcceptanceSuite(projection, { bruno: false });
    if (previous[suiteManifest] !== current)
      throw new Error('验收清单含外部修改，未替换。');
    // When the native suite moves forward, keep proof of any untouched Bruno
    // files so enabling Bruno later can safely pick up where it left off.
    if (readWorkspaceFile(workspace.root, path.join(directory, 'bruno.json'))) {
      try {
        const generated = renderAcceptanceSuite(projection);
        if (verifyDirectoryOutput(directory, generated).synchronized)
          proof = generated;
      } catch {
        // A paused Bruno collection must never prevent native suite updates.
      }
    }
  }
  return async () => {
    if (read() !== current) throw new Error('验收清单已变更，未替换。');
    try {
      if (proof && verifyDirectoryOutput(directory, proof).synchronized)
        await writeBrunoProof(workspace.root, retainedBruno, proof);
    } catch {
      // Proof of an untouched Bruno collection is best-effort while paused.
    }
    if (read() !== current) throw new Error('验收清单已变更，未替换。');
    await write();
  };
}
