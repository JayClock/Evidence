import { fileURLToPath } from 'node:url';
import { expect, it, vi } from 'vitest';
import {
  createAcpAgentSession,
  testAcpHandshake,
  type AcpAgentSessionOptions,
} from './acpAgentSession.js';
import {
  createAcpEventProjector,
  type AgentStreamEvent,
} from './streamEvents.js';

const launch = {
  command: process.execPath,
  args: [fileURLToPath(new URL('./fixtures/acp.mjs', import.meta.url))],
};
const options: AcpAgentSessionOptions = {
  cwd: process.cwd(),
  launch,
  instructions: ['negotiated instructions'],
  mcpServers: [
    { name: 'test-mcp', command: process.execPath, args: [], env: [] },
  ],
  canUseTool: (name) => name === 'update_canvas',
};

it.each([undefined, 'loaded'])(
  'negotiates a subprocess session (%s) and projects events',
  async (sessionId) => {
    const onClose = vi.fn();
    const session = createAcpAgentSession({ ...options, sessionId, onClose });
    const events: AgentStreamEvent[] = [];
    session.subscribe((event) => events.push(event));
    try {
      await session.prompt('hello');
      expect(session.getSessionId()).toBe(sessionId ?? 'fixture');
      expect(session.hasSystemPrompt()).toBe(false);
      expect(events).toContainEqual({
        type: 'assistant-message',
        done: true,
        parts: [{ type: 'text', text: 'Fixture yes' }],
      });
      await session.prompt('unknown tool');
      expect(events).toContainEqual({
        type: 'assistant-message',
        done: true,
        parts: [{ type: 'text', text: 'Fixture cancelled' }],
      });
      await expect(session.prompt('close')).rejects.toThrow('ACP 对话失败');
      expect(onClose).toHaveBeenCalledOnce();
    } finally {
      await session.dispose();
    }
  },
);

it.each([undefined, 'loaded', 'missing'])(
  'reports system prompt delivery after successful session setup (%s)',
  async (sessionId) => {
    const session = createAcpAgentSession({
      ...options,
      launch: { ...launch, args: [...launch.args, '--system-prompt'] },
      sessionId,
    });
    try {
      expect(session.hasSystemPrompt()).toBe(false);
      await session.start();
      expect(session.getSessionId()).toBe(
        sessionId === 'loaded' ? 'loaded' : 'fixture',
      );
      expect(session.hasSystemPrompt()).toBe(true);
    } finally {
      await session.dispose();
    }
  },
);

it.each(['missing', 'unmaterialized'])(
  'starts a fresh conversation when the saved session is %s',
  async (sessionId) => {
    const session = createAcpAgentSession({ ...options, sessionId });
    try {
      await session.prompt('hello');
      expect(session.getSessionId()).toBe('fixture');
      expect(session.getConfigOptions()[0]?.currentValue).toBe('fast');
    } finally {
      await session.dispose();
    }
  },
);

it('does not start a fresh conversation when session loading requires login', async () => {
  const session = createAcpAgentSession({
    ...options,
    sessionId: 'requires-auth',
  });
  try {
    await expect(session.start()).rejects.toThrow('无法启动 ACP 会话');
    expect(session.getSessionId()).toBeUndefined();
  } finally {
    await session.dispose();
  }
});

it.each([undefined, 'loaded', 'notified'])(
  'reads and projects startup configuration (%s)',
  async (sessionId) => {
    const session = createAcpAgentSession({ ...options, sessionId });
    const changed = vi.fn();
    session.subscribeConfigOptions(changed);
    try {
      await session.start();
      expect(session.getConfigOptions()).toStrictEqual([
        {
          id: 'model',
          name: 'Model',
          description: undefined,
          category: 'model',
          type: 'select',
          currentValue: sessionId ? 'smart' : 'fast',
          options: [
            {
              group: 'provider',
              name: 'Provider',
              options: [
                { value: 'fast', name: 'Fast', description: undefined },
                { value: 'smart', name: 'Smart', description: undefined },
              ],
            },
          ],
        },
        {
          id: 'reasoning',
          name: 'Reasoning',
          description: undefined,
          category: 'thought_level',
          type: 'boolean',
          currentValue: false,
        },
      ]);
      expect(changed).toHaveBeenCalledExactlyOnceWith(
        session.getConfigOptions(),
      );
    } finally {
      await session.dispose();
    }
  },
);

it('sets select and boolean options and receives idle updates outside the turn stream', async () => {
  const session = createAcpAgentSession(options);
  const changed = vi.fn();
  const unsubscribe = session.subscribeConfigOptions(changed);
  const event = vi.fn();
  session.subscribe(event);
  try {
    await session.start();
    await expect(
      session.setConfigOption('model', 'smart'),
    ).resolves.toMatchObject([
      { currentValue: 'smart' },
      { currentValue: false },
    ]);
    await expect(
      session.setConfigOption('reasoning', true),
    ).resolves.toMatchObject([
      { currentValue: 'smart' },
      { currentValue: true },
    ]);
    await vi.waitFor(() =>
      expect(changed).toHaveBeenLastCalledWith([
        expect.objectContaining({ id: 'model', currentValue: 'fast' }),
        expect.objectContaining({ id: 'reasoning', currentValue: true }),
      ]),
    );
    expect(event).not.toHaveBeenCalled();
    unsubscribe();
    changed.mockClear();
    await session.setConfigOption('model', 'smart');
    expect(changed).not.toHaveBeenCalled();
  } finally {
    await session.dispose();
  }
});

