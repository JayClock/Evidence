import { it, expect, vi } from 'vitest';
import { agentClient } from '../preload/agent';
import { workspaceBridge } from '../workspaceBridge';
function setup() {
  let send: (v: unknown) => void = () => undefined;
  const request = vi.fn(async (..._args: unknown[]) => ({
    revision: 1,
    data: {},
  }));
  const client = agentClient(
    workspaceBridge(request, (listener) => {
      send = listener;
      return () => undefined;
    }),
  );
  const rootPath = '/test';
  client.bind(rootPath, 'window', 0);
  const prompt = (persistenceId = 'window') =>
    client.api.prompt({
      rootPath,
      persistenceId,
      revision: 0,
      turnId: 'one',
      text: 'change',
    });
  return {
    client,
    request,
    prompt,
    send: (
      type: string,
      data: object = {},
      sessionId = 'window',
      taskId = 'one',
      revision = 1,
    ) => send({ sessionId, type, taskId, data, revision }),
  };
}
it('scopes events to the bound project and turn, keeps usage even without a live subscriber', async () => {
  const { client, request, prompt, send } = setup();
  await expect(client.api.warmSession({ rootPath: '/other' })).rejects.toThrow(
    'INVALID_WORKSPACE_HANDLE',
  );
  expect(request).toHaveBeenCalledTimes(1);
  const done = prompt();
  await expect(prompt()).rejects.toThrow('TURN_BUSY');
  send('failed', {}, 'other');
  send('cancelled', {}, 'window', 'other');
  const event = { type: 'turn-usage', usage: { llmTurns: 2 } };
  send('progress', { event });
  send('completed');
  send('failed');
  await expect(done).resolves.toEqual({ success: true, events: [event] });
  expect(request).toHaveBeenCalledTimes(2);
});
it('shows the host clarification for the active turn instead of a generic failure', async () => {
  const { prompt, send } = setup();
  const done = prompt();
  const message = '同名故事有多个匹配，请确认履约故事或领域故事。';
  send('failed', { code: 'WRITE_SCOPE_UNRESOLVED', message });
  await expect(done).resolves.toMatchObject({ success: false, error: message });
});

it('invalidates the old binding and never retries the active turn after a disconnect', async () => {
  const { client, request, prompt, send } = setup();
  const first = prompt();
  client.bind('/test', 'reopened', 1);
  await expect(first).resolves.toMatchObject({ success: false });
  const next = prompt('reopened');
  send('completed');
  send('disconnected');
  expect(client.owner('/test').handle).toBe('reopened');
  send('disconnected', {}, 'reopened');
  await expect(next).resolves.toMatchObject({
    success: false,
    error: expect.stringContaining('未知'),
  });
  await expect(prompt()).rejects.toThrow('INVALID_WORKSPACE_HANDLE');
  expect(request).toHaveBeenCalledTimes(4);
});
it('routes cancellation to only the current task', async () => {
  const { client, request, prompt, send } = setup();
  const result = prompt();
  await client.api.abort({
    rootPath: '/test',
    persistenceId: 'window',
    turnId: 'one',
  });
  expect(request).toHaveBeenLastCalledWith(
    'workspace:invoke',
    'window',
    'agent.cancel',
    { taskId: 'one' },
  );
  send('cancelled');
  send('completed');
  await expect(result).resolves.toMatchObject({
    success: false,
    cancelled: true,
  });
});

it('waits for start acceptance and drops a stop overtaken by completion', async () => {
  const { client, request, prompt, send } = setup();
  let accept!: () => void;
  request.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        accept = () => resolve({ revision: 0, data: {} });
      }),
  );
  const first = prompt();
  const stopping = client.api.abort({
    rootPath: '/test',
    persistenceId: 'window',
    turnId: 'one',
  });
  expect(request).toHaveBeenCalledTimes(2);
  send('completed');
  send('cancelled');
  await expect(first).resolves.toEqual({ success: true });
  const second = client.api.prompt({
    rootPath: '/test',
    persistenceId: 'window',
    text: 'next',
    turnId: 'two',
  });
  accept();
  await stopping;
  await client.api.abort({
    rootPath: '/test',
    persistenceId: 'window',
    turnId: 'one',
  });
  expect(request).toHaveBeenCalledTimes(3);
  send('completed', {}, 'window', 'two');
  await expect(second).resolves.toEqual({ success: true });
});

