export type AssistantPart =
  | { type: 'text' | 'reasoning'; text: string }
  | { type: 'tool-call'; toolCallId: string; toolName: string; input: unknown };

/** Per prompt, with cache reads and writes excluded from inputTokens. */
export type AgentTurnUsage = {
  llmTurns: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  costUsd: number | null;
};

/** Browser-safe snapshots without provider metadata or redacted reasoning. */
export type AgentStreamEvent =
  | {
      type: 'assistant-message';
      parts: readonly AssistantPart[];
      done: boolean;
    }
  | {
      type: 'tool-call-started';
      toolCallId: string;
      toolName: string;
      input: unknown;
    }
  | {
      type: 'tool-call-completed';
      toolCallId: string;
      toolName: string;
      output: unknown;
      isError: boolean;
    }
  | { type: 'turn-usage'; usage: AgentTurnUsage }
  | { type: 'agent-settled'; aborted: boolean; incomplete?: true }
  | { type: 'agent-error'; message: string };
