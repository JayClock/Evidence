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
  const prompt = () =>
    client.api.prompt({ rootPath, revision: 0, turnId: 'one', text: 'change' });
  return {
    client,
    request,
    prompt,
    send: (
      type: string,
      data: object = {},
      sessionId = 'window',
      taskId = 'one',
    ) => send({ sessionId, type, taskId, data, revision: 1 }),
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
it('invalidates the old binding and never retries the active turn after a disconnect', async () => {
  const { client, request, prompt, send } = setup();
  const first = prompt();
  client.bind('/test', 'reopened', 1);
  await expect(first).resolves.toMatchObject({ success: false });
  const next = prompt();
  send('completed');
  send('disconnected');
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
  await client.api.abort({ rootPath: '/test' });
  expect(request).toHaveBeenLastCalledWith(
    'workspace:invoke',
    'window',
    'agent.cancel',
    { taskId: 'one' },
  );
  send('cancelled');
  await expect(result).resolves.toMatchObject({ success: false });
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
  send('completed', { reviewProposal: proposal }, 'window', turnId);
  await expect(discussion).resolves.toEqual({
    success: true,
    reviewProposal: proposal,
  });

  const stale = start();
  send('applied');
  send('completed', { reviewProposal: proposal }, 'window', turnId);
  await expect(stale).resolves.toEqual({ success: true });

  const previewId = crypto.randomUUID();
  await client.api.discardReviewPreview({ rootPath, previewId });
  expect(request).toHaveBeenLastCalledWith(
    'workspace:invoke',
    'window',
    'agent.reviewDiscard',
    { previewId },
  );
});
