import type { ArtifactStatus } from '@evidence-poc/desktop-contracts/delivery';
import { createSensorsEngine } from '@evidence-poc/evidence-agent-sensors';
import { openWorkspace } from '@evidence-poc/evidence-model-io';
import {
  syncDesktopArtifacts,
  type DesktopArtifactOptions,
} from '@evidence-poc/desktop-services';
import type { PersistedModel } from './livePersistence';

type Job = {
  snapshot: PersistedModel;
  isCurrent: () => boolean;
  publish: (status: ArtifactStatus) => void;
};

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** Projects only verified disk revisions. A slow old plan can never publish over a newer commit. */
export function createArtifactPipeline({
  fingerprint,
  runSensors = createSensorsEngine().runFullSensors,
  ...options
}: DesktopArtifactOptions) {
  type Lane = { next?: Job; running?: Promise<void> };
  const lanes = new Map<string, Lane>();

  async function project({ snapshot, isCurrent, publish }: Job) {
    const { rootPath, document, persistenceId, revision, sourceDigest } =
      snapshot;
    let status: ArtifactStatus = {
      persistenceId,
      revision,
      sourceDigest,
      delivery: { kind: 'running' },
      acceptance: { kind: 'running' },
      sensors: { kind: 'running' },
    };
    const update = (change: Partial<ArtifactStatus>) => {
      if (!isCurrent()) return;
      status = { ...status, ...change };
      publish(status);
    };
    try {
      await syncDesktopArtifacts({
        ...options,
        workspace: openWorkspace(rootPath),
        document,
        sourceDigest,
        isCurrent,
        update,
        runSensors,
      });
    } catch (error) {
      const failed = { kind: 'failed' as const, error: message(error) };
      update({ delivery: failed, acceptance: failed, sensors: failed });
    }
  }

  return {
    hasPending: () => lanes.size > 0,
    async drain() {
      while (lanes.size)
        await Promise.all([...lanes.values()].map(({ running }) => running));
    },
    schedule(job: Job) {
      const root = job.snapshot.rootPath;
      const existing = lanes.get(root);
      if (existing) {
        existing.next = job;
        return;
      }
      const lane: Lane = { next: job };
      lanes.set(root, lane);
      lane.running = (async () => {
        try {
          while (lane.next) {
            const job = lane.next;
            delete lane.next;
            await project(job).catch((error: unknown) =>
              console.warn('[artifacts]', error),
            );
          }
        } finally {
          lanes.delete(root);
        }
      })();
    },
  };
}