it('ignores a late start rejection and stale commands after the same path and task id reopen', async () => {
  const { client, request, prompt, send } = setup();
  let rejectStart!: (error: Error) => void;
  request.mockImplementationOnce(
    () =>
      new Promise((_, reject) => {
        rejectStart = reject;
      }),
  );
  const old = prompt();
  send('disconnected');
  await expect(old).resolves.toMatchObject({
    success: false,
    error: expect.stringContaining('未知'),
  });
  client.bind('/test', 'new', 0);
  const stale = { rootPath: '/test', persistenceId: 'window', turnId: 'one' };
  await expect(client.api.prompt({ ...stale, text: 'old' })).rejects.toThrow(
    'INVALID_WORKSPACE_HANDLE',
  );
  const next = prompt('new');
  rejectStart(Error('stale start'));
  await expect(client.api.abort(stale)).rejects.toThrow(
    'INVALID_WORKSPACE_HANDLE',
  );
  send('cancelled');
  send('completed', {}, 'new');
  await expect(next).resolves.toEqual({ success: true });
  expect(request).toHaveBeenCalledTimes(4);
});

it('returns a discussion result only with its completed task and matching workspace revision', async () => {
  const { client, send, request } = setup();
  const rootPath = '/test';
  const turnId = crypto.randomUUID();
  const text = '先记下';
  const target = { kind: 'step', storyId: 'order', stepId: 'request' } as const;
  const proposal = {
    requestId: turnId,
    rootPath,
    revision: 0,
    original: text,
    target,
    suggestion: { kind: 'note' },
    sources: [],
  };
  const start = () =>
    client.api.prompt({
      rootPath,
      persistenceId: 'window',
      turnId,
      text,
      revision: 0,
      focus: {
        kind: 'canvas',
        readOnly: true,
        reviewDiscussion: { revision: 0, target },
      },
    });
  const discussion = start();
  send('progress', { reviewProposal: proposal }, 'window', turnId);
  send('completed', { reviewProposal: proposal }, 'window', 'other-turn');
  send('completed', { reviewProposal: proposal }, 'window', turnId, 0);
  await expect(discussion).resolves.toEqual({
    success: true,
    reviewProposal: proposal,
  });

  const stale = start();
  send('applied');
  send('completed', { reviewProposal: proposal }, 'window', turnId, 0);
  await expect(stale).resolves.toEqual({ success: true });

  const previewId = crypto.randomUUID();
  const discard = () =>
    client.api.discardReviewPreview({
      rootPath,
      persistenceId: 'window',
      previewId,
    });
  await discard();
  expect(request).toHaveBeenLastCalledWith(
    'workspace:invoke',
    'window',
    'agent.reviewDiscard',
    { previewId },
  );
  client.bind(rootPath, 'reopened', 0);
  await expect(discard()).rejects.toThrow('INVALID_WORKSPACE_HANDLE');
  expect(
    request.mock.calls.filter(
      ([, , method]) => method === 'agent.reviewDiscard',
    ),
  ).toHaveLength(1);
});

it('only forwards questions for the accepted story source and active request', async () => {
  const { client, send } = setup();
  const origin = { storyId: 'order', stepId: 'bill', sequence: 2 };
  const storyQuestion = { flowId: 'order', revision: 1, origin };
  const source = { ...storyQuestion, source: origin };
  const group = {
    requestId: 'one',
    revision: 1,
    items: [{ topic: 'next', question: '下一步由谁付款？' }],
  };
  const run = () =>
    client.api.prompt({
      rootPath: '/test',
      persistenceId: 'window',
      revision: 1,
      turnId: 'one',
      text: '下一步？',
      focus: { kind: 'canvas', readOnly: true, storyQuestion },
    });
  const done = run();
  send('completed', { storyAnswerSource: source, followUps: group });
  await expect(done).resolves.toEqual({
    success: true,
    storyAnswerSource: source,
    followUps: group,
  });
  for (const record of [
    { followUps: group },
    { storyAnswerSource: { ...source, flowId: 'other' }, followUps: group },
    { storyAnswerSource: source, followUps: { ...group, requestId: 'other' } },
    { storyAnswerSource: source, followUps: { ...group, revision: 0 } },
  ]) {
    const pending = run();
    send('completed', record);
    expect((await pending).followUps).toBeUndefined();
  }
});
