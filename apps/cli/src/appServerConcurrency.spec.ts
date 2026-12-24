import { PassThrough, Readable, Writable } from 'node:stream';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  CHUNK_BYTES,
  MAX_CHUNKS,
  VERSION,
  type Request,
} from '@evidence/protocol';
import { randomUUID } from 'node:crypto';
import {
  BoundedWriter,
  createRuntimeRpcClient,
  readFrames,
  sendTransfers,
} from '@evidence/runtime/rpc';
import { serve } from './appServer.js';
import type * as Runtime from '@evidence/runtime';

const handle = vi.hoisted(() =>
  vi.fn<(request: Request, signal: AbortSignal) => Promise<unknown>>(),
);
const shutdown = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('@evidence/runtime', async (load) => ({
  ...(await load<typeof Runtime>()),
  createRuntimeHost: () => ({ handle, shutdown }),
}));
beforeEach(() => {
  handle.mockReset();
  shutdown.mockClear();
});

function pipe(handshakeMs?: number) {
  const input = new PassThrough();
  const output = new PassThrough();
  const finished = serve('test', input, output, undefined, handshakeMs);
  return { input, output, finished };
}
function frames(input: PassThrough) {
  const writer = new BoundedWriter(input);
  return (id: number | string, method: string, params: object) =>
    writer.write({ id, jsonrpc: '2.0', method, params });
}
function observe(output: PassThrough) {
  const records: {
    id: number | string | null;
    error?: { message: string };
    result?: unknown;
  }[] = [];
  void (async () => {
    for await (const frame of readFrames(output))
      if ('value' in frame)
        records.push(frame.value as (typeof records)[number]);
  })();
  return records;
}
const snapshot = (sessionId: string) => ({
  sessionId,
  revision: 0,
  sourceDigest: 'digest',
  data: {},
});

it('admits independent requests, rejects duplicate IDs and preserves control capacity under saturation', async () => {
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
    return snapshot(params.sessionId);
  });
  const { input, output, finished } = pipe();
  const write = frames(input);
  const records = observe(output);
  try {
    await write(0, 'initialize', { version: VERSION });
    await write(1, 'workspace.snapshot', { sessionId: 'A' });
    await write(2, 'workspace.snapshot', { sessionId: 'B' });
    await write('1', 'workspace.snapshot', { sessionId: 'A' });
    await vi.waitFor(() => expect(records).toHaveLength(3));
    expect(records).toMatchObject([
      { id: 0 },
      { id: 2, result: { sessionId: 'B' } },
      { id: null, error: { message: 'REQUEST_ID_REUSED' } },
    ]);
    for (let id = 3; id <= 58; id++)
      await write(id, 'workspace.snapshot', { sessionId: 'A' });
    await write(59, 'task.cancel', { sessionId: 'B', taskId: 'cancel' });
    await write(60, 'shutdown', {});
    await write(61, 'shutdown', {});
    await vi.waitFor(() => expect(records.at(-1)?.id).toBe(61));
    expect(records.at(-1)?.error?.message).toBe('HOST_CLOSING');
    expect(records.find((r) => r.id === 58)?.error?.message).toBe(
      'SERVER_BUSY',
    );
    expect(handle).toHaveBeenCalledTimes(58);
    expect(shutdown).not.toHaveBeenCalled();
  } finally {
    blocked.resolve();
    input.end();
    await finished;
    output.end();
  }
  await vi.waitFor(() => expect(records).toHaveLength(63));
  expect(records.at(-1)).toEqual({ jsonrpc: '2.0', id: 60, result: {} });
  expect(records.find((r) => r.id === 1)?.result).toEqual(snapshot('A'));
});

it('maps library cancellation to the exact dispatched request without killing its peers', async () => {
  const entered = Promise.withResolvers<void>();
  handle.mockImplementation(async ({ params }, signal) => {
    if (!('sessionId' in params)) throw Error('UNEXPECTED');
    if (params.sessionId === 'cancel-me') {
      const cancelled = Promise.withResolvers<never>();
      signal.addEventListener('abort', () => cancelled.reject(signal.reason), {
        once: true,
      });
      entered.resolve();
      return cancelled.promise;
    }
    return snapshot(params.sessionId);
  });
  const { input, output, finished } = pipe();
  const rpc = createRuntimeRpcClient(output, input);
  await rpc.call('initialize', { version: VERSION });
  const controller = new AbortController();
  const pending = rpc.call(
    'workspace.snapshot',
    { sessionId: 'cancel-me' },
    controller.signal,
  );
  const rejected = expect(pending).rejects.toMatchObject({
    code: 'REQUEST_CANCELLED',
  });
  await entered.promise;
  controller.abort();
  await rejected;
  expect(await rpc.call('workspace.snapshot', { sessionId: 'other' })).toEqual(
    snapshot('other'),
  );
  await rpc.call('shutdown');
  await expect(finished).resolves.toBe(0);
  output.end();
});

