import type { ArtifactStatus } from '@evidence-poc/desktop-contracts/delivery';
import type { SensorsEngine } from '@evidence-poc/evidence-sensors';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import type { workspacePaths } from '@evidence-poc/evidence-model-io';
import {
  createWorkspaceRevisionGuard,
  readWorkspaceDeliverableInputs,
  syncWorkspacePipeline,
  type WorkspaceModelFingerprint,
  type WorkspacePipelineTools,
} from '@evidence-poc/evidence-delivery-pipeline';
import { savedDeliveryStatus } from './liveDeliveryPreview.js';

export type DesktopArtifactOptions = WorkspacePipelineTools & {
  fingerprint?: WorkspaceModelFingerprint;
  runSensors?: SensorsEngine['runFullSensors'];
};

export async function syncDesktopArtifacts({
  workspace,
  document,
  sourceDigest,
  isCurrent,
  update,
  runSensors,
  fingerprint,
  ...tools
}: DesktopArtifactOptions & {
  workspace: ReturnType<typeof workspacePaths>;
  document: DomainModelDocument;
  sourceDigest: string;
  isCurrent: () => boolean;
  update: (change: Partial<ArtifactStatus>) => void;
}) {
  const inputs = readWorkspaceDeliverableInputs(workspace, {
    githubWorkflowsFallback: 'infer-from-disk',
    inferBrunoFromDisk: true,
  });
  const guard = createWorkspaceRevisionGuard(workspace, {
    sourceDigest,
    inputs,
    isCurrent,
    fingerprint,
  });
  await syncWorkspacePipeline({
    workspace,
    document,
    inputs,
    guard,
    tools,
    onStart: () => update({}),
    onDraft: (draft) =>
      update({
        delivery:
          'error' in draft
            ? { kind: 'failed', error: draft.error }
            : savedDeliveryStatus(draft.plan, draft.result),
      }),
    onAcceptance: (acceptance) => update({ acceptance }),
    sensors:
      runSensors &&
      (async (current) => {
        try {
          const { report } = await runSensors({
            modelRoot: workspace.model,
            document,
          });
          if (await current()) update({ sensors: { kind: 'checked', report } });
        } catch (error) {
          update({
            sensors: {
              kind: 'failed',
              error: error instanceof Error ? error.message : String(error),
            },
          });
        }
      }),
  });
}
