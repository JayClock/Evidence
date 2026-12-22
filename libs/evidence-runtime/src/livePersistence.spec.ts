import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyDomainModel } from '@evidence/schema';
import {
  createLivePersistence,
  type WriteProjectResult,
} from './livePersistence.js';

const saved = (sourceDigest: string) => ({
  success: true as const,
  sourceDigest,
  written: [],
  unchanged: [],
  removed: [],
});

function setup() {
  vi.useFakeTimers();
  const write = vi.fn<Parameters<typeof createLivePersistence>[0]['write']>(
    async (doc) => saved(doc.manifest.name),
  );
  const options = {
    id: 'editor',
    rootPath: '/workspace',
    sourceDigest: 'base',
    write,
    publish: vi.fn(),
    committed: vi.fn(),
  };
  const lane = createLivePersistence(options);
  const enqueue = (revision: number) =>
    lane.enqueue({
      persistenceId: 'editor',
      revision,
      document: createEmptyDomainModel({ name: `revision-${revision}` }),
    });
  return { ...options, lane, enqueue };
}

afterEach(() => vi.useRealTimers());

describe('live persistence', () => {
  it('projects the verified disk snapshot with its matching source digest', async () => {
    const { lane, write, committed, enqueue } = setup();
    const savedDocument = createEmptyDomainModel({ name: 'parsed' });
    write.mockResolvedValueOnce({ ...saved('disk'), savedDocument });
    enqueue(1);
    await lane.flush();
    expect(committed).toHaveBeenCalledWith(
      expect.objectContaining({
        document: savedDocument,
        sourceDigest: 'disk',
        revision: 1,
      }),
    );
  });
  it('debounces in the runtime, serializes active writes and retains the latest waiting revision', async () => {
    const { lane, write, enqueue, committed } = setup();
    let finish!: (result: ReturnType<typeof saved>) => void;
    write.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    enqueue(1);
    await vi.advanceTimersByTimeAsync(399);
    enqueue(2);
    await vi.advanceTimersByTimeAsync(399);
    expect(write).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(write).toHaveBeenCalledOnce();
    enqueue(3);
    enqueue(4);
    await vi.advanceTimersByTimeAsync(400);
    expect(write).toHaveBeenCalledOnce();
    finish(saved('first'));
    expect(await lane.flush()).toEqual({ success: true });
    expect(
      write.mock.calls.map(([doc, digest]) => [doc.manifest.name, digest]),
    ).toEqual([
      ['revision-2', 'base'],
      ['revision-4', 'first'],
    ]);
    expect(committed.mock.calls.map(([value]) => value.revision)).toEqual([
      2, 4,
    ]);
  });

  it('never flushes across an external conflict and keeps later edits queued', async () => {
    const { lane, write, enqueue, publish, committed } = setup();
    write.mockResolvedValueOnce({
      success: false,
      conflict: true,
      error: 'changed',
    });
    enqueue(1);
    await vi.advanceTimersByTimeAsync(400);
    enqueue(2);
    expect(await lane.flush()).toEqual({ success: false, error: 'changed' });
    expect(lane.hasPending()).toBe(true);
    expect(write).toHaveBeenCalledOnce();
    expect(committed).not.toHaveBeenCalled();
    expect(publish).toHaveBeenLastCalledWith({
      persistenceId: 'editor',
      kind: 'conflict',
      revision: 2,
      error: 'changed',
    });
  });

  it('retains the latest snapshot after a slow failure until an explicit retry', async () => {
    const { lane, enqueue, write, committed } = setup();
    const first = Promise.withResolvers<WriteProjectResult>();
    write.mockImplementationOnce(() => first.promise);
    enqueue(1);
    const flushing = lane.flush();
    enqueue(2);
    first.reject(new Error('disk full'));
    expect(await flushing).toEqual({
      success: false,
      error: 'Error: disk full',
    });
    enqueue(3);
    await vi.advanceTimersByTimeAsync(400);
    expect(await lane.flush()).toMatchObject({ success: false });
    expect(write).toHaveBeenCalledOnce();
    expect(committed).not.toHaveBeenCalled();
    expect(await lane.flush(true)).toEqual({ success: true });
    expect(
      write.mock.calls.map(([doc, digest]) => [doc.manifest.name, digest]),
    ).toEqual([
      ['revision-1', 'base'],
      ['revision-3', 'base'],
    ]);
    expect(committed).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ revision: 3 }),
    );
  });

  it('holds a reserved write when a conflict arrives before writing starts', async () => {
    const { lane, enqueue, write } = setup();
    enqueue(1);
    const flushing = lane.flush();
    lane.markExternalChange();
    expect(await flushing).toMatchObject({ success: false });
    expect(lane.hasPending()).toBe(true);
    expect(write).not.toHaveBeenCalled();
  });

  it('reports an external conflict even if the active write completed', async () => {
    const { lane, enqueue, write, committed } = setup();
    const first = Promise.withResolvers<WriteProjectResult>();
    write.mockImplementationOnce(() => first.promise);
    enqueue(1);
    const flushing = lane.flush();
    await Promise.resolve();
    lane.markExternalChange();
    first.resolve(saved('first'));
    expect(await flushing).toMatchObject({ success: false });
    expect(lane.status()).toMatchObject({ kind: 'conflict', revision: 1 });
    expect(committed).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ revision: 1, sourceDigest: 'first' }),
    );
    enqueue(2);
    expect(await lane.flush(true)).toMatchObject({ success: false });
    expect(write).toHaveBeenCalledOnce();
  });

  it.each(['pause', 'dispose'] as const)(
    'settles an active flush when %s leaves a newer revision waiting',
    async (stop) => {
      const { lane, enqueue, write } = setup();
      const first = Promise.withResolvers<WriteProjectResult>();
      write.mockImplementationOnce(() => first.promise);
      enqueue(1);
      const flushing = lane.flush();
      await Promise.resolve();
      enqueue(2);
      const stopping = lane[stop]();
      first.resolve(saved('first'));
      await stopping;
      expect(await flushing).toMatchObject({ success: false });
      expect(write).toHaveBeenCalledOnce();
      if (stop === 'pause') {
        lane.resume();
        expect(await lane.flush()).toEqual({ success: true });
        expect(write).toHaveBeenCalledTimes(2);
      }
    },
  );
});
