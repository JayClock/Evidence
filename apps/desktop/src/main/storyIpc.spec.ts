import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createStatelessCompleter,
  DST_CHAINED_STORY_PROMPT,
  type EvidenceModelOptions,
  type StatelessCompletionRequest,
} from '@evidence-poc/evidence-agent';
import { resolveStoryTraces } from '@evidence-poc/evidence-model-core';
import {
  initializeWorkspace,
  readModelDirectory,
} from '@evidence-poc/evidence-model-io';

import { EVIDENCE_INGESTION_IPC_CHANNELS } from '@evidence-poc/desktop-contracts/ipc';
import {
  STORY_IPC_CHANNELS,
  type StorySnapshot,
  type StoryEnrichStepInput,
  type StoryEnrichStepResult,
} from '@evidence-poc/desktop-contracts/story';
import { registerIngestionIpc } from './ingestionIpc';
import { registerStoryIpc, type StoryIpcOptions } from './storyIpc';
import { createStoryNarrationCache } from './storyNarrationCache';

const electron = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => Promise<unknown>>(),
}));
vi.mock('electron', () => ({
  ipcMain: {
    handle: (
      channel: string,
      handler: (...args: unknown[]) => Promise<unknown>,
    ) => electron.handlers.set(channel, handler),
    removeHandler: (channel: string) => electron.handlers.delete(channel),
  },
}));

const fixture = await readModelDirectory(
  path.resolve(
    import.meta.dirname,
    '../../../../libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
  ),
);
expect(fixture.issues).toEqual([]);
const model = () => structuredClone(fixture.document);
const sender = () => ({
  isDestroyed: () => false,
  once: vi.fn(),
  send: vi.fn(),
});
const invoke = <T = unknown>(
  channel: string,
  input: unknown,
  window = sender(),
) => electron.handlers.get(channel)!({ sender: window }, input) as Promise<T>;
const draft = { headline: '核对付款', prose: '根据采购协议核对付款。' };
const reply = JSON.stringify(draft);
const request = (
  snapshot: StorySnapshot,
  index = 0,
  rootPath = '/models/p',
): StoryEnrichStepInput => {
  const { stepIndex, stepHash } = snapshot.selected!.projection.scenes[index]!;
  return {
    rootPath,
    snapshotId: snapshot.snapshotId,
    stepIndex,
    stepHash,
    requestId: crypto.randomUUID(),
    storyHistory: [],
  };
};
const enrich = (
  input: StoryEnrichStepInput,
  window: ReturnType<typeof sender>,
) =>
  invoke<StoryEnrichStepResult | null>(
    STORY_IPC_CHANNELS.ENRICH_STEP,
    input,
    window,
  );
const register = (options: StoryIpcOptions = {}) =>
  registerStoryIpc({ readModel: async () => model(), ...options });

afterEach(() => {
  electron.handlers.clear();
});

