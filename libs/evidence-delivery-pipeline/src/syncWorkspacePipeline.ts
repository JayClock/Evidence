import { equalJsonData, type DomainModelDocument } from '@evidence/schema';
import {
  modelDigestOf,
  readModelRootBytes,
  readWorkspaceConfig,
  type workspacePaths,
} from '@evidence/model-io';
import {
  commitWorkspaceDeliverables,
  planWorkspaceDeliverables,
  type WorkspaceDeliverablesPlan,
} from './syncDeliverables.js';
import { readWorkspaceDeliverableInputs } from './workspaceConfig.js';
import type { renderDeliverables } from './renderDeliverables.js';
import type { renderGithubWorkflows } from './githubWorkflows.js';
import type { DocumentationProjector } from './documentationProjector.js';

type Workspace = ReturnType<typeof workspacePaths>;
type Inputs = ReturnType<typeof readWorkspaceDeliverableInputs>;
export type WorkspaceModelFingerprint = (
  rootPath: string,
) => Promise<string | null>;

const fingerprintOf = async (workspace: Workspace) => {
  const files = await readModelRootBytes(workspace.model);
  return files.length
    ? modelDigestOf(files.map(({ path, bytes }) => ({ path, content: bytes })))
    : null;
};

/** Bind one job to the saved model bytes, settings, and caller lifetime. */
export function createWorkspaceRevisionGuard(
  workspace: Workspace,
  {
    sourceDigest,
    inputs = readWorkspaceDeliverableInputs(workspace),
    isCurrent = () => true,
    fingerprint = () => fingerprintOf(workspace),
  }: {
    sourceDigest: string;
    inputs?: Inputs;
    isCurrent?: () => boolean;
    fingerprint?: WorkspaceModelFingerprint;
  },
) {
  return async () =>
    isCurrent() &&
    (await fingerprint(workspace.root)) === sourceDigest &&
    isCurrent() &&
    equalJsonData(readWorkspaceConfig(workspace.root), inputs.config);
}

export type WorkspaceDeliverySync =
  | { kind: 'synced'; plan: WorkspaceDeliverablesPlan }
  | { kind: 'blocked' | 'failed'; error: string };

export type WorkspacePipelineTools = {
  render?: typeof renderDeliverables;
  documentationProjector?: DocumentationProjector;
  renderWorkflows?: typeof renderGithubWorkflows;
};

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** Preflight both outputs together. A failed plan leaves the last valid outputs intact. */
export async function syncWorkspacePipeline({
  workspace,
  document,
  inputs,
  guard,
  rulePaths,
  onStart,
  onDelivery,
  sensors,
  tools = {},
  publish = (commit) => commit(),
}: {
  workspace: Workspace;
  document: DomainModelDocument;
  inputs: Inputs;
  guard: () => Promise<boolean>;
  rulePaths?: ReadonlyMap<string, string>;
  onStart?: () => void;
  onDelivery?: (status: WorkspaceDeliverySync) => void;
  sensors?: (isStillCurrent: () => Promise<boolean>) => Promise<void>;
  tools?: WorkspacePipelineTools;
  publish?: (commit: () => Promise<boolean>) => Promise<boolean>;
}) {
  if (!(await guard())) return;
  onStart?.();
  async function sync(): Promise<WorkspaceDeliverySync | undefined> {
    let plan: WorkspaceDeliverablesPlan;
    try {
      plan = await planWorkspaceDeliverables(workspace, document, {
        inputs,
        clearAcceptance: true,
        rulePaths,
        render: tools.render,
        documentationProjector: tools.documentationProjector,
        renderWorkflows: tools.renderWorkflows,
      });
    } catch (error) {
      return { kind: 'blocked', error: message(error) };
    }
    try {
      if (
        !(await commitWorkspaceDeliverables(workspace, plan, {
          beforeCommit: guard,
          guardExternalEdits: true,
          publish,
        }))
      )
        return;
      return { kind: 'synced', plan };
    } catch (error) {
      return { kind: 'failed', error: message(error) };
    }
  }
  const [result] = await Promise.all([
    sync().then(async (status) => {
      if (!status || !(await guard())) return;
      onDelivery?.(status);
      return status;
    }),
    sensors?.(guard),
  ]);
  return result;
}