it('rejects config changes during a prompt', async () => {
  const attempted = vi.fn();
  const session = createAcpAgentSession({
    ...options,
    canUseTool: () => {
      attempted(
        expect(session.setConfigOption('model', 'smart')).rejects.toThrow(
          '本轮访谈尚未结束',
        ),
      );
      return false;
    },
  });
  try {
    await session.prompt('hello');
    expect(attempted).toHaveBeenCalledOnce();
    await attempted.mock.calls[0]?.[0];
  } finally {
    await session.dispose();
  }
});

it('times out a process without an ACP handshake', async () => {
  await expect(
    testAcpHandshake(
      { ...launch, args: [...launch.args, '--hang'] },
      process.cwd(),
      80,
    ),
  ).rejects.toThrow();
});

it('only projects complete numeric turn usage, excluding cumulative and private metadata', () => {
  const publish = vi.fn();
  const projector = createAcpEventProjector(publish);
  const usage = {
    llmTurns: 2,
    inputTokens: 50,
    outputTokens: 10,
    cacheReadTokens: 20,
    cacheWriteTokens: 1,
    costUsd: 0.012,
  };
  const update = (value: unknown) =>
    projector.update({
      sessionId: 'test',
      update: {
        sessionUpdate: 'usage_update',
        used: 200,
        size: 1000,
        cost: { amount: 7, currency: 'USD' },
        _meta: {
          'evidence/tokens': { input: 99 },
          'evidence/turnUsage': value,
          provider: 'private',
        },
      },
    });
  for (const invalid of [
    undefined,
    null,
    {},
    { ...usage, llmTurns: 0 },
    { ...usage, inputTokens: -1 },
    { ...usage, outputTokens: 1.5 },
    { ...usage, cacheReadTokens: '5' },
    { ...usage, cacheWriteTokens: undefined },
    { ...usage, costUsd: -1 },
    { ...usage, costUsd: Infinity },
  ])
    update(invalid);
  expect(publish).not.toHaveBeenCalled();
  update({ ...usage, private: 'hidden' });
  update({ ...usage, costUsd: null });
  expect(publish.mock.calls.flat()).toEqual([
    { type: 'turn-usage', usage },
    { type: 'turn-usage', usage: { ...usage, costUsd: null } },
  ]);
});

it('projects sparse tool notifications without losing earlier call metadata', () => {
  const publish = vi.fn();
  const projector = createAcpEventProjector(publish);
  projector.update({
    sessionId: 'test',
    update: {
      sessionUpdate: 'tool_call',
      toolCallId: '1',
      title: 'Write',
      rawInput: { title: 'new' },
    },
  });
  projector.update({
    sessionId: 'test',
    update: {
      sessionUpdate: 'tool_call_update',
      toolCallId: '1',
      status: 'failed',
      rawOutput: 'Denied',
    },
  });
  projector.finish(false);
  expect(publish.mock.calls.flat()).toEqual(
    expect.arrayContaining([
      {
        type: 'tool-call-started',
        toolCallId: '1',
        toolName: 'Write',
        input: { title: 'new' },
      },
      {
        type: 'tool-call-completed',
        toolCallId: '1',
        toolName: 'Write',
        output: 'Denied',
        isError: true,
      },
      { type: 'agent-settled', aborted: false },
    ]),
  );
});

it('keeps a title-only tool identity when ACP updates its progress title', () => {
  const publish = vi.fn();
  const projector = createAcpEventProjector(publish);
  const title = 'Tool: evidence-mcp/get_focus_context (selection)';
  projector.update({
    sessionId: 'test',
    update: {
      sessionUpdate: 'tool_call',
      toolCallId: 'focus',
      title,
      rawInput: {},
    },
  });
  projector.update({
    sessionId: 'test',
    update: {
      sessionUpdate: 'tool_call_update',
      toolCallId: 'focus',
      title: 'Finished reading the canvas',
      name: '',
      status: 'completed',
      rawOutput: { selection: { kind: 'none' } },
    },
  });
  projector.finish(false);
  const events = publish.mock.calls.flat();
  expect(events.filter(({ type }) => type === 'tool-call-started')).toEqual([
    {
      type: 'tool-call-started',
      toolCallId: 'focus',
      toolName: title,
      input: {},
    },
  ]);
  expect(events).toContainEqual({
    type: 'tool-call-completed',
    toolCallId: 'focus',
    toolName: title,
    output: { selection: { kind: 'none' } },
    isError: false,
  });
});
