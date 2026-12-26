import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import {
  createRuntimeRpcClient,
  type RuntimeEvent,
} from '@evidence/runtime/rpc';
export const cli = resolve(import.meta.dirname, '../dist/cli.js');
export function start(drafts?: string, env?: NodeJS.ProcessEnv) {
  const child = spawn(process.execPath, [cli, 'app-server', '--stdio'], {
    timeout: 90000,
    env: {
      ...process.env,
      EVIDENCE_PI_AGENT_DIR: undefined,
      EVIDENCE_PI_HARNESS_CONFIG: undefined,
      ...env,
      EVIDENCE_DRAFTS_DIR: drafts,
      FORCE_COLOR: undefined,
    },
  });
  const closed = once(child, 'close');
  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', (text) => (stderr += text));
  const events: { jsonrpc: '2.0'; method: 'event'; params: RuntimeEvent }[] =
    [];
  let updated = Promise.withResolvers<void>();
  let disconnected: Error | undefined;
  const { call } = createRuntimeRpcClient(child.stdout, child.stdin, {
    onEvent(params) {
      events.push({ jsonrpc: '2.0', method: 'event', params });
      updated.resolve();
      updated = Promise.withResolvers<void>();
    },
    onDisconnect(error) {
      disconnected = error;
      updated.resolve();
    },
  });
  return {
    kill: async () => {
      child.kill('SIGKILL');
      await closed;
    },
    call,
    events,
    async terminal(taskId: string) {
      for (;;) {
        const end = events.find(
          ({ params }) =>
            params.taskId === taskId &&
            ['completed', 'failed', 'cancelled'].includes(params.type),
        );
        if (end) return end.params;
        if (disconnected) throw disconnected;
        await updated.promise;
      }
    },
    async close() {
      child.stdin.end();
      assert.deepEqual(
        await closed,
        [0, null],
        stderr || disconnected?.message,
      );
    },
  };
}
