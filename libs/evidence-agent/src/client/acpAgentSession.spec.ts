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

it('times out a process without an ACP handshake', async () => {
  await expect(
    testAcpHandshake(
      { ...launch, args: [...launch.args, '--hang'] },
      process.cwd(),
      80,
    ),
  ).rejects.toThrow();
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
