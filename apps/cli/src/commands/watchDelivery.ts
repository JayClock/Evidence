import {
  createWorkspaceRevisionGuard,
  readWorkspaceDeliverableInputs,
  syncWorkspacePipeline,
} from '@evidence-poc/evidence-acceptance';
import {
  openWorkspace,
  watchModelSource,
} from '@evidence-poc/evidence-model-io';
import { loadModel, type HypermediaFormat } from '@evidence-poc/evidence-api';
import { equalJsonData } from '@evidence-poc/evidence-schema';
import type { CommandContext } from '../context.js';

/** Watch stable saved inputs. Draft sync never publishes a release. */
export async function watchDelivery(
  root: string,
  explicitFormat: HypermediaFormat | undefined,
  context: CommandContext,
): Promise<number> {
  async function read() {
    const workspace = openWorkspace(root);
    const { index, diagnostics } = await loadModel(workspace.model);
    if (!index)
      throw new Error(
        diagnostics
          .map(({ code, message }) => `${code}: ${message}`)
          .join('\n'),
      );
    const inputs = readWorkspaceDeliverableInputs(workspace, {
      overrides: { hypermediaFormat: explicitFormat },
    });
    return {
      workspace,
      inputs,
      document: index.document,
      sourceDigest: index.modelDigest,
    };
  }
  let synced: unknown;
  let lastError: string | undefined;
  let dirty = false;
  let stopping = false;
  let running: Promise<void> | undefined;
  const stopped = Promise.withResolvers<number>();
  const stop = (code: number) => {
    stopping = true;
    stopped.resolve(code);
  };
  const interrupt = () => stop(130);
  const terminate = () => stop(143);

  async function sync() {
    try {
      const job = await read();
      const { workspace, inputs, sourceDigest } = job;
      const key = [
        sourceDigest,
        inputs.selection,
        inputs.effectiveConfig.delivery.hypermediaFormat,
      ];
      if (equalJsonData(key, synced) || stopping) return;
      const guard = createWorkspaceRevisionGuard(workspace, {
        inputs,
        sourceDigest,
        isCurrent: () => !stopping,
      });
      const draft = await syncWorkspacePipeline({ ...job, guard });
      if (draft) {
        for (const { code, message } of draft.plan.issues)
          context.stderr(`${code}: ${message}`);
        context.stdout(
          `OpenAPI draft: ${draft.result.status} (${draft.result.changedFiles.length} files updated).`,
        );
        synced = key;
      }
      lastError = undefined;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      if (!stopping && message !== lastError) context.stderr(message);
      lastError = message;
    }
  }
  const schedule = () => {
    dirty = true;
    running ??= (async () => {
      while (dirty && !stopping) {
        dirty = false;
        await sync();
      }
    })().finally(() => {
      running = undefined;
      if (dirty && !stopping) schedule();
    });
  };

  const workspace = openWorkspace(root);
  const watcher = watchModelSource(workspace.model, schedule, {
    additionalFiles: [workspace.config, workspace.deliverySelection],
    persistent: true,
    onError: (error) => {
      context.stderr(error instanceof Error ? error.message : String(error));
      stop(1);
    },
  });
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', terminate);
  try {
    await Promise.race([watcher.ready, stopped.promise]);
    if (!stopping) schedule();
    return await stopped.promise;
  } finally {
    await watcher.close();
    await running;
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', terminate);
  }
}
