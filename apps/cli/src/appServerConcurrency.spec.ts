import { PassThrough, Writable } from 'node:stream';
import { expect, it, vi } from 'vitest';
import { VERSION, MAX_FRAME_BYTES, type Request } from '@evidence/protocol';
import { serve } from './appServer.js';
import { rpcOutput } from './rpcOutput.js';

const handle = vi.hoisted(() =>
  vi.fn<(request: Request) => Promise<unknown>>(),
);
const shutdown = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('@evidence/runtime', async (load) => ({
  ...(await load<typeof import('@evidence/runtime')>()),
  createRuntimeHost: () => ({ handle, shutdown }),
}));

it('admits independent RPCs, rejects duplicate IDs and saturation before dispatch, and drains on shutdown', async () => {
  const blocked = Promise.withResolvers<void>();
  handle.mockImplementation(async ({ params }) => {
    if (!('sessionId' in params)) throw Error('UNEXPECTED');
    if ('taskId' in params)
      return {
        sessionId: params.sessionId,
        taskId: params.taskId,
        accepted: true,
      };
    if (params.sessionId === 'A') await blocked.promise;
    return {
      sessionId: params.sessionId,
      revision: 0,
      sourceDigest: 'digest',
      data: {},
    };
  });
  const input = new PassThrough();
  const output = new PassThrough();
  const records: {
    id: number;
    error?: { message: string };
    result?: unknown;
  }[] = [];
  output
    .setEncoding('utf8')
    .on('data', (frame) => records.push(JSON.parse(frame)));
  const finished = serve('test', input, output);
  const write = (id: number, method: string, params: unknown) =>
    input.write(JSON.stringify({ id, jsonrpc: '2.0', method, params }) + '\n');
  write(0, 'initialize', { version: VERSION });
  write(1, 'workspace.snapshot', { sessionId: 'A' });
  write(2, 'workspace.snapshot', { sessionId: 'B' });
  write(1, 'workspace.snapshot', { sessionId: 'A' });
  try {
    await vi.waitFor(() => expect(records).toHaveLength(3));
    expect(records).toContainEqual(
      expect.objectContaining({
        id: 2,
        result: expect.objectContaining({ sessionId: 'B' }),
      }),
    );
    expect(records.find((r) => r.id === 1)?.error?.message).toBe(
      'REQUEST_ID_REUSED',
    );
    for (let id = 3; id <= 58; id++)
      write(id, 'workspace.snapshot', { sessionId: 'A' });
    write(59, 'task.cancel', { sessionId: 'B', taskId: 'cancel' });
    write(60, 'shutdown', {});
    await vi.waitFor(() => expect(records.at(-1)?.id).toBe(59));
    expect(records.find((r) => r.id === 58)?.error?.message).toBe(
      'SERVER_BUSY',
    );
    expect(handle.mock.calls).toHaveLength(58);
  } finally {
    blocked.resolve();
    input.end();
    await finished;
  }
  expect(records.at(-1)).toEqual({ jsonrpc: '2.0', id: 60, result: {} });
  expect(records).toHaveLength(62);
});

it('serializes whole chunk groups while applying byte and frame limits', async () => {
  const out = new PassThrough({ highWaterMark: 64 });
  const writer = rpcOutput(out, vi.fn());
  const body = 'X'.repeat(MAX_FRAME_BYTES);
  const groups = [1, 2].map((id) =>
    writer.send({ body }, { id, sessionId: 's', revision: 1 }),
  );
  const ids: number[] = [];
  out.setEncoding('utf8').on('data', (s) => ids.push(JSON.parse(s).params.id));
  await Promise.all(groups);
  await writer.close();
  expect(ids).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2, 2]);
});

it('unblocks a full output queue when the reader closes', async () => {
  const out = new Writable({
    highWaterMark: 1,
    write() {
      /* simulate a stalled pipe */
    },
  });
  const lost = vi.fn();
  const writer = rpcOutput(out, lost);
  const writes = Array.from({ length: 128 }, () => writer.send({ ok: true }));
  expect(() => writer.send({ ok: true })).toThrow('OUTPUT_LIMIT');
  await Promise.resolve();
  out.destroy();
  const settled = await Promise.allSettled(writes);
  expect(settled.every((r) => r.status === 'rejected')).toBe(true);
  await writer.close();
  expect(lost).toHaveBeenCalledOnce();
});

it('keeps the transport available for recovery when shutdown cannot save', async () => {
  shutdown.mockRejectedValueOnce(Error('SOURCE_CHANGED'));
  handle.mockResolvedValueOnce({
    sessionId: 'A',
    revision: 0,
    sourceDigest: 'digest',
    data: {},
  });
  const input = new PassThrough();
  const output = new PassThrough();
  const records: unknown[] = [];
  output
    .setEncoding('utf8')
    .on('data', (frame) => records.push(JSON.parse(frame)));
  const finished = serve('test', input, output);
  const write = (id: number, method: string, params: unknown) =>
    input.write(JSON.stringify({ id, jsonrpc: '2.0', method, params }) + '\n');
  write(0, 'initialize', { version: VERSION });
  write(1, 'shutdown', {});
  write(2, 'workspace.snapshot', { sessionId: 'A' });
  write(3, 'shutdown', {});
  input.end();
  await expect(finished).resolves.toBe(0);
  expect(records.slice(1)).toMatchObject([
    { id: 1, error: { message: 'SOURCE_CHANGED' } },
    { id: 2, result: { sessionId: 'A' } },
    { id: 3, result: {} },
  ]);
});
