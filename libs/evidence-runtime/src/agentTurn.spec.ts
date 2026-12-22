import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, onTestFinished, vi } from 'vitest';
import { parseRequest, state, type Method } from '@evidence/protocol';
import { createRuntimeHost } from './host.js';
import * as editors from './editor.js';

it('rejects a late stop while an already completed turn is flushing', async () => {
  const flushing = Promise.withResolvers<void>();
  const resume = Promise.withResolvers<void>();
  const open = editors.openEditor;
  const spy = vi
    .spyOn(editors, 'openEditor')
    .mockImplementationOnce(async (...args) => {
      const editor = await open(...args);
      const flush = editor.flush;
      vi.spyOn(editor, 'flush').mockImplementationOnce(async () => {
        flushing.resolve();
        await resume.promise;
        return flush();
      });
      return editor;
    });
  onTestFinished(() => spy.mockRestore());
  const t = await setup();
  const taskId = randomUUID();
  try {
    await t.start(taskId);
    await flushing.promise;
    await expect(
      t.call('agent.cancel', { sessionId: t.sessionId, taskId }),
    ).resolves.toMatchObject({ accepted: false });
    expect(t.abort).not.toHaveBeenCalled();
  } finally {
    resume.resolve();
  }
  await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
});
async function setup() {
  const root = mkdtempSync(join(tmpdir(), 'agent-turn-'));
  const notify = vi.fn<Parameters<typeof createRuntimeHost>[0]>();
  const prompt = vi.fn(async () => undefined as void);
  const abort = vi.fn(async () => undefined);
  const dispose = vi.fn(async () => undefined);
  const configure = vi.fn(async () => []);
  const host = createRuntimeHost(notify, {
    agent: {
      resolveLaunchSpec: async () => ({
        agentId: 'external',
        launch: { command: 'fixture' },
        supportsMcpPassthrough: false,
      }),
      sessionFactory: () => ({
        start: async () => undefined,
        getSessionId: () => 'session',
        getConfigOptions: () => [],
        hasSystemPrompt: () => true,
        setConfigOption: configure,
        subscribeConfigOptions: () => () => undefined,
        subscribe: () => () => undefined,
        prompt,
        abort,
        dispose,
      }),
    },
  });
  onTestFinished(async () => {
    try {
      await host.shutdown(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
  const call = (method: Method, params: unknown) =>
    host.handle(parseRequest(method, params));
  const { sessionId } = state.parse(
    await call('workspace.create', { root, name: 'orders' }),
  );
  const start = (taskId: string, params: object = {}) =>
    call('agent.start', {
      sessionId,
      taskId,
      operationId: taskId,
      expectedRevision: 0,
      prompt: 'check',
      ...params,
    });
  const terminals = (taskId: string) =>
    notify.mock.calls.flatMap(([{ params }]) =>
      params.taskId === taskId &&
      ['completed', 'failed', 'cancelled'].includes(params.type)
        ? [params.type]
        : [],
    );
  return {
    call,
    start,
    sessionId,
    root,
    terminals,
    prompt,
    abort,
    dispose,
    configure,
  };
}

it.each(['cancelled', 'completed'])(
  'settles once with %s first and keeps the next workspace isolated',
  async (first) => {
    const t = await setup();
    const { sessionId } = t;
    const taskId = randomUUID();
    const entered = Promise.withResolvers<void>();
    const finish = Promise.withResolvers<void>();
    t.prompt.mockImplementationOnce(() => {
      entered.resolve();
      return finish.promise;
    });
    const receipt = await t.start(taskId);
    await entered.promise;
    expect(await t.start(taskId)).toEqual(receipt);
    await expect(
      t.call('agent.configure', { sessionId, configId: 'model', value: 'new' }),
    ).resolves.toMatchObject({ data: { success: false } });
    expect(t.configure).not.toHaveBeenCalled();
    const cancel = () => t.call('agent.cancel', { sessionId, taskId });
    if (first === 'cancelled')
      await expect(cancel()).resolves.toMatchObject({ accepted: true });
    else finish.resolve();
    await vi.waitFor(() => expect(t.terminals(taskId)).toEqual([first]));
    await expect(cancel()).resolves.toMatchObject({ accepted: false });
    expect(t.prompt).toHaveBeenCalledOnce();
    expect(t.abort).toHaveBeenCalledTimes(first === 'cancelled' ? 1 : 0);
    await t.call('workspace.close', { sessionId });
    expect(t.dispose).toHaveBeenCalledOnce();
    const reopened = state.parse(
      await t.call('workspace.open', { root: t.root }),
    );
    expect(reopened.sessionId).not.toBe(sessionId);
    finish.resolve();
    await expect(t.call('agent.cancel', { sessionId, taskId })).rejects.toThrow(
      'SESSION_CLOSED',
    );
    await expect(
      t.call('workspace.snapshot', { sessionId: reopened.sessionId }),
    ).resolves.toMatchObject({ revision: 0 });
    expect(t.terminals(taskId)).toEqual([first]);
    expect(t.prompt).toHaveBeenCalledOnce();
  },
);

it('refuses a writable retry of a read-only or unknown turn while allowing an ordinary retry', async () => {
  const t = await setup();
  const read = randomUUID();
  await t.start(read, { focus: { kind: 'canvas', readOnly: true } });
  await vi.waitFor(() => expect(t.terminals(read)).toEqual(['completed']));
  for (const retryOfTurnId of [read, randomUUID()]) {
    await expect(t.start(randomUUID(), { retryOfTurnId })).rejects.toThrow(
      'INVALID_AGENT_RETRY',
    );
  }
  const ordinary = randomUUID();
  await t.start(ordinary);
  await vi.waitFor(() => expect(t.terminals(ordinary)).toEqual(['completed']));
  await expect(
    t.start(randomUUID(), {
      retryOfTurnId: ordinary,
      focus: { kind: 'canvas' },
    }),
  ).rejects.toThrow('INVALID_AGENT_RETRY');
  const retry = randomUUID();
  await t.start(retry, { retryOfTurnId: ordinary });
  await vi.waitFor(() => expect(t.terminals(retry)).toEqual(['completed']));
  expect(t.prompt).toHaveBeenCalledTimes(3);
  await expect(
    t.call('workspace.snapshot', { sessionId: t.sessionId }),
  ).resolves.toMatchObject({ revision: 0 });
});
