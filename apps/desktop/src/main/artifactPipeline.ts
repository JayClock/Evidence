import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type { ArtifactStatus } from '@evidence-poc/desktop-contracts/delivery';
import {
  renderDeliverables,
  renderGithubWorkflows,
} from '@evidence-poc/evidence-acceptance';
import { createSensorsEngine } from '@evidence-poc/evidence-agent-sensors';
import {
  ContextDeliveryBlockedError,
  planContextDelivery,
  readWorkspaceDeploymentOverlay,
  writeOutput,
  writeContextDelivery,
} from '@evidence-poc/evidence-api';
import {
  checkManagedFiles,
  checkWorkspacePath,
  openWorkspace,
  readDeliverySelection,
  readWorkspaceConfig,
  writeManagedFiles,
} from '@evidence-poc/evidence-model-io';
import { savedDeliveryStatus } from './deliveryProjection';
import type { PersistedModel } from './livePersistence';
import {
  generatedOutputMatches,
  prepareAcceptanceOutput,
} from './workspaceAcceptanceOutput';
import { resolveDesktopWorkspaceConfig } from './desktopWorkspaceConfig';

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
  plan = planContextDelivery,
  writeDelivery = writeContextDelivery,
  renderAcceptance = renderDeliverables,
  runSensors = createSensorsEngine().runFullSensors,
}: {
  fingerprint: (rootPath: string) => Promise<string | null>;
  plan?: typeof planContextDelivery;
  writeDelivery?: typeof writeContextDelivery;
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
    let overlay: ReturnType<typeof readWorkspaceDeploymentOverlay>;
    const readOverlay = () =>
      readWorkspaceDeploymentOverlay(
        rootPath,
        config.delivery?.deploymentOverlay,
      );
    const stillOnDisk = async () =>
      isCurrent() &&
      (await fingerprint(rootPath)) === sourceDigest &&
      (!selection ||
        JSON.stringify(readDeliverySelection(rootPath)) ===
          JSON.stringify(selection)) &&
      (!config ||
        (JSON.stringify(readWorkspaceConfig(rootPath)) ===
          JSON.stringify(config) &&
          JSON.stringify(readOverlay()) === JSON.stringify(overlay))) &&
      isCurrent();
    if (!(await stillOnDisk())) return;
    update({});
    let workspace: ReturnType<typeof openWorkspace>;
    let settings: ReturnType<typeof resolveDesktopWorkspaceConfig>;
    try {
      workspace = openWorkspace(rootPath);
      selection = readDeliverySelection(rootPath);
      config = readWorkspaceConfig(rootPath);
      overlay = readOverlay();
      settings = resolveDesktopWorkspaceConfig(
        workspace,
        config,
        overlay !== undefined,
      );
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
            kind:
              error instanceof ContextDeliveryBlockedError
                ? 'blocked'
                : 'failed',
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
    const workflowFiles = (
      contexts: Awaited<typeof planned>['release']['contexts'],
    ) =>
      renderGithubWorkflows({ contexts }, settings.delivery.hypermediaFormat, {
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
        if (projection.contexts.some(({ status }) => status === 'blocked')) {
          if (
            config.delivery?.githubWorkflows === true &&
            (await stillOnDisk())
          ) {
            const generated = workflowFiles(projection.release.contexts);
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
        let contexts = projection.release.contexts;
        // Legacy workspaces keep the existing draft-only contract projection.
        const openapi =
          config.delivery?.hypermediaFormat !== undefined ||
          config.delivery?.deploymentOverlay !== undefined;
        if (hasScenarios || openapi) {
          const rendered = await renderAcceptance(document, {
            openapi,
            tests: hasScenarios,
            hypermediaFormat: delivery.hypermediaFormat,
            selection,
            bruno: delivery.bruno,
            deploymentOverlay: overlay,
          });
          files = rendered.files;
          if (openapi) releaseFiles = rendered.releaseFiles;
          flows = rendered.flowCount;
          contexts = rendered.contexts;
        }
        if (delivery.githubWorkflows) {
          workflows = workflowFiles(contexts);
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
          if (!generatedOutputMatches(workspace.release, releaseFiles)) {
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
