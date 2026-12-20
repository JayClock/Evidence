import type { ThreadMessageLike } from '@evidence/desktop-ui-chat';
import type { AgentStreamEvent } from '@evidence/desktop-contracts/agentIpc';
import {
  isEvidenceToolName,
  normalizeEvidenceToolName,
} from '../components/agent/toolNarratives';

type Part = Exclude<ThreadMessageLike['content'], string>[number];
type ToolPart = Extract<Part, { type: 'tool-call' }> & { toolCallId: string };

const toolIdentity = (rawToolName: string) => {
  const toolName = normalizeEvidenceToolName(rawToolName);
  return {
    toolName,
    artifact: rawToolName !== toolName ? { rawToolName } : undefined,
  };
};

function mergeToolPart(
  previous: ToolPart | undefined,
  next: ToolPart,
): ToolPart {
  if (!previous) return next;
  const preserveIdentity =
    (isEvidenceToolName(previous.toolName) &&
      !isEvidenceToolName(next.toolName)) ||
    (previous.toolName === next.toolName &&
      previous.artifact !== undefined &&
      next.artifact === undefined);
  const { toolName, artifact } = preserveIdentity ? previous : next;
  return { ...previous, ...next, toolName, artifact };
}

/** Overlay execution results on the assembled assistant message. */
export class AgentTurnMessages {
  private finished: Part[] = [];
  private partial: readonly Part[] = [];
  private tools = new Map<string, ToolPart>();
  failure: string | null = null;
  interrupted = false;

  receive(event: AgentStreamEvent) {
    switch (event.type) {
      case 'assistant-message': {
        const parts = event.parts.map<Part>((part) =>
          part.type === 'tool-call'
            ? {
                type: 'tool-call',
                ...toolIdentity(part.toolName),
                toolCallId: part.toolCallId,
                argsText: JSON.stringify(part.input ?? {}),
              }
            : part,
        );
        if (event.done) {
          this.finished.push(...parts);
          this.partial = [];
          this.failure = null;
        } else {
          this.partial = parts;
        }
        break;
      }
      case 'tool-call-started':
        this.tools.set(
          event.toolCallId,
          mergeToolPart(this.tools.get(event.toolCallId), {
            type: 'tool-call',
            toolCallId: event.toolCallId,
            ...toolIdentity(event.toolName),
            argsText: JSON.stringify(event.input ?? {}),
          }),
        );
        break;
      case 'tool-call-completed':
        this.tools.set(
          event.toolCallId,
          mergeToolPart(this.tools.get(event.toolCallId), {
            type: 'tool-call',
            toolCallId: event.toolCallId,
            ...toolIdentity(event.toolName),
            result: event.output ?? null,
            isError: event.isError,
          }),
        );
        break;
      case 'agent-error':
        this.partial = [];
        this.failure = event.message;
        break;
      case 'agent-settled':
        this.interrupted ||= event.aborted;
        if (event.incomplete) this.failure = '回答未完整结束，请重试。';
        break;
    }
  }

  content(): readonly Part[] {
    const seen = new Set<string>();
    const parts = [...this.finished, ...this.partial].map((part) => {
      if (part.type !== 'tool-call' || !part.toolCallId) return part;
      seen.add(part.toolCallId);
      const tool = this.tools.get(part.toolCallId);
      return tool
        ? mergeToolPart({ ...part, toolCallId: part.toolCallId }, tool)
        : part;
    });
    // Extensions may report execution without a matching assistant tool part.
    for (const [id, tool] of this.tools) if (!seen.has(id)) parts.push(tool);
    return parts;
  }
}
