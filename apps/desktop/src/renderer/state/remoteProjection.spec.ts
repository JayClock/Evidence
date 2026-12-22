import { createEmptyDomainModel } from '@evidence/schema';
import type { EditorSnapshot } from '@evidence/model-session/view';
import { describe, expect, it, vi } from 'vitest';
import { remoteProjection } from './remoteProjection';

const snapshot = (
  name: string,
  sessionId?: string,
  revision = 0,
): EditorSnapshot => ({
  ...(sessionId !== undefined && { sessionId }),
  document: createEmptyDomainModel({ name }),
  revision,
  persistedRevision: revision,
  seq: revision,
  sourceDigest: name,
  checkpoints: [],
  canUndo: false,
  canRedo: false,
});

describe('remote projection bindings', () => {
  it('keeps the frozen draft and handle when a replacement snapshot is invalid', async () => {
    const original = snapshot('Draft', 'old', 4);
    const request = vi.fn();
    const projection = remoteProjection('old', original, { request });
    const next = snapshot('Disk');
    const invalid: Partial<EditorSnapshot>[] = [
      { revision: NaN },
      { seq: -1 },
      { persistedRevision: -1 },
      { persistedRevision: 1 },
      { sourceDigest: '  ' },
      { sessionId: 'old' },
      { document: {} as EditorSnapshot['document'] },
    ];

    expect(() =>
      remoteProjection('new', { ...next, revision: -1 }, { request }),
    ).toThrow('INVALID_SNAPSHOT');
    expect(() => projection.rebind('new', next)).toThrow('EDITOR_UNAVAILABLE');
    expect(projection.handle).toBe('old');

    projection.disconnect();
    expect(() => projection.rebind('old', original)).toThrow(
      'INVALID_SNAPSHOT',
    );
    for (const fields of invalid) {
      expect(() => projection.rebind('new', { ...next, ...fields })).toThrow(
        'INVALID_SNAPSHOT',
      );
    }
    expect(projection.client.isDocumentLocked()).toBe(true);
    expect(projection.client.getDocument()).toBe(original.document);
    expect(projection.baselineDocument).toBe(original.document);
    expect(projection.handle).toBe('old');
    await expect(projection.client.deleteImpact('story', {})).rejects.toThrow(
      'SESSION_CLOSED',
    );
    expect(request).not.toHaveBeenCalled();

    projection.rebind('new', next);
    expect(projection.client.isDocumentLocked()).toBe(true);
    projection.setLocked(false);
    expect(projection.handle).toBe('new');
    expect(projection.client.getDocument()).toBe(next.document);
    expect(projection.baselineDocument).toBe(next.document);
    const saved = snapshot('Edited', 'new', 1);
    request.mockImplementationOnce(async (handle, method, params) => ({
      sessionId: handle,
      operationId: params.operationId,
      revision: method === 'model.undo' ? 1 : 0,
    }));
    request.mockResolvedValueOnce({
      sessionId: 'new',
      revision: 1,
      data: saved,
    });
    await expect(projection.client.undo()).resolves.toBe(true);
    expect(
      request.mock.calls.map(([handle, method]) => [handle, method]),
    ).toEqual([
      ['new', 'model.undo'],
      ['new', 'workspace.snapshot'],
    ]);
    expect(projection.client.getDocument()).toBe(saved.document);
    expect(projection.baselineDocument).toBe(next.document);
  });

  it('drops late snapshot and query results even when a later binding reuses the handle', async () => {
    const lateSnapshot = Promise.withResolvers<unknown>();
    const lateImpact = Promise.withResolvers<unknown>();
    const request = vi
      .fn()
      .mockReturnValueOnce(lateSnapshot.promise)
      .mockReturnValueOnce(lateImpact.promise);
    const original = snapshot('Opening', 'a');
    const projection = remoteProjection('a', original, { request });
    const events = vi.fn();
    projection.client.subscribe(events);

    const refresh = projection.refresh();
    const impact = expect(
      projection.client.deleteImpact('story', {}),
    ).rejects.toThrow('SESSION_CLOSED');
    projection.setLocked(true);
    projection.rebind('b', snapshot('Other', 'b'));
    const reopened = snapshot('Reopened', 'a');
    projection.rebind('a', reopened);
    projection.setLocked(false);
    await Promise.all([refresh, impact]);
    events.mockClear();

    const late = snapshot('Stale', 'a', 9);
    lateSnapshot.resolve({ sessionId: 'a', revision: 9, data: late });
    lateImpact.resolve({ sessionId: 'a', revision: 0, data: {} });
    const current = snapshot('Current', 'a', 1);
    request.mockResolvedValueOnce({
      sessionId: 'a',
      revision: 1,
      data: current,
    });
    await projection.notify(1, 1);
    expect(projection.client.getDocument()).toBe(current.document);
    expect(projection.state()).toMatchObject({ seq: 1, revision: 1 });
    expect(events.mock.calls.map(([event]) => event.type)).toEqual([
      'document-changed',
      'history-changed',
    ]);
  });
});
