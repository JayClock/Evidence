import { watchWorkspaceDelivery } from '@evidence/runtime/delivery';
import type { CommandContext } from '../context.js';
import { reportPendingAssumptions } from './pendingAssumptions.js';

export async function watchDelivery(
  root: string,
  context: CommandContext,
): Promise<number> {
  const controller = new AbortController();
  let exitCode: number | undefined;
  const stop = (code: number) => {
    exitCode ??= code;
    controller.abort();
  };
  const interrupt = () => stop(130);
  const terminate = () => stop(143);
  const reportError = (error: unknown) =>
    context.stderr(error instanceof Error ? error.message : String(error));

  process.on('SIGINT', interrupt);
  process.on('SIGTERM', terminate);
  try {
    await watchWorkspaceDelivery(root, {
      signal: controller.signal,
      onError(error) {
        stop(1);
        reportError(error);
      },
      onResult(result) {
        if (result.kind !== 'synced') {
          context.stderr(`Delivery ${result.kind}: ${result.error}`);
          return;
        }
        reportPendingAssumptions(context, result.pendingAssumptions);
        for (const { code, message } of result.warnings)
          context.stderr(`${code}: ${message}`);
        context.stdout(
          `OpenAPI and acceptance synchronized (${result.flowCount} flows).`,
        );
      },
    });
  } catch (error) {
    if (exitCode === undefined) throw error;
    reportError(error);
  } finally {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', terminate);
  }
  return exitCode ?? 0;
}
