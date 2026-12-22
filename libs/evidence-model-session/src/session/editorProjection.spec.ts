import { describe, it, expect, vi } from 'vitest';
import { createEmptyDomainModel } from '@evidence/schema';
import {
  createEditorProjection,
  type EditorSnapshot,
} from './editorProjection.js';
const snapshot = (revision = 0, seq = revision): EditorSnapshot => ({
  revision,
  seq,
  persistedRevision: revision,
  sourceDigest: String(revision),
  document: createEmptyDomainModel({ name: 'v' + revision }),
  checkpoints: [],
  canUndo: revision > 0,
  canRedo: false,
});
describe('read-only projection', () => {
  it('serializes rapid edits at the acknowledged revision, keeping focus local', async () => {
    let server = snapshot();
    const submit = vi.fn(async (_intent: unknown, rev: number) => {
      expect(rev).toBe(server.revision);
      server = snapshot(rev + 1);
      return { revision: server.revision };
    });
    const read = vi.fn(async () => server);
    const projection = createEditorProjection(server, {
      snapshot: read,
      submit,
    });
    projection.view.clearSelection();
    projection.view.select(null);
    expect(read).not.toHaveBeenCalled();
    expect(projection.view).not.toHaveProperty('dispatch');
    expect(Object.isFrozen(projection.view.getDocument())).toBe(true);
    const start = performance.now();
    const queue = Array.from({ length: 30 }, () =>
      projection.submit({ method: 'model.undo' }),
    );
    expect(projection.view.getDocument().manifest.name).toBe('v0');
    await Promise.all(queue);
    expect(performance.now() - start).toBeLessThan(2000);
    expect(projection.view.getDocument().manifest.name).toBe('v30');
    expect(submit).toHaveBeenCalledTimes(30);
  });
  it('recovers event gaps once, drops stale or duplicate snapshots and never replays an unknown write', async () => {
    const submit = vi.fn(async () => {
      throw Error('UNKNOWN');
    });
    const read = vi.fn(async () => snapshot(4, 8));
    const projection = createEditorProjection(snapshot(), {
      snapshot: read,
      submit,
    });
    await projection.notify(8, 4);
    await projection.notify(7, 3);
    await projection.notify(8, 4);
    expect(read).toHaveBeenCalledTimes(1);
    read.mockResolvedValueOnce(snapshot(2, 3));
    await projection.refresh();
    expect(projection.state().revision).toBe(4);
    await expect(projection.submit({ method: 'model.undo' })).rejects.toThrow(
      'UNKNOWN',
    );
    expect(submit).toHaveBeenCalledTimes(1);
    projection.dispose();
    await projection.notify(10, 6);
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('releases a disconnected drain and retires the old queue before a receipt arrives', async () => {
    const oldReceipt = Promise.withResolvers<{ revision: number }>();
    const started = Promise.withResolvers<void>();
    const oldPort = {
      submit: vi.fn(() => {
        started.resolve();
        return oldReceipt.promise;
      }),
      snapshot: vi.fn(async () => snapshot(8, 20)),
    };
    const original = snapshot(3, 5);
    const projection = createEditorProjection(original, oldPort);
    const first = expect(
      projection.submit({ method: 'model.undo' }),
    ).rejects.toThrow('SESSION_CLOSED');
    const queued = expect(
      projection.submit({ method: 'model.redo' }),
    ).rejects.toThrow('SESSION_CLOSED');
    const notification = projection.notify(20, 8);
    const oldDrain = projection.drain();
    await started.promise;

    projection.disconnect();
    projection.setLocked(false);
    expect(projection.view.isDocumentLocked()).toBe(true);
    expect(projection.view.getDocument()).toBe(original.document);
    await expect(projection.submit({ method: 'model.undo' })).rejects.toThrow(
      'EDITOR_UNAVAILABLE',
    );
    await Promise.all([oldDrain, first, queued, notification]);
    await projection.refresh();
    await projection.notify(21, 9);
    expect(oldPort.submit).toHaveBeenCalledTimes(1);
    expect(oldPort.snapshot).not.toHaveBeenCalled();

    const newPort = {
      submit: vi.fn(async () => ({ revision: 1 })),
      snapshot: vi.fn(async () => snapshot(1, 2)),
    };
    projection.replaceBinding(snapshot(), newPort);
    projection.setLocked(false);
    await expect(projection.submit({ method: 'model.undo' })).resolves.toBe(
      true,
    );
    oldReceipt.resolve({ revision: 8 });
    await oldReceipt.promise;
    expect(newPort.submit).toHaveBeenCalledWith(
      { method: 'model.undo' },
      0,
      expect.any(String),
    );
    expect(newPort.snapshot).toHaveBeenCalledTimes(1);
    expect(oldPort.snapshot).not.toHaveBeenCalled();
    expect(projection.state()).toMatchObject({ revision: 1, seq: 2 });
  });
});
