import type { workspacePaths } from '@evidence/model-io';
import {
  createWorkspaceRevisionGuard,
  readWorkspaceDeliverableInputs,
  syncWorkspacePipeline,
  type WorkspaceModelFingerprint,
} from '@evidence/delivery-pipeline';
import { deliverySource } from './delivery.js';

export async function readWorkspaceArtifactRevision(
  workspace: ReturnType<typeof workspacePaths>,
) {
  const inputs = readWorkspaceDeliverableInputs(workspace);
  const source = await deliverySource(workspace.root);
  return { ...source, workspace, inputs };
}

type Revision = Awaited<ReturnType<typeof readWorkspaceArtifactRevision>>;
type SyncOptions = Omit<
  Parameters<typeof syncWorkspacePipeline>[0],
  keyof Revision | 'guard'
> & {
  isCurrent: () => boolean;
  fingerprint?: WorkspaceModelFingerprint;
};

export function syncWorkspaceArtifacts(
  revision: Revision,
  { isCurrent, fingerprint, ...options }: SyncOptions,
) {
  const { workspace, inputs, sourceDigest } = revision;
  const guard = createWorkspaceRevisionGuard(workspace, {
    sourceDigest,
    inputs,
    isCurrent,
    fingerprint,
  });
  return syncWorkspacePipeline({ ...revision, ...options, guard });
}