it('delivers a response when local work delays the first write turn', async () => {
  const output = new PassThrough();
  const writer = new BoundedWriter(output, 20);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    const response = { jsonrpc: '2.0', id: 1, result: snapshot('A') };
    const sent = writer.write(response);
    // Let the writer dequeue the frame, without yielding to setImmediate.
    await Promise.resolve();
    vi.advanceTimersByTime(40);
    await sent;
    output.end();
    const replies = [];
    for await (const frame of readFrames(output))
      if ('value' in frame) replies.push(frame.value);
    expect(replies).toEqual([response]);
  } finally {
    vi.useRealTimers();
    writer.dispose();
    output.destroy();
  }
});

it('drops a stalled write lane after a bounded deadline', async () => {
  const stalled = new Writable({
    highWaterMark: 1,
    write() {
      /* no reader */
    },
  });
  const writer = new BoundedWriter(stalled, 20);
  const lost = vi.fn();
  writer.onError(lost);
  const writes = Array.from({ length: 2 }, () =>
    writer.write({ jsonrpc: '2.0', method: 'event', params: {} }),
  );
  await expect(Promise.allSettled(writes)).resolves.toMatchObject([
    { status: 'rejected', reason: { message: 'OUTPUT_TIMEOUT' } },
    { status: 'rejected', reason: { message: 'OUTPUT_TIMEOUT' } },
  ]);
  expect(lost).toHaveBeenCalledOnce();
  await writer.drain();
  stalled.destroy();
  writer.dispose();
});

it('bounds the output queue even before the pipe starts draining', async () => {
  const stalled = new Writable({
    write() {
      /* no reader */
    },
  });
  const writer = new BoundedWriter(stalled);
  const writes = Array.from({ length: 129 }, () =>
    writer.write({ jsonrpc: '2.0', method: 'event' }),
  );
  expect(
    (await Promise.allSettled(writes)).every(
      (entry) =>
        entry.status === 'rejected' && entry.reason.message === 'OUTPUT_LIMIT',
    ),
  ).toBe(true);
  stalled.destroy();
  writer.dispose();
});

it.each([
  { frames: 120, responseBytes: 3 * CHUNK_BYTES, accepted: 2 },
  { frames: 127, responseBytes: 0, accepted: 1 },
])(
  'shares the output limit with stalled ordinary responses ($frames reserved frames)',
  async ({ frames, responseBytes, accepted }) => {
    const stalled = new Writable({
      write() {
        // Keep the first frame pending while the other responses queue.
      },
    });
    const writer = new BoundedWriter(stalled);
    const release = writer.reserve(frames, frames * CHUNK_BYTES);
    expect(release).toBeTypeOf('function');
    const result = { text: 'x'.repeat(responseBytes) };
    const writes = Array.from({ length: accepted }, (_, id) =>
      writer.write({ jsonrpc: '2.0', id, result }),
    );
    const ordinary = Promise.allSettled(writes);
    expect(stalled.destroyed).toBe(false);
    await expect(
      writer.write({ jsonrpc: '2.0', id: accepted, result }),
    ).rejects.toThrow('OUTPUT_LIMIT');
    await ordinary;
    release?.();
    expect(writer.reserve(MAX_CHUNKS, MAX_CHUNKS * CHUNK_BYTES)).toBeTypeOf(
      'function',
    );
    writer.dispose();
  },
);

