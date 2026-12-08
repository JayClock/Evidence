import { resolveEffectiveWorkspaceConfig } from '@evidence-poc/evidence-acceptance';
import {
  openWorkspace,
  readDeliverySelection,
  readWorkspaceConfig,
  watchModelSource,
} from '@evidence-poc/evidence-model-io';
import {
  loadModel,
  syncWorkspaceDraft,
  type HypermediaFormat,
} from '@evidence-poc/evidence-api';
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
    const selection = readDeliverySelection(root);
    const { hypermediaFormat: format } = resolveEffectiveWorkspaceConfig(
      workspace,
      readWorkspaceConfig(root),
      { overrides: { hypermediaFormat: explicitFormat } },
    ).delivery;
    return {
      workspace,
      selection,
      format,
      document: index.document,
      key: JSON.stringify([index.modelDigest, selection, format]),
    };
  }
  let synced: string | undefined;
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
      const { key, document, workspace, selection, format } = await read();
      if (key === synced || stopping) return;
      const draft = await syncWorkspaceDraft({
        workspace,
        document,
        selection,
        hypermediaFormat: format,
        isStillCurrent: async () =>
          !stopping && (await read()).key === key && !stopping,
      });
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
