import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import assert from 'node:assert/strict';
import {
  parseRequest,
  parseResponse,
  event,
  type Method,
} from '@evidence/protocol';
export const cli = resolve(import.meta.dirname, '../dist/cli.js');
export function start(
  drafts?: string,
  provider?: string,
  env?: NodeJS.ProcessEnv,
) {
  const child = spawn(process.execPath, [cli, 'app-server', '--stdio'], {
    timeout: 40000,
    env: {
      ...process.env,
      ...env,
      EVIDENCE_DRAFTS_DIR: drafts,
      EVIDENCE_ACP_EXECUTABLE: provider,
      FORCE_COLOR: undefined,
    },
  });
  const closed = once(child, 'close');
  const lines = createInterface({ input: child.stdout })[
    Symbol.asyncIterator
  ]();
  const events: ReturnType<typeof event.parse>[] = [];
  let id = 0;
  async function call(method: Method, params: unknown = {}) {
    const request = parseRequest({ jsonrpc: '2.0', id: ++id, method, params });
    child.stdin.write(JSON.stringify(request) + '\n');
    for (;;) {
      const { value, done } = await lines.next();
      if (done) throw Error('Unexpected server EOF');
      const message = JSON.parse(value);
      if (message.method === 'event') {
        events.push(event.parse(message));
        continue;
      }
      const response = parseResponse(message, request);
      if ('error' in response)
        throw Object.assign(Error(response.error.message), response.error.data);
      return response.result;
    }
  }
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
        const line = await lines.next();
        if (line.done) throw Error('Unexpected server EOF');
        events.push(event.parse(JSON.parse(line.value)));
      }
    },
    async close() {
      child.stdin.end();
      assert.deepEqual(await closed, [0, null]);
    },
  };
}
