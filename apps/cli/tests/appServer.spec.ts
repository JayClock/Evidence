import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { expect, it } from 'vitest';
import { MAX_FRAME_BYTES, MAX_HEADER_BYTES, VERSION } from '@evidence/protocol';
import { readFrames } from '@evidence/runtime/rpc';
import { cli } from './workspaceServer.js';

type Reply = {
  id: string | number | null;
  error?: {
    code: number;
    data: { code: string; retryable: boolean; correlationId: string };
  };
  result?: { capabilities: string[] };
};
function start() {
  const child = spawn(
    process.execPath,
    [resolve(cli), 'app-server', '--stdio'],
    {
      timeout: 12000,
      env: { ...process.env, FORCE_COLOR: undefined },
    },
  );
  child.stdin.on('error', () => undefined);
  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', (text) => (stderr += text));
  const closed = once(child, 'close');
  const records = async () => {
    const replies: Reply[] = [];
    for await (const frame of readFrames(child.stdout)) {
      if ('error' in frame) throw Error(frame.error);
      replies.push(frame.value as Reply);
    }
    return replies;
  };
  return {
    child,
    records,
    async finished(code = 0) {
      expect(await closed, stderr).toEqual([code, null]);
      expect(stderr).toBe('');
    },
  };
}
const framed = (json: string | Buffer) => {
  const body = Buffer.from(json);
  return Buffer.concat([
    Buffer.from(`Content-Length: ${body.length}\r\n\r\n`),
    body,
  ]);
};
const frame = (id: number | string, method: string, params: unknown = {}) =>
  framed(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
const hello = frame('采购', 'initialize', { version: VERSION });

it('handles a split header, split UTF-8 and multiple frames and negotiates the paired version', async () => {
  const { child, records, finished } = start();
  const replies = records();
  child.stdin.write(
    Buffer.concat([
      frame(0, 'shutdown'),
      frame(1, 'initialize', { version: { major: 2, minor: 0 } }),
      frame(2, 'initialize', { version: VERSION, buildId: 'bad' }),
      hello.subarray(0, 12),
    ]),
  );
  const split = hello.indexOf('采') + 1;
  child.stdin.write(hello.subarray(12, split));
  await delay(10);
  child.stdin.write(hello.subarray(split));
  child.stdin.write(
    Buffer.concat([
      frame(3, 'story.project', { sessionId: 's', revision: 0 }),
      frame(4, 'shutdown'),
    ]),
  );
  const results = await replies;
  await finished();
  expect(results.map((r) => r.error?.data.code)).toEqual([
    'NOT_INITIALIZED',
    'PROTOCOL_VERSION_MISMATCH',
    'BUILD_MISMATCH',
    undefined,
    'METHOD_NOT_FOUND',
    undefined,
  ]);
  expect(results[1].error).toMatchObject({
    code: -32004,
    data: { retryable: false, correlationId: expect.any(String) },
  });
  expect(results[3]).toMatchObject({
    id: '采购',
    result: {
      version: VERSION,
      maxFrameBytes: MAX_FRAME_BYTES,
      capabilities: expect.arrayContaining(['story.read']),
    },
  });
  expect(results[3].result?.capabilities).not.toContain('story.project');
  expect(results.at(-1)?.result).toEqual({});
});

it('recovers after malformed JSON and invalid UTF-8 in correctly delimited frames', async () => {
  const { child, records, finished } = start();
  const replies = records();
  child.stdin.end(
    Buffer.concat([framed(Buffer.from([255])), framed('{'), hello]),
  );
  expect((await replies).map((r) => r.error?.code)).toEqual([
    -32700,
    -32700,
    undefined,
  ]);
  await finished();
});

it.each([
  [
    'legacy',
    '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"version":{"major":1,"minor":2}}}\n',
    'PROTOCOL_VERSION_MISMATCH',
  ],
  [
    'oversized body',
    `Content-Length: ${MAX_FRAME_BYTES + 1}\r\n\r\n`,
    'FRAME_TOO_LARGE',
  ],
  [
    'unbounded header',
    `Content-Length: ${' '.repeat(MAX_HEADER_BYTES)}`,
    'HEADER_TOO_LARGE',
  ],
  [
    'duplicate length',
    'Content-Length: 2\r\nContent-Length: 2\r\n\r\n',
    'INVALID_FRAME',
  ],
])('closes on %s before reading a body', async (_case, input, code) => {
  const { child, records, finished } = start();
  const replies = records();
  child.stdin.write(input);
  expect(await replies).toMatchObject([
    { id: null, error: { data: { code } } },
  ]);
  await finished(1);
});

it('keeps workspace.detach and private launch material unavailable on public stdio', async () => {
  const { child, records, finished } = start();
  const replies = records();
  child.stdin.end(
    Buffer.concat([
      hello,
      frame(1, 'workspace.detach', { sessionId: 's' }),
      frame(2, 'agent.start', {
        sessionId: 's',
        operationId: 'op',
        taskId: 'task',
        expectedRevision: 0,
        prompt: 'test',
        apiKey: 'redacted',
      }),
      frame(3, 'shutdown'),
    ]),
  );
  const [ready, detached, launchMaterial] = await replies;
  expect(ready.result?.capabilities).not.toContain('workspace.detach');
  expect(detached.error?.data.code).toBe('METHOD_NOT_FOUND');
  expect(launchMaterial.error?.data.code).toBe('INVALID_PARAMS');
  await finished();
});
