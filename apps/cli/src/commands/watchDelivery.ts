import {
  createWorkspaceRevisionGuard,
  readWorkspaceDeliverableInputs,
  syncWorkspacePipeline,
  type WorkspaceAcceptanceSync,
} from '@evidence/delivery-pipeline';
import {
  openWorkspace,
  readStableModelRoot,
  watchModelSource,
} from '@evidence/model-io';
import { equalJsonData } from '@evidence/schema';
import type { CommandContext } from '../context.js';
import { rulePathsOf } from '../model.js';

/** Watch stable saved inputs and publish with the same guards as desktop autosync. */
export async function watchDelivery(
  root: string,
  context: CommandContext,
): Promise<number> {
  async function read() {
    const workspace = openWorkspace(root);
    const { document, digest, changedDuringRead, issues, files } =
      await readStableModelRoot(workspace.model, { verifyUnchanged: true });
    if (changedDuringRead)
      throw new Error('SOURCE_CHANGED: FM 输入在读取期间发生变化');
    if (issues.length)
      throw new Error(
        issues
          .map(({ path, message }) => `FM_INVALID: ${path}: ${message}`)
          .join('\n'),
      );
    const inputs = readWorkspaceDeliverableInputs(workspace);
    return {
      workspace,
      inputs,
      document,
      rulePaths: rulePathsOf(files),
      sourceDigest: digest,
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
      const key = [sourceDigest, inputs.selection, inputs.effectiveConfig];
      if (equalJsonData(key, synced) || stopping) return;
      const guard = createWorkspaceRevisionGuard(workspace, {
        inputs,
        sourceDigest,
        isCurrent: () => !stopping,
      });
      let acceptance: WorkspaceAcceptanceSync | undefined;
      let draftError: string | undefined;
      const draft = await syncWorkspacePipeline({
        ...job,
        guard,
        onDraft: (status) => {
          if ('error' in status) draftError = status.error;
        },
        onAcceptance: (status) => {
          acceptance = status;
        },
      });
      if (!(await guard())) return;
      if (draft) {
        for (const { code, message } of draft.plan.issues)
          context.stderr(`${code}: ${message}`);
        context.stdout(
          `OpenAPI draft: ${draft.result.status} (${draft.result.changedFiles.length} files updated).`,
        );
      }
      if (draft && acceptance) synced = key;
      if (acceptance && !('error' in acceptance))
        context.stdout(
          acceptance.kind === 'synced'
            ? `OpenAPI release and acceptance synchronized (${acceptance.flows} flows).`
            : 'OpenAPI release synchronized; no acceptance flows.',
        );
      if (acceptance && 'error' in acceptance)
        context.stderr(`Acceptance ${acceptance.kind}: ${acceptance.error}`);
      if (draftError) context.stderr(`OpenAPI draft failed: ${draftError}`);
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
