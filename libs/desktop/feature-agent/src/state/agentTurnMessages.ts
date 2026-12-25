import type { ThreadMessageLike } from '@evidence/desktop-ui-chat';
import type { AgentStreamEvent } from '@evidence/desktop-contracts/agentIpc';
import { equalJsonData, isRecord } from '@evidence/schema';
import {
  isEvidenceToolName,
  normalizeEvidenceToolName,
} from '../components/agent/toolNarratives';

type Part = Exclude<ThreadMessageLike['content'], string>[number];
type ToolPart = Extract<Part, { type: 'tool-call' }> & { toolCallId: string };

type ToolState = {
  part: ToolPart;
  rawToolName?: string;
  input?: unknown;
  executionInput?: unknown;
  completionOrder?: number;
};

/** Overlay execution results on the assembled assistant message. */
export class AgentTurnMessages {
  private finished: (readonly Part[])[] = [];
  private partial: readonly Part[] = [];
  private tools = new Map<string, ToolState>();
  private executed = new Set<string>();
  private finishedByTool = new Map<string, number>();
  private completionOrder = 0;
  private settled = false;

  private tool(id: string, rawName: string) {
    const name = normalizeEvidenceToolName(rawName);
    let state = this.tools.get(id);
    if (!state) {
      state = { part: { type: 'tool-call', toolCallId: id, toolName: name } };
      this.tools.set(id, state);
    }
    const previousName = state.part.toolName;
    if (name !== previousName) {
      if (isEvidenceToolName(previousName) && !isEvidenceToolName(name))
        return state;
      state.rawToolName = undefined;
      state.part = { ...state.part, toolName: name };
    }
    if (rawName !== name) state.rawToolName = rawName;
    return state;
  }

  private input(id: string, name: string, input: unknown, execution = false) {
    const state = this.tool(id, name);
    if (execution) {
      if (isRecord(input) && isRecord(state.executionInput)) {
        state.executionInput = { ...state.executionInput, ...input };
      } else if (
        input != null &&
        (!isRecord(input) || Object.keys(input).length)
      ) {
        state.executionInput = input;
      }
    } else if (
      input != null &&
      (!isRecord(input) || Object.keys(input).length)
    ) {
      state.input = input;
    }
    state.part = {
      ...state.part,
      argsText: JSON.stringify(state.executionInput ?? state.input ?? {}),
    };
    return state.part;
  }

  receive(event: AgentStreamEvent) {
    if (this.settled || event.type === 'turn-usage') return false;
    switch (event.type) {
      case 'assistant-message': {
        const parts = event.parts.map<Part>((part) =>
          part.type === 'tool-call'
            ? this.input(part.toolCallId, part.toolName, part.input)
            : part,
        );
        if (event.done) {
          // No message ID is exposed; a call ID anchors repeated snapshots.
          // Do not deduplicate identical standalone prose from separate messages.
          const anchor = parts.find(
            (part) => part.type === 'tool-call',
          )?.toolCallId;
          const index = anchor ? this.finishedByTool.get(anchor) : undefined;
          if (index === undefined) {
            if (anchor) this.finishedByTool.set(anchor, this.finished.length);
            this.finished.push(parts);
          } else {
            this.finished[index] = parts;
          }
          this.partial = [];
        } else {
          this.partial = parts;
        }
        break;
      }
      case 'tool-call-started':
        this.executed.add(event.toolCallId);
        this.input(event.toolCallId, event.toolName, event.input, true);
        break;
      case 'tool-call-completed': {
        this.executed.add(event.toolCallId);
        const state = this.tool(event.toolCallId, event.toolName);
        const result = event.output ?? null;
        if (
          state.completionOrder !== undefined &&
          state.part.isError === event.isError &&
          (result === null || equalJsonData(state.part.result, result))
        )
          break;
        state.part = { ...state.part, result, isError: event.isError };
        state.completionOrder = ++this.completionOrder;
        break;
      }
      case 'agent-error':
        this.partial = [];
        break;
      case 'agent-settled':
        this.settled = true;
        return false;
    }
    return true;
  }

  content(): readonly Part[] {
    const parts: Part[] = [];
    const seen = new Set<string>();
    const appendTool = (id: string) => {
      if (seen.has(id)) return;
      seen.add(id);
      const { part, rawToolName, completionOrder } = this.tools.get(id)!;
      parts.push(
        rawToolName !== undefined || completionOrder !== undefined
          ? {
              ...part,
              artifact: {
                ...(rawToolName !== undefined && { rawToolName }),
                ...(completionOrder !== undefined && { completionOrder }),
              },
            }
          : part,
      );
    };
    const appendSnapshot = (snapshot: readonly Part[]) => {
      for (const part of snapshot) {
        if (part.type === 'tool-call' && part.toolCallId)
          appendTool(part.toolCallId);
        else parts.push(part);
      }
    };
    for (const snapshot of this.finished) appendSnapshot(snapshot);
    appendSnapshot(this.partial);
    // Extensions may report execution without a matching assistant tool part.
    for (const id of this.executed) appendTool(id);
    return parts;
  }
}