it.each(['cancelled', 'failed', 'completed'] as const)(
  'releases the transfer reservation after a %s transfer',
  async (outcome) => {
    const output = new PassThrough();
    const writer = new BoundedWriter(output);
    const cancellation = new AbortController();
    const sendNotification = vi.fn(async () => {
      if (outcome === 'failed') throw Error('OUTPUT_CLOSED');
      if (outcome === 'cancelled') cancellation.abort();
    });
    const send = sendTransfers({ sendNotification }, writer);
    const request = {
      method: 'workspace.snapshot',
      params: { sessionId: 's' },
    } as const;
    const result = {
      ...snapshot('s'),
      data: { text: 'x'.repeat(4 * CHUNK_BYTES) },
    };
    const onSettled = vi.fn<(release: () => void) => void>();
    const release = writer.reserve(
      MAX_CHUNKS - 4,
      (MAX_CHUNKS - 4) * CHUNK_BYTES,
    );
    try {
      await expect(
        send('transfer', request, result, cancellation.signal, onSettled),
      ).rejects.toThrow('SERVER_BUSY');
      expect(sendNotification).not.toHaveBeenCalled();
      release?.();
      const transfer = send(
        'transfer',
        request,
        result,
        cancellation.signal,
        onSettled,
      );
      if (outcome === 'completed') {
        await expect(transfer).resolves.toMatchObject({
          transfer: { count: 5 },
        });
        expect(writer.reserve(MAX_CHUNKS - 4, 0)).toBeUndefined();
        expect(onSettled).toHaveBeenCalledOnce();
        onSettled.mock.calls[0]?.[0]();
      } else {
        await expect(transfer).rejects.toThrow(
          outcome === 'cancelled' ? 'REQUEST_CANCELLED' : 'OUTPUT_CLOSED',
        );
        expect(onSettled).not.toHaveBeenCalled();
      }
      expect(writer.reserve(MAX_CHUNKS, MAX_CHUNKS * CHUNK_BYTES)).toBeTypeOf(
        'function',
      );
    } finally {
      writer.dispose();
      output.destroy();
    }
  },
);

it('times out a silent handshake', async () => {
  const { output, finished } = pipe(30);
  const records = observe(output);
  await expect(finished).resolves.toBe(1);
  await vi.waitFor(() =>
    expect(records).toMatchObject([
      { id: null, error: { message: 'HANDSHAKE_TIMEOUT' } },
    ]),
  );
  output.end();
});

it('keeps the connection available when shutdown cannot save', async () => {
  shutdown.mockRejectedValueOnce(Error('SOURCE_CHANGED'));
  handle.mockResolvedValueOnce(snapshot('A'));
  const { input, output, finished } = pipe();
  const rpc = createRuntimeRpcClient(output, input);
  await rpc.call('initialize', { version: VERSION });
  await expect(rpc.call('shutdown')).rejects.toMatchObject({
    code: 'SOURCE_CHANGED',
  });
  expect(await rpc.call('workspace.snapshot', { sessionId: 'A' })).toEqual(
    snapshot('A'),
  );
  await expect(rpc.call('shutdown')).resolves.toEqual({});
  await expect(finished).resolves.toBe(0);
  output.end();
});

it('cancels a timed-out write once and leaves its result unknown', async () => {
  const requests = new PassThrough();
  const replies = new PassThrough();
  const rpc = createRuntimeRpcClient(replies, requests, { requestMs: 30 });
  const bytes: Buffer[] = [];
  requests.on('data', (part: Buffer) => bytes.push(part));
  await expect(
    rpc.call('model.undo', {
      sessionId: 'workspace',
      operationId: 'undo-once',
      expectedRevision: 4,
    }),
  ).rejects.toThrow('CLI_DISCONNECTED_RESULT_UNKNOWN');
  await expect(
    rpc.call('workspace.snapshot', { sessionId: 'workspace' }),
  ).rejects.toThrow('CLI_DISCONNECTED');
  const received = [];
  for await (const frame of readFrames(Readable.from(bytes)))
    if ('value' in frame) received.push(frame.value);
  expect(received).toMatchObject([
    {
      id: 0,
      method: 'model.undo',
      params: {
        sessionId: 'workspace',
        operationId: 'undo-once',
        expectedRevision: 4,
      },
    },
    { method: '$/cancelRequest', params: { id: 0 } },
  ]);
});

