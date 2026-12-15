import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import { ErrorCode, McpError } from '@modelcontextprotocol/sdk/types.js';

type ToolInput = Record<string, unknown>;
type ToolResult = Awaited<ReturnType<ToolDefinition['execute']>>;

type ToolState = {
  failure?: { shape: string; signature: string; count: number };
  blockedShapes: Set<string>;
  pending: Promise<void>;
};

const correction =
  '[HARNESS_GUARD] 你已连续 2 次以相同的参数结构触发同一校验错误。请按报错删除或修改冲突字段，不要仅替换占位值重试。';

const validationError =
  /\b(?:input validation error|validation failed|invalid arguments|unrecognized keys?)\b|"code"\s*:\s*"(?:unrecognized_keys|invalid_type|invalid_value|invalid_format)"|请选择凭证所属上下文中可承担责任的参与方角色|履约请求与履约确认必须由不同参与方角色负责|必须由合同双方分别负责|plays_role 关系不支持基数约束|关系仅支持正常履约流向|关系不允许填写 terminalRemedyKind/iu;

const batchTools = new Set([
  'upsert_entities',
  'upsert_relationships',
  'upsert_stories',
  'grow_fulfillment',
  'trace_evidence',
  'grow_contract',
  'grow_domain',
  'mutate_rules',
]);
const targetField =
  /^(?:id|key|ref|kind|name|attribute|attributeName|\w+(?:Id|Ref))$/u;

function shapeOf(tool: string, input: ToolInput) {
  if (!batchTools.has(tool))
    return JSON.stringify(Object.keys(input ?? {}).sort());
  function shape(value: unknown, field = ''): unknown {
    if (Array.isArray(value)) return value.map((item) => shape(item, field));
    if (value && typeof value === 'object') {
      return Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, shape(item, key)]);
    }
    return typeof value === 'string' && targetField.test(field)
      ? value
      : value === null
        ? null
        : typeof value;
  }
  return JSON.stringify(shape(input));
}

function normalizeErrorSignature(text: string) {
  // Pi includes the full arguments after its validation issues.
  return text
    .split('\n\nReceived arguments:', 1)[0]!
    .replace(/\b[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\b/gi, '<uuid>')
    .replace(/\b\d+(?:\.\d+)?\b/g, '<number>')
    .split('\n')
    .map((line) => line.trim())
    .sort()
    .join('\n')
    .trim();
}

function block(state: ToolState, toolName: string, shape: string) {
  if (
    !state.blockedShapes.has(shape) &&
    (state.failure?.shape !== shape || state.failure.count < 2)
  )
    return;
  state.blockedShapes.add(shape);
  return `[HARNESS_CIRCUIT_OPEN] 工具 ${toolName} 因连续 3 次相同参数结构校验失败已在本轮暂停调用。请停止重试该调用，改用其他工具或直接向用户说明阻塞原因。`;
}

function recordFailure(state: ToolState, shape: string, text: string) {
  const signature = normalizeErrorSignature(text);
  const count =
    state.failure?.shape === shape && state.failure.signature === signature
      ? state.failure.count + 1
      : 1;
  state.failure = { shape, signature, count };
  return count === 2;
}

export class ToolErrorGuard {
  private states = new Map<string, ToolState>();

  resetTurn() {
    // Late results from an aborted turn can only update the old state.
    this.states = new Map();
  }

  private stateFor(toolName: string) {
    let state = this.states.get(toolName);
    if (!state) {
      state = { blockedShapes: new Set(), pending: Promise.resolve() };
      this.states.set(toolName, state);
    }
    return state;
  }

  // Pi rejects schema-invalid arguments before a tool's execute method runs.
  prepare(toolName: string, input: ToolInput, validate: () => ToolInput) {
    try {
      return validate();
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      const state = this.stateFor(toolName);
      const shape = `schema:${shapeOf(toolName, input)}:${normalizeErrorSignature(error.message)}`;
      const blocked = block(state, toolName, shape);
      if (blocked) throw new Error(blocked, { cause: error });
      if (recordFailure(state, shape, error.message))
        throw new Error(`${error.message}\n\n${correction}`, { cause: error });
      throw error;
    }
  }

  run(
    toolName: string,
    input: ToolInput,
    signal: AbortSignal | undefined,
    call: () => Promise<ToolResult>,
  ): Promise<ToolResult> {
    const state = this.stateFor(toolName);
    const shape = `mcp:${shapeOf(toolName, input)}`;
    // Buffer parallel retries of one read-only tool so later calls see earlier failures.
    const pending = state.pending.then(async () => {
      signal?.throwIfAborted();
      const blocked = block(state, toolName, shape);
      if (blocked) {
        return {
          content: [{ type: 'text' as const, text: blocked }],
          details: undefined,
          isError: true,
        };
      }

      let result: ToolResult;
      try {
        result = await call();
      } catch (error) {
        if (signal?.aborted) throw error;
        if (
          error instanceof Error &&
          ((error instanceof McpError &&
            error.code === ErrorCode.InvalidParams) ||
            validationError.test(error.message))
        ) {
          if (recordFailure(state, shape, error.message))
            throw new Error(`${error.message}\n\n${correction}`, {
              cause: error,
            });
        } else {
          state.failure = undefined;
        }
        throw error;
      }

      if (!result.isError) {
        state.failure = undefined;
        state.blockedShapes.clear();
        return result;
      }
      const text = result.content
        .flatMap((part) => (part.type === 'text' ? [part.text] : []))
        .join('\n');
      if (!validationError.test(text)) state.failure = undefined;
      else if (recordFailure(state, shape, text)) {
        result = {
          ...result,
          content: [...result.content, { type: 'text', text: correction }],
        };
      }
      return result;
    });
    state.pending = pending.then(
      () => undefined,
      () => undefined,
    );
    return pending;
  }
}