describe('story IPC', () => {
  it('returns flow inventory and factual cards without accessing AI or reading disk for a live snapshot', async () => {
    const getModelOptions = vi.fn(async () => {
      throw new Error('AI_NOT_CONFIGURED');
    });
    const readModel = vi.fn();
    register({ getModelOptions, readModel });
    const window = sender();
    const document = model();
    const primary = document.stories[0];
    document.stories.push({
      ...primary,
      id: 'denied',
      kind: 'negative',
      forkedFrom: { storyId: primary.id, stepId: 'requested' },
      steps: [{ ...primary.steps[2], basedOn: ['payment#requested'] }],
    });
    const input = {
      rootPath: '/models/p',
      document,
      preferredFlowId: 'denied',
    };
    const first = await invoke<StorySnapshot>(
      STORY_IPC_CHANNELS.LOAD,
      input,
      window,
    );
    expect(first.flows.map(({ flowId }) => flowId)).toEqual([primary.id]);
    expect(first.selected?.flow.flowId).toBe(primary.id);
    expect(
      first.selected?.projection.scenes.map(({ stepId, stepIndex }) => [
        stepId,
        stepIndex,
      ]),
    ).toEqual([
      ['signed', 1],
      ['requested', 2],
      ['confirmed', 3],
    ]);
    document.stories
      .flatMap((story) => story.steps)
      .find(
        (step) => step.workObjectRef === 'request.payment',
      )!.values.quantity = 12;
    const second = await invoke<StorySnapshot>(
      STORY_IPC_CHANNELS.LOAD,
      input,
      window,
    );
    expect(second.snapshotId).not.toBe(first.snapshotId);
    expect(second.selected?.flow.traceDigest).not.toBe(
      first.selected?.flow.traceDigest,
    );
    expect(
      second.selected?.projection.scenes.flatMap(({ documentCard }) => [
        ...documentCard.keyAttributes,
        ...documentCard.generalAttributes,
      ]),
    ).toContainEqual(
      expect.objectContaining({ name: 'quantity', value: '12' }),
    );
    expect(
      second.selected?.projection.scenes.some(
        (scene) => scene.expectation?.isControlGap,
      ),
    ).toBe(true);
    expect(readModel).not.toHaveBeenCalled();
    expect(getModelOptions).not.toHaveBeenCalled();
  });

  it('reads a saved workspace through the real adapters', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'story-ipc-'));
    const ipc = registerStoryIpc();
    try {
      const rootPath = root;
      await initializeWorkspace(rootPath, model());
      const result = await invoke<StorySnapshot>(STORY_IPC_CHANNELS.LOAD, {
        rootPath,
      });
      expect(result.flows).toHaveLength(resolveStoryTraces(model()).length);
      expect(result.selected?.projection.scenes).toHaveLength(
        result.selected!.flow.steps.length,
      );
    } finally {
      ipc.dispose();
      await rm(root, { recursive: true, force: true });
    }
  });

  it('enriches exactly the requested step with its verified history', async () => {
    const complete = vi.fn(
      async (_request: StatelessCompletionRequest) => reply,
    );
    const ipc = register({ completer: { complete, reset: vi.fn() } });
    const window = sender();
    const document = model();
    document.stories
      .flatMap((story) => story.steps)
      .find(
        (step) => step.workObjectRef === 'contract.agreement',
      )!.description = '新合同账期为五天。';
    const baseline = await invoke<StorySnapshot>(
      STORY_IPC_CHANNELS.LOAD,
      { rootPath: '/models/p', document },
      window,
    );
    expect(complete).not.toHaveBeenCalled();
    const input = request(baseline, 2);
    await expect(
      enrich(
        {
          ...input,
          storyHistory: [
            {
              stepIndex: input.stepIndex,
              headline: '错误',
              summary: '不是前情',
            },
          ],
        },
        window,
      ),
    ).rejects.toThrow('前情');
    await expect(
      enrich({ ...input, rootPath: '/other/project' }, window),
    ).rejects.toThrow('快照已过期');
    await expect(
      enrich({ ...input, stepHash: 'wrong' }, window),
    ).rejects.toThrow('步骤已变化');
    await expect(enrich(input, sender())).rejects.toThrow('快照已过期');
    await expect(enrich(request(baseline), window)).resolves.toBeNull();
    await expect(
      enrich(
        {
          ...input,
          storyHistory: [
            { stepIndex: 1, headline: '旧合同', summary: '原账期' },
            { stepIndex: 2, headline: '付款申请', summary: '前序草稿' },
          ],
        },
        window,
      ),
    ).resolves.toEqual({
      stepIndex: input.stepIndex,
      stepHash: input.stepHash,
      narrative: {
        headline: baseline.selected?.projection.scenes[2]?.narrative.headline,
        prose: draft.prose,
      },
      cached: false,
    });
    expect(complete).toHaveBeenCalledOnce();
    expect(JSON.parse(complete.mock.calls[0]![0].userPrompt)).toMatchObject({
      storyHistory: [
        { stepIndex: 1, summary: '新合同账期为五天。' },
        { stepIndex: 2, summary: '前序草稿' },
      ],
      currentActivity: { stepIndex: input.stepIndex },
    });
    expect(window.send).not.toHaveBeenCalled();
    ipc.dispose();
    expect(electron.handlers.size).toBe(0);
  });

  it('reads causally keyed cached drafts after restarting without a provider', async () => {
    const rootPath = await mkdtemp(path.join(os.tmpdir(), 'story-ipc-drafts-'));
    const document = model();
    const contract = document.stories
      .flatMap((story) => story.steps)
      .find((step) => step.workObjectRef === 'contract.agreement')!;
    contract.description = '旧的账期。';
    await initializeWorkspace(rootPath, document);
    const cache = createStoryNarrationCache()(rootPath);
    const signal = new AbortController().signal;
    const waitForEntries = (size: number) =>
      vi.waitFor(async () =>
        expect((await cache.read(signal)).size).toBe(size),
      );
    const complete = vi.fn(async () => reply);
    const completer = { complete, reset: vi.fn() };
    const load = (window: ReturnType<typeof sender>) =>
      invoke<StorySnapshot>(
        STORY_IPC_CHANNELS.LOAD,
        { rootPath, document },
        window,
      );
    let ipc = register({ completer });
    try {
      const before = sender();
      const initial = await load(before);
      const first = request(initial, 1, rootPath);
      await expect(enrich(first, before)).resolves.toMatchObject({
        cached: false,
      });
      await waitForEntries(1);
      ipc.dispose();
      complete.mockClear();
      ipc = register({ completer });
      const after = sender();
      const restored = await load(after);
      await expect(
        enrich({ ...request(restored, 1, rootPath), cacheOnly: true }, after),
      ).resolves.toMatchObject({ cached: true });
      contract.description = '新的账期。';
      const changed = request(await load(after), 1, rootPath);
      expect(changed.stepHash).toBe(first.stepHash);
      await expect(
        enrich({ ...changed, cacheOnly: true }, after),
      ).resolves.toBeNull();
      expect(complete).not.toHaveBeenCalled();
      await expect(enrich(changed, after)).resolves.toMatchObject({
        cached: false,
      });
      expect(complete).toHaveBeenCalledOnce();
      // The original cache file already exists. Wait for the new history key
      // to be persisted before removing the workspace.
      await waitForEntries(2);
    } finally {
      ipc.dispose();
      await rm(rootPath, { recursive: true, force: true });
    }
  });

  it('rejects late load responses and outdated snapshots', async () => {
    let readOld!: (value: ReturnType<typeof model>) => void;
    const ipc = register({
      readModel: () =>
        new Promise((resolve) => {
          readOld = resolve;
        }),
    });
    const window = sender();
    const rootPath = '/models/p';
    const obsolete = invoke(STORY_IPC_CHANNELS.LOAD, { rootPath }, window);
    const expected = expect(obsolete).rejects.toThrow('快照已过期');
    const active = await invoke<StorySnapshot>(
      STORY_IPC_CHANNELS.LOAD,
      { rootPath, document: model() },
      window,
    );
    readOld(model());
    await expected;
    await expect(
      enrich({ ...request(active), snapshotId: 'stale' }, window),
    ).rejects.toThrow('快照已过期');
    ipc.dispose();
  });

  it('cancels only the active request and drops late results after reset, load, or destruction', async () => {
    const started: { signal: AbortSignal; finish: (value: string) => void }[] =
      [];
    const complete = ({ signal }: StatelessCompletionRequest) => {
      if (!signal) throw new Error('Expected abort propagation');
      return new Promise<string>((finish) => started.push({ signal, finish }));
    };
    const reset = vi.fn();
    const ipc = register({ completer: { complete, reset } });
    const window = sender();
    const rootPath = '/models/p';
    const load = () =>
      invoke<StorySnapshot>(STORY_IPC_CHANNELS.LOAD, { rootPath }, window);
    const snapshot = await load();
    const first = request(snapshot);
    const a = enrich(first, window);
    await vi.waitFor(() => expect(started).toHaveLength(1));
    const second = request(snapshot, 1);
    const b = enrich(second, window);
    await expect(a).resolves.toBeNull();
    expect(started[0]?.signal.aborted).toBe(true);
    await vi.waitFor(() => expect(started).toHaveLength(2));
    await invoke(STORY_IPC_CHANNELS.CANCEL_STEP, first, window);
    expect(started[1]?.signal.aborted).toBe(false);
    await invoke(STORY_IPC_CHANNELS.CANCEL_STEP, second, window);
    await expect(b).resolves.toBeNull();
    const c = enrich(request(snapshot), window);
    await vi.waitFor(() => expect(started).toHaveLength(3));
    ipc.resetModels();
    expect(reset).toHaveBeenCalledOnce();
    await expect(c).resolves.toBeNull();
    expect(window.send).toHaveBeenCalledWith(STORY_IPC_CHANNELS.INVALIDATED, {
      rootPath,
      kind: 'narration',
    });
    const d = enrich(request(snapshot), window);
    await vi.waitFor(() => expect(started).toHaveLength(4));
    const next = await load();
    await expect(d).resolves.toBeNull();
    const e = enrich(request(next), window);
    await vi.waitFor(() => expect(started).toHaveLength(5));
    window.once.mock.calls[0]![1]();
    await expect(e).resolves.toBeNull();
    expect(started.every(({ signal }) => signal.aborted)).toBe(true);
    started.forEach(({ finish }) => finish(reply));
    ipc.dispose();
  });

  it('refreshes the model used by both narration and ingestion after reset', async () => {
    type Model = NonNullable<EvidenceModelOptions['model']>;
    const initial = { provider: 'test', id: 'initial' } as Model;
    const updated = { ...initial, id: 'updated' };
    const completeSimple = vi.fn(
      async (model: Model, { systemPrompt }: { systemPrompt?: string }) => ({
        stopReason: 'stop',
        content: [
          {
            type: 'text',
            text:
              systemPrompt === DST_CHAINED_STORY_PROMPT
                ? reply
                : JSON.stringify({ modelName: model.id }),
          },
        ],
      }),
    );
    const modelRuntime = {
      completeSimple,
    } as unknown as EvidenceModelOptions['modelRuntime'];
    const getModelOptions = vi
      .fn<() => Promise<EvidenceModelOptions>>()
      .mockResolvedValueOnce({
        modelRuntime,
        model: initial,
        thinkingLevel: 'low',
      })
      .mockResolvedValueOnce({
        modelRuntime,
        model: updated,
        thinkingLevel: 'high',
      });
    const completer = createStatelessCompleter({ getModelOptions });
    const ipc = register({ completer });
    registerIngestionIpc({
      completer,
      projectStore: { createFromDocument: vi.fn() },
    });
    const window = sender();
    const rootPath = path.join(os.tmpdir(), `story-ipc-${crypto.randomUUID()}`);
    const snapshot = await invoke<StorySnapshot>(
      STORY_IPC_CHANNELS.LOAD,
      { rootPath },
      window,
    );
    const ingest = () =>
      invoke(EVIDENCE_INGESTION_IPC_CHANNELS.draft, {
        kind: 'text',
        content: '合同条款',
      });
    const narrate = () => enrich(request(snapshot, 0, rootPath), window);

    await expect(ingest()).resolves.toMatchObject({
      reader: 'text-model',
      draft: { modelName: initial.id },
    });
    await expect(narrate()).resolves.toMatchObject({ cached: false });
    expect(getModelOptions).toHaveBeenCalledOnce();

    ipc.resetModels();

    await expect(ingest()).resolves.toMatchObject({
      reader: 'text-model',
      draft: { modelName: updated.id },
    });
    await expect(narrate()).resolves.toMatchObject({ cached: false });
    expect(getModelOptions).toHaveBeenCalledTimes(2);
    expect(completeSimple).toHaveBeenNthCalledWith(
      3,
      updated,
      expect.anything(),
      expect.objectContaining({ reasoning: 'high' }),
    );
    expect(completeSimple).toHaveBeenNthCalledWith(
      4,
      updated,
      expect.anything(),
      expect.objectContaining({ maxTokens: 384 }),
    );
    ipc.dispose();
  });

  it('rejects invalid story requests and foreign workspaces without invoking narration', async () => {
    const complete = vi.fn();
    const readModel = vi.fn(async () => model());
    const binding = register({
      completer: { complete, reset: vi.fn() },
      readModel,
      ownsProject: (_, root) => root === '/p',
    });
    await expect(
      invoke(STORY_IPC_CHANNELS.LOAD, { rootPath: 'relative' }),
    ).rejects.toThrow('路径');
    await expect(
      invoke(STORY_IPC_CHANNELS.LOAD, { rootPath: '/other' }),
    ).rejects.toThrow('未打开此项目');
    await expect(
      invoke(STORY_IPC_CHANNELS.ENRICH_STEP, { stepIndex: 0 }),
    ).rejects.toThrow('无效的业务故事步骤请求');
    expect(readModel).not.toHaveBeenCalled();
    expect(complete).not.toHaveBeenCalled();
    expect([...electron.handlers.keys()]).toEqual([
      STORY_IPC_CHANNELS.LOAD,
      STORY_IPC_CHANNELS.ENRICH_STEP,
      STORY_IPC_CHANNELS.CANCEL_STEP,
    ]);
    binding.dispose();
    expect(electron.handlers.size).toBe(0);
  });
});
