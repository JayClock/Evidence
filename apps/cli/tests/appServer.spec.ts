import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { expect, it } from 'vitest';
import { MAX_FRAME_BYTES, VERSION } from '@evidence/protocol';
function start() {
  const child = spawn(
    process.execPath,
    [resolve(import.meta.dirname, '../dist/cli.js'), 'app-server', '--stdio'],
    { timeout: 12000, env: { ...process.env, FORCE_COLOR: undefined } },
  );
  let stdout = '',
    stderr = '';
  child.stdout.setEncoding('utf8').on('data', (s) => (stdout += s));
  child.stderr.setEncoding('utf8').on('data', (s) => (stderr += s));
  const closed = once(child, 'close');
  return {
    child,
    async finish() {
      expect(await closed, stderr).toEqual([0, null]);
      expect(stderr).toBe('');
      return stdout
        .trim()
        .split('\n')
        .map((s) => JSON.parse(s));
    },
  };
}
function frame(id: number | string, method: string, params: unknown = {}) {
  return JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n';
}
const hello = frame('采购', 'initialize', { version: VERSION });
it('handles split utf8 and multiple frames, rejects unavailable calls and exits on shutdown', async () => {
  const { child, finish } = start();
  const bytes = Buffer.from(hello);
  const split = bytes.indexOf('采') + 1;
  child.stdin.write(
    frame(0, 'shutdown') +
      frame(1, 'initialize', { version: { major: 2, minor: 0 } }) +
      frame(2, 'initialize', { version: VERSION, buildId: 'bad' }),
  );
  child.stdin.write(bytes.subarray(0, split));
  await delay(20);
  child.stdin.write(bytes.subarray(split));
  child.stdin.write(frame(3, 'not.a.method') + frame(4, 'shutdown'));
  const results = await finish();
  expect(results.map((r) => r.error?.data.code)).toEqual([
    'NOT_INITIALIZED',
    'INVALID_PARAMS',
    'BUILD_MISMATCH',
    undefined,
    'METHOD_NOT_FOUND',
    undefined,
  ]);
  expect(results[3]).toMatchObject({
    id: '采购',
    result: { version: VERSION, maxFrameBytes: MAX_FRAME_BYTES },
  });
  expect(results.at(-1).result).toEqual({});
}, 15000);
it('resumes after invalid JSON, invalid UTF-8 and oversized input and closes on EOF', async () => {
  const { child, finish } = start();
  child.stdin.write(Buffer.from([255, 10]));
  child.stdin.end('{\n' + 'x'.repeat(MAX_FRAME_BYTES + 1) + '\n' + hello);
  expect((await finish()).map((r) => r.error?.code)).toEqual([
    -32700,
    -32700,
    -32600,
    undefined,
  ]);
}, 15000);
it('preserves order with slow output', async () => {
  const { child, finish } = start();
  child.stdout.pause();
  child.stdin.end(
    hello +
      Array.from({ length: 3000 }, (_, i) => frame(i, 'unknown')).join(''),
  );
  await delay(1000);
  child.stdout.resume();
  const records = await finish();
  expect(records.slice(1).map((r) => r.id)).toEqual(
    Array.from({ length: 3000 }, (_, i) => i),
  );
}, 15000);

it('keeps workspace.detach unavailable on the public stdio channel', async () => {
  const { child, finish } = start();
  child.stdin.end(
    hello +
      frame(1, 'workspace.detach', { sessionId: 's' }) +
      frame(2, 'shutdown'),
  );
  const [ready, detached] = await finish();
  expect(ready.result.capabilities).not.toContain('workspace.detach');
  expect(detached.error.data.code).toBe('METHOD_NOT_FOUND');
});
