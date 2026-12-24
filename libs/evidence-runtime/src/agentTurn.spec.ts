import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, onTestFinished, vi } from 'vitest';
import type { AgentStreamEvent } from '@evidence/agent';
import { parseRequest, replay, state, type Method } from '@evidence/protocol';
import { MCP_BEARER_TOKEN_ENV, MCP_HTTP_URL_ENV } from '@evidence/mcp';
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
async function setup(supportsMcpPassthrough = false) {
  const root = mkdtempSync(join(tmpdir(), 'agent-turn-'));
  const notify = vi.fn<Parameters<typeof createRuntimeHost>[0]>();
  const prompt = vi.fn(async () => undefined as void);
  const abort = vi.fn(async () => undefined);
  const dispose = vi.fn(async () => undefined);
  const configure = vi.fn(async () => []);
  let environment: Record<string, string> = {};
  let listener: (event: AgentStreamEvent) => void;
  const host = createRuntimeHost(notify, {
    agent: {
      resolveLaunchSpec: async () => ({
        agentId: 'external',
        launch: { command: 'fixture' },
        supportsMcpPassthrough,
      }),
      mcpLaunch: { command: 'fixture', args: [] },
      sessionFactory: ({ mcpServers }) => {
        environment = Object.fromEntries(
          mcpServers.flatMap((server) =>
            'env' in server
              ? server.env.map(({ name, value }) => [name, value])
              : [],
          ),
        );
        return {
          start: async () => undefined,
          getSessionId: () => 'session',
          getConfigOptions: () => [],
          hasSystemPrompt: () => true,
          setConfigOption: configure,
          subscribeConfigOptions: () => () => undefined,
          subscribe(receive) {
            listener = receive;
            return () => undefined;
          },
          prompt,
          abort,
          dispose,
        };
      },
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
    emit: (event: AgentStreamEvent) => listener(event),
    prompt,
    abort,
    dispose,
    configure,
    notify,
    get environment() {
      return environment;
    },
  };
}

it('keeps a burst of buffered assistant snapshots replayable across a tool receipt and settlement', async () => {
  const t = await setup();
  const taskId = randomUUID();
  const message = (text: string, done = false): AgentStreamEvent => ({
    type: 'assistant-message',
    parts: [{ type: 'text', text }],
    done,
  });
  const receipt: AgentStreamEvent = {
    type: 'tool-call-completed',
    toolCallId: 'save',
    toolName: 'save',
    output: 'saved',
    isError: false,
  };
  t.prompt.mockImplementationOnce(async () => {
    t.emit(message('saving'));
    t.emit(receipt);
    for (let i = 1; i <= 500; i++) t.emit(message('甲'.repeat(i)));
    t.emit(message('甲'.repeat(500), true));
  });
  await t.start(taskId);
  await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
  const resumed = replay.parse(
    await t.call('events.resume', { sessionId: t.sessionId, after: 0 }),
  );
  expect(resumed.snapshotRequired).toBe(false);
  expect(
    resumed.events
      .filter(({ params }) => params.taskId === taskId)
      .map(({ params }) =>
        params.type === 'progress' ? params.data.event : params.type,
      ),
  ).toEqual([
    message('saving'),
    receipt,
    message('甲'.repeat(500), true),
    { type: 'agent-settled', aborted: false },
    'completed',
  ]);
});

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

it('expires a tool approval when its cancellation arrives on a separate MCP connection', async () => {
  const t = await setup(true);
  const taskId = randomUUID();
  const started = Promise.withResolvers<void>();
  const finish = Promise.withResolvers<void>();
  t.prompt.mockImplementationOnce(() => {
    started.resolve();
    return finish.promise;
  });
  await t.start(taskId);
  await started.promise;
  const post = (message: object) =>
    fetch(t.environment[MCP_HTTP_URL_ENV], {
      method: 'POST',
      headers: {
        authorization: `Bearer ${t.environment[MCP_BEARER_TOKEN_ENV]}`,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', ...message }),
    });
  try {
    const response = post({
      id: 0,
      method: 'tools/call',
      params: {
        name: 'update_model_manifest',
        arguments: { name: 'cancelled change' },
      },
    });
    const ticket = await vi.waitFor(() => {
      const approval = t.notify.mock.calls.find(
        ([{ params }]) =>
          params.type === 'approval' && params.taskId === taskId,
      );
      if (!approval) throw Error('Waiting for approval');
      return approval[0].params.data;
    });
    const cancel = (requestId: number | string) =>
      post({ method: 'notifications/cancelled', params: { requestId } });
    expect((await cancel('0')).status).toBe(202);
    expect((await cancel(0)).status).toBe(202);
    await expect(
      t.call('approval.resolve', {
        sessionId: t.sessionId,
        taskId,
        approvalId: ticket.approvalId,
        expectedRevision: 0,
        operationId: randomUUID(),
        allow: true,
      }),
    ).rejects.toThrow('APPROVAL_EXPIRED');
    expect(await (await response).json()).toMatchObject({
      result: {
        isError: true,
        structuredContent: {
          error: {
            code: 'request.cancelled',
            reason: 'cancelled',
            actions: [{ kind: 'stop' }],
          },
        },
      },
    });
    finish.resolve();
    await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
    await expect(
      t.call('workspace.snapshot', { sessionId: t.sessionId }),
    ).resolves.toMatchObject({
      revision: 0,
      data: { document: { manifest: { name: 'orders' } } },
    });
    expect(
      t.notify.mock.calls.some(([{ params }]) => params.type === 'applied'),
    ).toBe(false);
  } finally {
    finish.resolve();
  }
});
it('replays an approval receipt without authorizing another write', async () => {
  const t = await setup(true);
  const { sessionId } = t;
  const taskId = randomUUID();
  const started = Promise.withResolvers<void>();
  const finish = Promise.withResolvers<void>();
  t.prompt.mockImplementationOnce(() => {
    started.resolve();
    return finish.promise;
  });
  await t.start(taskId);
  await started.promise;
  try {
    const pending = fetch(t.environment[MCP_HTTP_URL_ENV], {
      method: 'POST',
      headers: {
        authorization: `Bearer ${t.environment[MCP_BEARER_TOKEN_ENV]}`,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'update_model_manifest',
          arguments: { name: 'approved order model' },
        },
      }),
    });
    const ticket = await vi.waitFor(() => {
      const approval = t.notify.mock.calls.find(
        ([{ params }]) =>
          params.type === 'approval' && params.taskId === taskId,
      );
      if (!approval) throw Error('Waiting for approval');
      return approval[0].params.data;
    });
    expect(ticket).toMatchObject({
      taskId,
      revision: 0,
      operator: 'update_model_manifest',
    });
    const operationId = randomUUID();
    const params = {
      sessionId,
      taskId,
      operationId,
      expectedRevision: 0,
      approvalId: ticket.approvalId,
      allow: true,
    };
    await expect(
      t.call('approval.resolve', { ...params, expectedRevision: 1 }),
    ).rejects.toThrow('APPROVAL_EXPIRED');
    const receipt = await t.call('approval.resolve', params);
    await expect(t.call('approval.resolve', params)).resolves.toEqual(receipt);
    await expect(
      t.call('approval.resolve', { ...params, operationId: randomUUID() }),
    ).rejects.toThrow('APPROVAL_EXPIRED');
    const response = await pending;
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      result: {
        content: [
          { type: 'text', text: expect.stringMatching(/"success"\s*:\s*true/) },
        ],
      },
    });
    finish.resolve();
    await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
    await expect(t.call('approval.resolve', params)).resolves.toEqual(receipt);
    await expect(
      t.call('approval.resolve', { ...params, allow: false }),
    ).rejects.toThrow('OPERATION_ID_REUSED');
    await expect(
      t.call('workspace.snapshot', { sessionId }),
    ).resolves.toMatchObject({
      revision: 1,
      data: {
        document: { manifest: { name: 'approved order model' } },
        checkpoints: [expect.objectContaining({ turnId: taskId })],
      },
    });
    expect(
      t.notify.mock.calls.filter(([{ params }]) => params.type === 'applied'),
    ).toHaveLength(1);
  } finally {
    finish.resolve();
  }
});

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