it.each([
  ['out-of-order', 'INVALID_CHUNK'],
  ['foreign-transfer', 'INVALID_CHUNK'],
  ['foreign-session', 'INVALID_CHUNK'],
  ['stale-revision', 'INVALID_CHUNK'],
  ['too-many', 'INVALID_CHUNK'],
  ['digest', 'CHUNK_CORRUPT'],
  ['truncated', 'CHUNK_MISMATCH'],
] as const)(
  'rejects a %s transfer and drops the connection',
  async (fault, reason) => {
    const requests = new PassThrough();
    const replies = new PassThrough();
    const disconnected = vi.fn();
    const rpc = createRuntimeRpcClient(replies, requests, {
      onDisconnect: disconnected,
    });
    const writer = new BoundedWriter(replies);
    const incoming = readFrames(requests);
    try {
      const pending = expect(
        rpc.call('story.read', {
          sessionId: 's',
          revision: 7,
          flowId: 'story',
        }),
      ).rejects.toThrow('CLI_DISCONNECTED_RESULT_UNKNOWN');
      const frame = (await incoming.next()).value as {
        value: { id: number; params: { transferId: string } };
      };
      const { id, params } = frame.value;
      const metadata = {
        transferId: params.transferId,
        sessionId: 's',
        revision: 7,
        count: 2,
        sha256: '0'.repeat(64),
      };
      const bytes = Buffer.alloc(CHUNK_BYTES).toString('base64');
      const first = {
        ...metadata,
        index: 0,
        content: bytes,
        ...(fault === 'out-of-order' && { index: 1 }),
        ...(fault === 'foreign-transfer' && { transferId: randomUUID() }),
        ...(fault === 'foreign-session' && { sessionId: 'other' }),
        ...(fault === 'stale-revision' && { revision: 6 }),
        ...(fault === 'too-many' && { count: MAX_CHUNKS + 1 }),
      };
      await writer.write({ jsonrpc: '2.0', method: 'chunk', params: first });
      if (fault === 'digest')
        await writer.write({
          jsonrpc: '2.0',
          method: 'chunk',
          params: { ...metadata, index: 1, content: 'e30=' },
        });
      if (fault === 'digest' || fault === 'truncated')
        await writer.write({
          jsonrpc: '2.0',
          id,
          result: { transfer: metadata },
        });
      await pending;
      expect(disconnected).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ message: reason }),
      );
    } finally {
      rpc.disconnect();
      await incoming.return(undefined);
      writer.dispose();
    }
  },
);

it('drops partial chunks on cancellation and keeps the next call usable', async () => {
  const requests = new PassThrough();
  const replies = new PassThrough();
  const received = Promise.withResolvers<unknown>();
  const rpc = createRuntimeRpcClient(replies, requests, {
    onEvent: received.resolve,
  });
  const writer = new BoundedWriter(replies);
  const incoming = readFrames(requests);
  const abort = new AbortController();
  try {
    const cancelled = expect(
      rpc.call('workspace.snapshot', { sessionId: 's' }, abort.signal),
    ).rejects.toMatchObject({ code: 'REQUEST_CANCELLED' });
    const sent = (await incoming.next()).value as {
      value: { id: number; params: { transferId: string } };
    };
    const { id, params } = sent.value;
    const metadata = {
      ...params,
      sessionId: 's',
      revision: 0,
      count: 2,
      sha256: '0'.repeat(64),
    };
    await writer.write({
      jsonrpc: '2.0',
      method: 'chunk',
      params: {
        ...metadata,
        index: 0,
        content: Buffer.alloc(CHUNK_BYTES).toString('base64'),
      },
    });
    await writer.write({
      jsonrpc: '2.0',
      method: 'event',
      params: {
        sessionId: 's',
        revision: 0,
        seq: 1,
        type: 'applied',
        data: {},
      },
    });
    await received.promise;
    abort.abort();
    expect((await incoming.next()).value).toMatchObject({
      value: { method: '$/cancelRequest', params: { id } },
    });
    await writer.write({
      jsonrpc: '2.0',
      method: 'chunk',
      params: { ...metadata, index: 1, content: 'e30=' },
    });
    await writer.write({
      jsonrpc: '2.0',
      id,
      error: {
        code: -32800,
        message: 'REQUEST_CANCELLED',
        data: {
          code: 'REQUEST_CANCELLED',
          retryable: false,
          correlationId: 'fixture',
        },
      },
    });
    await cancelled;
    const next = rpc.call('workspace.snapshot', { sessionId: 's' });
    const nextFrame = (await incoming.next()).value as {
      value: { id: number; params: { transferId: string } };
    };
    expect(nextFrame.value.params.transferId).not.toBe(params.transferId);
    await writer.write({
      jsonrpc: '2.0',
      id: nextFrame.value.id,
      result: snapshot('s'),
    });
    await expect(next).resolves.toEqual(snapshot('s'));
  } finally {
    rpc.disconnect();
    await incoming.return(undefined);
    writer.dispose();
  }
});

it('round trips overlapping large snapshots with independent transfer IDs', async () => {
  const text = '采购'.repeat(800_000);
  handle.mockImplementation(async ({ params }) => {
    if (!('sessionId' in params)) throw Error('UNEXPECTED');
    return { ...snapshot(params.sessionId), data: { text } };
  });
  const { input, output, finished } = pipe();
  const rpc = createRuntimeRpcClient(output, input);
  await rpc.call('initialize', { version: VERSION });
  const sessions = ['one', 'two'];
  const results = await Promise.all(
    sessions.map((sessionId) => rpc.call('workspace.snapshot', { sessionId })),
  );
  expect(results).toEqual(
    sessions.map((sessionId) => ({ ...snapshot(sessionId), data: { text } })),
  );
  await rpc.call('shutdown');
  await expect(finished).resolves.toBe(0);
  output.end();
});
