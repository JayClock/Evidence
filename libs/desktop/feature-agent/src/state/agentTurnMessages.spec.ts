import { describe, expect, it } from 'vitest';
import { AgentTurnMessages } from './agentTurnMessages';

const text = (text: string) => ({ type: 'text', text }) as const;
const tool = (toolCallId: string) =>
  ({
    type: 'tool-call',
    toolCallId,
    toolName: 'run_sensors',
    input: { scope: '05310dfc-5ec1-5b30-a90f-da60ce735658' },
  }) as const;

describe('AgentTurnMessages', () => {
  it('keeps usage out of the assistant transcript', () => {
    const turn = new AgentTurnMessages();
    turn.receive({
      type: 'assistant-message',
      parts: [text('已完成')],
      done: false,
    });
    turn.receive({
      type: 'turn-usage',
      usage: {
        llmTurns: 2,
        inputTokens: 10,
        outputTokens: 9,
        cacheReadTokens: 5,
        cacheWriteTokens: 0,
        costUsd: null,
      },
    });
    expect(turn.content()).toEqual([text('已完成')]);
  });

  it.each([
    'mcp__evidence-mcp__inspect_story',
    'mcp__evidence_mcp__inspect_story',
    'evidence-mcp/inspect_story',
    'evidence-mcp: inspect_story',
    'Call evidence_mcp：inspect_story',
    'Tool: evidence-mcp/inspect_story (args)',
  ])('normalizes %s across assistant snapshots and tool events', (toolName) => {
    const turn = new AgentTurnMessages();
    const identity = {
      toolName: 'inspect_story',
      artifact: { rawToolName: toolName },
    };
    turn.receive({
      type: 'assistant-message',
      done: false,
      parts: [{ ...tool('a'), toolName }],
    });
    expect(turn.content()).toEqual([expect.objectContaining(identity)]);
    turn.receive({
      type: 'tool-call-started',
      toolCallId: 'a',
      toolName,
      input: { storyId: 'payment' },
    });
    expect(turn.content()).toEqual([
      expect.objectContaining({
        ...identity,
        argsText: '{"storyId":"payment"}',
      }),
    ]);
    turn.receive({
      type: 'tool-call-completed',
      toolCallId: 'a',
      toolName: '已读取',
      output: '完成',
      isError: false,
    });
    expect(turn.content()).toEqual([
      expect.objectContaining({
        toolName: 'inspect_story',
        artifact: expect.objectContaining(identity.artifact),
        result: '完成',
      }),
    ]);
  });

  it('normalizes standalone completion events without matching substrings of other tool names', () => {
    const turn = new AgentTurnMessages();
    for (const toolName of [
      'Tool: evidence-mcp/get_model_history (args)',
      'Tool: evidence-mcp/get_model_history_extra',
    ]) {
      turn.receive({
        type: 'tool-call-completed',
        toolCallId: toolName,
        toolName,
        output: null,
        isError: false,
      });
    }
    expect(turn.content()).toMatchObject([
      { toolName: 'get_model_history' },
      { toolName: 'get_model_history_extra' },
    ]);
  });

  it('replaces provisional parts and joins parallel tool results by call ID', () => {
    const turn = new AgentTurnMessages();
    turn.receive({
      type: 'assistant-message',
      done: false,
      parts: [text('核')],
    });
    turn.receive({
      type: 'assistant-message',
      done: true,
      parts: [{ type: 'reasoning', text: '核对来源' }, tool('a'), tool('b')],
    });
    const pending = turn.content();
    turn.receive({
      type: 'tool-call-completed',
      toolCallId: 'b',
      toolName: 'run_sensors',
      output: '失效',
      isError: true,
    });
    turn.receive({
      type: 'tool-call-completed',
      toolCallId: 'a',
      toolName: 'run_sensors',
      output: '通过',
      isError: false,
    });
    const fullText = '答'.repeat(8100);
    turn.receive({
      type: 'assistant-message',
      done: true,
      parts: [text(fullText)],
    });
    expect(turn.content()).toEqual([
      { type: 'reasoning', text: '核对来源' },
      expect.objectContaining({
        toolCallId: 'a',
        argsText: '{"scope":"05310dfc-5ec1-5b30-a90f-da60ce735658"}',
        result: '通过',
        isError: false,
      }),
      expect.objectContaining({
        toolCallId: 'b',
        result: '失效',
        isError: true,
      }),
      text(fullText),
    ]);
    expect(pending[1]).not.toHaveProperty('result');
  });

  it('keeps completed output and full arguments across repeated snapshots and late starts', () => {
    const turn = new AgentTurnMessages();
    turn.receive({
      type: 'tool-call-completed',
      toolCallId: 'a',
      toolName: '已检查',
      output: { issues: [] },
      isError: false,
    });
    const final = {
      type: 'assistant-message',
      done: true,
      parts: [text('核对业务'), { ...tool('a'), input: {} }],
    } as const;
    turn.receive(final);
    turn.receive({
      type: 'assistant-message',
      done: true,
      parts: [text('下一轮说明')],
    });
    turn.receive({
      type: 'tool-call-started',
      toolCallId: 'a',
      toolName: 'run_sensors',
      input: { scope: 'purchase', includeKeyDataDetails: true },
    });
    turn.receive({
      ...final,
      parts: [
        text('核对业务一致性'),
        { ...tool('a'), input: { scope: 'older' } },
      ],
    });
    turn.receive({
      type: 'tool-call-started',
      toolCallId: 'a',
      toolName: '处理中',
      input: undefined,
    });
    turn.receive({
      type: 'tool-call-completed',
      toolCallId: 'a',
      toolName: '已检查',
      output: undefined,
      isError: false,
    });
    expect(turn.content()).toEqual([
      text('核对业务一致性'),
      expect.objectContaining({
        toolCallId: 'a',
        toolName: 'run_sensors',
        argsText: '{"scope":"purchase","includeKeyDataDetails":true}',
        result: { issues: [] },
        isError: false,
      }),
      text('下一轮说明'),
    ]);
  });

  it('keeps executed tools but drops abandoned snapshot-only calls on retry', () => {
    const turn = new AgentTurnMessages();
    turn.receive({
      type: 'assistant-message',
      done: false,
      parts: [tool('draft'), tool('actual')],
    });
    turn.receive({
      type: 'tool-call-completed',
      toolCallId: 'actual',
      toolName: 'run_sensors',
      output: { issues: [] },
      isError: false,
    });
    turn.receive({ type: 'agent-error', message: 'retry' });
    expect(turn.content()).toEqual([
      expect.objectContaining({ toolCallId: 'actual', result: { issues: [] } }),
    ]);
  });
  it('drops only the failed attempt when Pi retries', () => {
    const turn = new AgentTurnMessages();
    turn.receive({
      type: 'assistant-message',
      done: true,
      parts: [text('already complete')],
    });
    turn.receive({
      type: 'assistant-message',
      done: false,
      parts: [text('failed partial')],
    });
    turn.receive({ type: 'agent-error', message: 'retry' });
    expect(turn.content()).toEqual([text('already complete')]);
    turn.receive({
      type: 'assistant-message',
      done: true,
      parts: [text('recovered')],
    });
    expect(turn.content()).toEqual([
      text('already complete'),
      text('recovered'),
    ]);
  });

  it('keeps the final snapshot when the provider repeats settlement or sends more content', () => {
    const turn = new AgentTurnMessages();
    turn.receive({
      type: 'assistant-message',
      done: true,
      parts: [text('已完成')],
    });
    turn.receive({ type: 'agent-settled', aborted: false });
    turn.receive({ type: 'agent-settled', aborted: true });
    turn.receive({
      type: 'assistant-message',
      done: true,
      parts: [text('迟到的回答')],
    });
    expect(turn.content()).toEqual([text('已完成')]);
  });
});
