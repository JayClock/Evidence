import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type { ArtifactStatus } from '@evidence-poc/desktop-contracts/delivery';
import {
  renderDeliverables,
  renderGithubWorkflows,
  resolveEffectiveWorkspaceConfig,
} from '@evidence-poc/evidence-acceptance';
import { createSensorsEngine } from '@evidence-poc/evidence-agent-sensors';
import {
  planDelivery,
  writeOutput,
  writeDelivery as writeDraft,
} from '@evidence-poc/evidence-api';
import {
  checkManagedFiles,
  checkWorkspacePath,
  openWorkspace,
  readDeliverySelection,
  readWorkspaceConfig,
  verifyDirectoryOutput,
  writeManagedFiles,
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
  renderAcceptance = renderDeliverables,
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
    let selection: ReturnType<typeof readDeliverySelection>;
    let config: ReturnType<typeof readWorkspaceConfig>;
    const stillOnDisk = async () =>
      isCurrent() &&
      (await fingerprint(rootPath)) === sourceDigest &&
      (!selection ||
        JSON.stringify(readDeliverySelection(rootPath)) ===
          JSON.stringify(selection)) &&
      (!config ||
        JSON.stringify(readWorkspaceConfig(rootPath)) ===
          JSON.stringify(config)) &&
      isCurrent();
    if (!(await stillOnDisk())) return;
    update({});
    let workspace: ReturnType<typeof openWorkspace>;
    let settings: ReturnType<typeof resolveEffectiveWorkspaceConfig>;
    try {
      workspace = openWorkspace(rootPath);
      selection = readDeliverySelection(rootPath);
      config = readWorkspaceConfig(rootPath);
      settings = resolveEffectiveWorkspaceConfig(workspace, config, {
        githubWorkflowsFallback: 'infer-from-disk',
        inferBrunoFromDisk: true,
      });
    } catch (error) {
      const failed = { kind: 'failed' as const, error: message(error) };
      update({ delivery: failed, acceptance: failed, sensors: failed });
      return;
    }
    const planned = Promise.resolve().then(() =>
      plan(document, settings.delivery.hypermediaFormat, selection),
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
    const workflowFiles = () =>
      renderGithubWorkflows(settings.delivery.hypermediaFormat, {
        bruno: settings.delivery.bruno,
        workspaceDelivery: config.delivery,
        concurrency: settings.acceptance.concurrency,
      });
    const acceptance = async () => {
      let files: Record<string, string> = {};
      let releaseFiles: Record<string, string> | undefined;
      let workflows: Record<string, string> | undefined;
      let flows = 0;
      const hasScenarios = document.stories.length > 0;
      try {
        const projection = await planned;
        if (projection.status === 'blocked') {
          if (
            config.delivery?.githubWorkflows === true &&
            (await stillOnDisk())
          ) {
            const generated = workflowFiles();
            const { missing } = checkManagedFiles(workspace.root, generated);
            if (missing.length)
              writeManagedFiles(
                workspace.root,
                Object.fromEntries(
                  missing.map((file) => {
                    const name = path.basename(file);
                    return [name, generated[name]!];
                  }),
                ),
              );
          }
          update({
            acceptance: {
              kind: 'blocked',
              error: 'API 草稿存在阻断，保留上一次发布契约与验收产物。',
            },
          });
          return;
        }
        if (!isCurrent()) return;
        checkWorkspacePath(workspace.root, workspace.acceptance, 'directory');
        const { delivery } = settings;
        const rendered = await renderAcceptance(document, {
          openapi: true,
          tests: hasScenarios,
          hypermediaFormat: delivery.hypermediaFormat,
          selection,
          bruno: delivery.bruno,
        });
        files = rendered.files;
        releaseFiles = rendered.releaseFiles;
        flows = rendered.flowCount;
        if (delivery.githubWorkflows) {
          workflows = workflowFiles();
          checkManagedFiles(workspace.root, workflows, { forWrite: true });
        }
      } catch (error) {
        update({ acceptance: { kind: 'blocked', error: message(error) } });
        return;
      }
      try {
        checkWorkspacePath(workspace.root, workspace.acceptance, 'directory');
        const commit = await prepareAcceptanceOutput(workspace, files, {
          preserveBruno: !settings.delivery.bruno,
        });
        if (!(await stillOnDisk())) return;
        checkWorkspacePath(workspace.root, workspace.acceptance, 'directory');
        if (releaseFiles) {
          checkWorkspacePath(workspace.root, workspace.release, 'directory');
          if (
            !verifyDirectoryOutput(workspace.release, releaseFiles).synchronized
          ) {
            mkdirSync(workspace.delivery, { recursive: true });
            writeOutput(workspace.release, releaseFiles);
          }
        }
        await commit();
        if (workflows) writeManagedFiles(workspace.root, workflows);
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
