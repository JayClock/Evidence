import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveStoryTraces } from '@evidence-poc/evidence-model-core';
import {
  initializeWorkspace,
  readModelDirectory,
} from '@evidence-poc/evidence-model-io';

import {
  STORY_IPC_CHANNELS,
  type StorySnapshot,
} from '@evidence-poc/desktop-contracts/story';
import { registerStoryIpc, type StoryIpcOptions } from './storyIpc';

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
});
const invoke = <T = unknown>(
  channel: string,
  input: unknown,
  window = sender(),
) => electron.handlers.get(channel)!({ sender: window }, input) as Promise<T>;
const register = (options: StoryIpcOptions = {}) =>
  registerStoryIpc({ readModel: async () => model(), ...options });

afterEach(() => {
  electron.handlers.clear();
});

describe('story IPC', () => {
  it('returns flow inventory and factual cards without reading disk for a live snapshot', async () => {
    const readModel = vi.fn();
    register({ readModel });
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
        (step) => step.workObjectRef === 'aff208af-3f58-5cc1-8fa6-56c6ab47c338',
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
      second.selected?.projection.scenes.flatMap(
        ({ documentCard }) => documentCard.submittedFields,
      ),
    ).toContainEqual(
      expect.objectContaining({
        name: 'quantity',
        value: '12',
        origin: 'submitted',
      }),
    );
    expect(
      second.selected?.projection.scenes.flatMap(
        ({ documentCard }) => documentCard.systemFields,
      ),
    ).toContainEqual(
      expect.objectContaining({
        name: 'total_amount',
        origin: 'derived',
        explanation: '按「Total amount」自动核算',
      }),
    );
    expect(
      second.selected?.projection.scenes.find(
        (scene) => scene.stepId === 'requested',
      )?.expectation,
    ).toMatchObject({
      expectedWorkObject: '货款支付确认',
      isControlGap: false,
    });
    expect(readModel).not.toHaveBeenCalled();
  });

  it('reads a saved workspace through the real adapters', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'story-ipc-'));
    const ipc = registerStoryIpc();
    try {
      const rootPath = root;
      const document = model();
      const narration = '买卖双方签订采购协议，并以此作为后续付款依据。';
      document.stories[0]!.steps[0]!.narration = narration;
      await initializeWorkspace(rootPath, document);
      const result = await invoke<StorySnapshot>(STORY_IPC_CHANNELS.LOAD, {
        rootPath,
      });
      expect(result.flows).toHaveLength(resolveStoryTraces(model()).length);
      expect(result.selected?.projection.scenes).toHaveLength(
        result.selected!.flow.steps.length,
      );
      expect(result.selected?.projection.scenes[0]?.narrative).toMatchObject({
        prose: narration,
        status: 'recorded',
      });
      expect(result.selected?.projection.scenes[1]?.narrative.status).toBe(
        'baseline',
      );
    } finally {
      ipc.dispose();
      await rm(root, { recursive: true, force: true });
    }
  });

  it('rejects late load responses after a newer snapshot loads', async () => {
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
    await invoke<StorySnapshot>(
      STORY_IPC_CHANNELS.LOAD,
      { rootPath, document: model() },
      window,
    );
    readOld(model());
    await expected;
    ipc.dispose();
  });

  it('rejects invalid paths, invalid flow IDs, and foreign workspaces before reading', async () => {
    const readModel = vi.fn(async () => model());
    const binding = register({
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
      invoke(STORY_IPC_CHANNELS.LOAD, { rootPath: '/p', preferredFlowId: ' ' }),
    ).rejects.toThrow('无效的业务流 ID');
    expect(readModel).not.toHaveBeenCalled();
    expect([...electron.handlers.keys()]).toEqual([STORY_IPC_CHANNELS.LOAD]);
    binding.dispose();
    expect(electron.handlers.size).toBe(0);
  });
});
