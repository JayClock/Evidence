import { withWorkspaceLease } from './lease.js';
import type { ArtifactStatus } from './artifactStatus.js';
import type { SensorsEngine } from '@evidence/sensors';
import type { workspacePaths } from '@evidence/model-io';
import type {
  WorkspaceModelFingerprint,
  WorkspacePipelineTools,
} from '@evidence/delivery-pipeline';
import {
  readWorkspaceArtifactRevision,
  syncWorkspaceArtifacts,
} from './syncWorkspaceArtifacts.js';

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
  const revision = await readWorkspaceArtifactRevision(workspace);
  if (revision.sourceDigest !== sourceDigest || !isCurrent()) return;
  const { document } = revision;
  await syncWorkspaceArtifacts(revision, {
    publish:
      publish ?? ((commit) => withWorkspaceLease([workspace.root], commit)),
    isCurrent,
    fingerprint,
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
