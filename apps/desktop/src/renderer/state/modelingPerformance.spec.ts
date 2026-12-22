import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { observeDraft } from './modelingPerformance';

const input = {
  turnId: 'secret-id',
  persistenceId: 'secret-workspace',
  rootPath: '/secret',
  text: 'secret material',
};
const storageKey = 'evidence.modelingPerformance.v1';
const read = () => JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
const usage = {
  llmTurns: 2,
  inputTokens: 80,
  outputTokens: 40,
  cacheReadTokens: 200,
  cacheWriteTokens: 0,
  costUsd: 0.003,
};
const entities = [{ id: 'secret-node' }];
beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  sessionStorage.removeItem(storageKey);
  document.querySelector('[data-region="canvas-viewport"]')?.remove();
});

it('waits for a rendered model entity in the foreground viewport and counts only matching progress', () => {
  const draft = observeDraft(input, performance.now())!;
  const canvas = document.createElement('div');
  canvas.dataset.region = 'canvas-viewport';
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, 500, 300);
  const node = document.createElement('div');
  node.dataset.nodeId = 'placeholder';
  node.checkVisibility = () => true;
  node.getBoundingClientRect = () => new DOMRect(0, 0, 10, 20);
  canvas.append(node);
  document.body.append(canvas);
  const visibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('visible');
  draft.progress('other', entities);
  vi.advanceTimersByTime(200);
  draft.progress(input.turnId, entities);
  vi.advanceTimersByTime(100);
  node.dataset.nodeId = entities[0].id;
  node.getBoundingClientRect = () => new DOMRect(501, 0, 10, 20);
  vi.advanceTimersByTime(100);
  visibility.mockReturnValue('hidden');
  node.getBoundingClientRect = () => new DOMRect(0, 0, 10, 20);
  vi.advanceTimersByTime(100);
  visibility.mockReturnValue('visible');
  draft.progress(input.turnId, entities);
  draft.settle({ success: true, events: [{ type: 'turn-usage', usage }] });
  expect(read()).toBeNull();
  vi.advanceTimersByTime(100);
  draft.close();
  expect(read().samples).toEqual([
    {
      completed: true,
      inputChars: input.text.length,
      durationMs: 500,
      firstVisibleMs: 600,
      progressUpdates: 2,
      maxProgressGapMs: 300,
      ...usage,
    },
  ]);
  expect(sessionStorage.getItem(storageKey)).not.toContain('secret');
  vi.advanceTimersByTime(1); // jsdom dispatches storage events on a timer.
  expect(vi.getTimerCount()).toBe(0);
});

it('allows layout after settlement, preserves missing values and bounds the session sample', () => {
  const draft = observeDraft(input, performance.now())!;
  draft.progress(input.turnId, entities);
  draft.settle({ success: false, error: 'secret' });
  vi.advanceTimersByTime(2000);
  expect(read().samples[0]).toMatchObject({
    firstVisibleMs: null,
    completed: false,
    durationMs: 0,
    costUsd: null,
    llmTurns: null,
  });
  for (let i = 0; i < 101; i++) {
    const next = observeDraft(input, performance.now())!;
    vi.advanceTimersByTime(i);
    next.progress(input.turnId, entities);
    next.settle({
      success: true,
      events: i % 2 ? [{ type: 'turn-usage', usage }] : [],
    });
    next.close();
  }
  expect(read().samples).toHaveLength(100);
  expect(read().distribution).toMatchObject({
    durationMs: { count: 100, p50: 50, p95: 95 },
    firstVisibleMs: { count: 0, p50: null, p95: null },
    costUsd: { count: 50, p50: 0.003, p95: 0.003 },
  });
  vi.advanceTimersByTime(1);
  expect(vi.getTimerCount()).toBe(0);
});

it('skips non-drafts and tolerates disabled storage and disposal', () => {
  expect(
    observeDraft({ ...input, focus: { kind: 'canvas', readOnly: true } }, 0),
  ).toBeUndefined();
  observeDraft(input, 0)!.settle({ success: true });
  const abandoned = observeDraft(input, 0)!;
  abandoned.progress(input.turnId, entities);
  abandoned.close();
  abandoned.settle({ success: true });
  expect(read()).toBeNull();
  const denied = vi
    .spyOn(Object.getPrototypeOf(sessionStorage) as Storage, 'setItem')
    .mockImplementation(() => {
      throw new Error('disabled');
    });
  const draft = observeDraft(input, 0)!;
  draft.progress(input.turnId, entities);
  draft.settle({ success: true });
  draft.close();
  expect(denied).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});
