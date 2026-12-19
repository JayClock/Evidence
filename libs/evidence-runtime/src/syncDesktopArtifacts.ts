import { withWorkspaceLease } from './lease.js';
import { deliverySource } from './delivery.js';
import type { ArtifactStatus } from './artifactStatus.js';
import type { SensorsEngine } from '@evidence/sensors';
import type { workspacePaths } from '@evidence/model-io';
import {
  createWorkspaceRevisionGuard,
  readWorkspaceDeliverableInputs,
  syncWorkspacePipeline,
  type WorkspaceModelFingerprint,
  type WorkspacePipelineTools,
} from '@evidence/delivery-pipeline';

export type DesktopArtifactOptions = WorkspacePipelineTools & {
  fingerprint?: WorkspaceModelFingerprint;
  publish?: (commit: () => Promise<boolean>) => Promise<boolean>;
  runSensors?: SensorsEngine['runFullSensors'];
};

export async function syncDesktopArtifacts({
  workspace,
  sourceDigest,
  isCurrent,
  update,
  runSensors,
  fingerprint,
  publish,
  ...tools
}: DesktopArtifactOptions & {
  workspace: ReturnType<typeof workspacePaths>;
  sourceDigest: string;
  isCurrent: () => boolean;
  update: (change: Partial<ArtifactStatus>) => void;
}) {
  const inputs = readWorkspaceDeliverableInputs(workspace);
  const guard = createWorkspaceRevisionGuard(workspace, {
    sourceDigest,
    inputs,
    isCurrent,
    fingerprint,
  });
  const saved = await deliverySource(workspace.root);
  if (saved.sourceDigest !== sourceDigest || !isCurrent()) return;
  const { document } = saved;
  await syncWorkspacePipeline({
    publish:
      publish ?? ((commit) => withWorkspaceLease([workspace.root], commit)),
    rulePaths: saved.rulePaths,
    workspace,
    document,
    inputs,
    guard,
    tools,
    onStart: () => update({}),
    onDelivery: (status) => {
      if (status.kind !== 'synced') {
        update({ delivery: status, acceptance: status });
        return;
      }
      const flows = status.plan.stats?.flowCount ?? 0;
      update({
        delivery: {
          kind: 'synced',
          directory: workspace.release,
          issues: status.plan.warnings.map(({ message }) => message),
        },
        acceptance: flows ? { kind: 'synced', flows } : { kind: 'empty' },
      });
    },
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
          if (!(await current())) return;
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
