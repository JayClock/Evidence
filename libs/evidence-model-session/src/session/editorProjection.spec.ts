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
});
