import { once } from 'node:events';
import { startWorkspaceMock } from '@evidence/runtime';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';
import { getWorkspace } from '../model.js';

export async function mockCommand(
  options: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const flowId = stringOption(options.flow);
  if (!flowId) throw new Error('mock requires --flow <id>');
  const port = Number(stringOption(options.port));
  if (!Number.isInteger(port) || port < 0 || port > 65535)
    throw new Error('--port must be an integer from 0 to 65535');
  const { root } = getWorkspace(context, options);
  const server = await startWorkspaceMock(root, flowId, port);
  let exitCode = 0;
  const stop = (code: number) => {
    exitCode = code;
    server.close();
    server.closeAllConnections();
  };
  const interrupt = () => stop(130);
  const terminate = () => stop(143);
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', terminate);
  try {
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('Expected an HTTP mock listening on a loopback port');
    const closed = once(server, 'close');
    context.stdout(
      `Evidence development mock (X-Evidence-Mock: 1) at http://${address.address}:${address.port}\n` +
        `Replaying only flow ${flowId}. Send X-Evidence-Session and X-Evidence-Role. X-Evidence-Actor defaults to primary.\n` +
        'POST /__evidence/reset resets one session. Ctrl+C stops the server. Use synthetic data without credentials.',
    );
    await closed;
    return exitCode;
  } finally {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', terminate);
    if (server.listening) stop(1);
  }
}
