import {
  createWorkspaceRevisionGuard,
  readWorkspaceDeliverableInputs,
  syncWorkspacePipeline,
} from '@evidence/delivery-pipeline';
import {
  openWorkspace,
  readStableModelRoot,
  watchModelSource,
} from '@evidence/model-io';
import { equalJsonData } from '@evidence/schema';
import type { CommandContext } from '../context.js';
import { rulePathsOf } from '../model.js';
import { reportPendingAssumptions } from './pendingAssumptions.js';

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
      const key = [sourceDigest, inputs.effectiveConfig];
      if (equalJsonData(key, synced) || stopping) return;
      const guard = createWorkspaceRevisionGuard(workspace, {
        inputs,
        sourceDigest,
        isCurrent: () => !stopping,
      });
      const result = await syncWorkspacePipeline({ ...job, guard });
      if (!result || !(await guard())) return;
      if (result.kind === 'synced') {
        reportPendingAssumptions(context, result.plan.pendingAssumptions);
        for (const { code, message } of result.plan.warnings)
          context.stderr(`${code}: ${message}`);
        context.stdout(
          `OpenAPI and acceptance synchronized (${result.plan.stats?.flowCount ?? 0} flows).`,
        );
      } else {
        context.stderr(`Delivery ${result.kind}: ${result.error}`);
      }
      if (result.kind !== 'failed') synced = key;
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
    additionalFiles: [workspace.config],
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
