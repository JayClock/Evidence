import type { ArtifactStatus } from '@evidence/desktop-contracts/delivery';
import type { SensorsEngine } from '@evidence/sensors';
import type { DomainModelDocument } from '@evidence/schema';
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
  const inputs = readWorkspaceDeliverableInputs(workspace);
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
