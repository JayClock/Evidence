import type { ArtifactStatus } from '@evidence-poc/desktop-contracts/delivery';
import {
  commitWorkspaceDeliverables,
  planWorkspaceDeliverables,
  readWorkspaceDeliverableInputs,
  type renderDeliverables,
} from '@evidence-poc/evidence-acceptance';
import { createSensorsEngine } from '@evidence-poc/evidence-agent-sensors';
import {
  planDelivery,
  writeDelivery as writeDraft,
} from '@evidence-poc/evidence-api';
import {
  checkWorkspacePath,
  openWorkspace,
  readDeliverySelection,
  readWorkspaceConfig,
} from '@evidence-poc/evidence-model-io';
import { savedDeliveryStatus } from './deliveryProjection';
import type { PersistedModel } from './livePersistence';
import { prepareAcceptanceOutput } from './workspaceAcceptanceOutput';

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
  plan = planDelivery,
  writeDelivery = writeDraft,
  renderAcceptance,
  runSensors = createSensorsEngine().runFullSensors,
}: {
  fingerprint: (rootPath: string) => Promise<string | null>;
  plan?: typeof planDelivery;
  writeDelivery?: typeof writeDraft;
  renderAcceptance?: typeof renderDeliverables;
  runSensors?: ReturnType<typeof createSensorsEngine>['runFullSensors'];
}) {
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
    let inputs: ReturnType<typeof readWorkspaceDeliverableInputs> | undefined;
    const stillOnDisk = async () =>
      isCurrent() &&
      (await fingerprint(rootPath)) === sourceDigest &&
      (!inputs ||
        (JSON.stringify(readDeliverySelection(rootPath)) ===
          JSON.stringify(inputs.selection) &&
          JSON.stringify(readWorkspaceConfig(rootPath)) ===
            JSON.stringify(inputs.config))) &&
      isCurrent();
    if (!(await stillOnDisk())) return;
    update({});
    let workspace: ReturnType<typeof openWorkspace>;
    try {
      workspace = openWorkspace(rootPath);
      inputs = readWorkspaceDeliverableInputs(workspace, {
        githubWorkflowsFallback: 'infer-from-disk',
        inferBrunoFromDisk: true,
      });
    } catch (error) {
      const failed = { kind: 'failed' as const, error: message(error) };
      update({ delivery: failed, acceptance: failed, sensors: failed });
      return;
    }
    const { effectiveConfig, selection } = inputs;
    const planned = Promise.resolve().then(() =>
      plan(document, effectiveConfig.delivery.hypermediaFormat, selection),
    );
    const delivery = async () => {
      try {
        const projection = await planned;
        if (!(await stillOnDisk())) return;
        checkWorkspacePath(workspace.root, workspace.delivery, 'directory');
        const result = await writeDelivery(
          workspace.delivery,
          projection,
          workspace.model,
          {
            beforeCommit: async () => {
              if (!(await stillOnDisk()))
                throw new Error('工作区已变更，未写入交付草稿。');
            },
          },
        );
        update({ delivery: savedDeliveryStatus(projection, result) });
      } catch (error) {
        update({
          delivery: {
            kind: 'failed',
            error: message(error),
          },
        });
      }
    };
    const sensors = async () => {
      try {
        const { report } = await runSensors({
          modelRoot: workspace.model,
          document,
        });
        if (await stillOnDisk())
          update({ sensors: { kind: 'checked', report } });
      } catch (error) {
        update({ sensors: { kind: 'failed', error: message(error) } });
      }
    };
    const acceptance = async () => {
      let deliverables: Awaited<ReturnType<typeof planWorkspaceDeliverables>>;
      try {
        const projection = await planned;
        if (projection.status === 'blocked') {
          if (!(await stillOnDisk())) return;
          const workflows = await planWorkspaceDeliverables(
            workspace,
            document,
            {
              inputs,
              openapi: false,
              tests: false,
              workflows: 'missing-only',
            },
          );
          if (
            workflows.workflows &&
            !(await commitWorkspaceDeliverables(workspace, workflows, {
              beforeCommit: stillOnDisk,
            }))
          )
            return;
          update({
            acceptance: {
              kind: 'blocked',
              error: 'API 草稿存在阻断，保留上一次发布契约与验收产物。',
            },
          });
          return;
        }
        if (!isCurrent()) return;
        deliverables = await planWorkspaceDeliverables(workspace, document, {
          inputs,
          openapi: true,
          tests: document.stories.length > 0,
          clearAcceptance: true,
          workspaceMetadata: false,
          render: renderAcceptance,
        });
      } catch (error) {
        update({ acceptance: { kind: 'blocked', error: message(error) } });
        return;
      }
      try {
        const committed = await commitWorkspaceDeliverables(
          workspace,
          deliverables,
          {
            beforeCommit: stillOnDisk,
            prepareAcceptance: (files, write) =>
              prepareAcceptanceOutput(workspace, files, write, {
                preserveBruno: !effectiveConfig.delivery.bruno,
              }),
          },
        );
        if (!committed) return;
        const flows = deliverables.stats?.flowCount ?? 0;
        update({
          acceptance: flows ? { kind: 'synced', flows } : { kind: 'empty' },
        });
      } catch (error) {
        update({ acceptance: { kind: 'failed', error: message(error) } });
      }
    };
    await Promise.all([delivery(), sensors(), acceptance()]);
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
