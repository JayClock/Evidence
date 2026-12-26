import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import {
  ToolFailureSchema,
  type ToolFailure,
} from '@evidence/model-session/tool-recovery';
import { ErrorCode, McpError } from '@modelcontextprotocol/sdk/types.js';
import {
  legacyReferenceFailure,
  lookupEvidence,
} from './toolRecoveryEvidence.js';

type ToolInput = Record<string, unknown>;
type ToolResult = Awaited<ReturnType<ToolDefinition['execute']>>;

type InputPath = readonly (string | number)[];
type Retry = {
  failure: ToolFailure;
  path?: InputPath;
  shape: string;
  count: number;
  observed: number;
};
type LegacyState = {
  failure?: {
    shape: string;
    signature: string;
    count: number;
    observed: number;
  };
  blockedShapes: Set<string>;
};
type ToolState = LegacyState & {
  retries: Map<string, Retry>;
  pending: Promise<void>;
};
type ServerState = {
  clock: number;
  evidence: Map<string, number>;
  epoch: number;
};
type ToolScope = { server: string; operation: string; readOnly: boolean };

const correction =
  '[HARNESS_GUARD] 本轮已两次因同一原因失败。请按恢复动作修正、重新检索或向用户确认，不要仅替换占位值重试。';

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
  /^(?:id|key|ref|kind|mode|name|attribute|attributeName|\w+(?:Ids?|Refs?))$/u;

function shapeOf(input: ToolInput, ignored?: InputPath, exact = false) {
  function shape(value: unknown, path: InputPath, field = ''): unknown {
    if (
      ignored?.length === path.length &&
      ignored.every((part, index) => part === path[index])
    )
      return ['reference'];
    if (Array.isArray(value))
      return value.map((item, index) => shape(item, [...path, index], field));
    if (value && typeof value === 'object') {
      return Object.keys(value)
        .sort()
        .map((key) => [
          key,
          shape((value as ToolInput)[key], [...path, key], key),
        ]);
    }
    return exact || (typeof value === 'string' && targetField.test(field))
      ? value
      : value === null
        ? null
        : typeof value;
  }
  return JSON.stringify(shape(input, []));
}

function legacyShape(tool: string, input: ToolInput) {
  return batchTools.has(tool)
    ? shapeOf(input)
    : JSON.stringify(Object.keys(input ?? {}).sort());
}

function valueAt(input: ToolInput, path: InputPath) {
  let value: unknown = input;
  for (const key of path)
    value =
      value && typeof value === 'object' && Object.hasOwn(value, key)
        ? (value as ToolInput)[key]
        : undefined;
  return value;
}

function referencePath(
  input: ToolInput,
  target: ToolFailure['target'],
): InputPath | undefined {
  if (target?.reference === undefined) return undefined;
  const { reference } = target;
  if (target.path && valueAt(input, target.path) === reference)
    return target.path;
  function find(
    value: unknown,
    path: InputPath,
    field = '',
  ): InputPath | undefined {
    if (value === reference && targetField.test(field)) return path;
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        const match = find(value[i], [...path, i], field);
        if (match) return match;
      }
    } else if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) {
        const match = find(item, [...path, key], key);
        if (match) return match;
      }
    }
    return undefined;
  }
  return find(input, []);
}

function evidenceFor(
  server: ServerState,
  target: NonNullable<ToolFailure['target']>,
  reference: string,
) {
  const ofKind = (kind: typeof target.kind) =>
    server.evidence.get(`${kind}:${reference}`) ?? 0;
  return target.kind === 'flow'
    ? Math.max(ofKind('story'), ofKind('journey'), ofKind('flow'))
    : ofKind(target.kind);
}

function failureDetails(result: ToolResult) {
  const details = result.details;
  if (!details || typeof details !== 'object' || !('error' in details))
    return undefined;
  const parsed = ToolFailureSchema.safeParse(details.error);
  return parsed.success ? parsed.data : undefined;
}

function textContent(result: ToolResult) {
  return result.content
    .flatMap((part) => (part.type === 'text' ? [part.text] : []))
    .join('\n');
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

function block(state: LegacyState, toolName: string, shape: string) {
  if (
    !state.blockedShapes.has(shape) &&
    (state.failure?.shape !== shape || state.failure.count < 2)
  )
    return;
  state.blockedShapes.add(shape);
  return `[HARNESS_CIRCUIT_OPEN] 工具 ${toolName} 因连续 2 次相同参数结构校验失败已在本轮暂停等价调用。请修正参数或向用户说明阻塞原因。`;
}

function recordFailure(
  state: LegacyState,
  shape: string,
  text: string,
  started = Infinity,
  observed = 0,
) {
  const signature = normalizeErrorSignature(text);
  const prior = state.failure;
  if (prior && prior.observed > started) return false;
  const count =
    prior?.shape === shape && prior.signature === signature
      ? prior.count + 1
      : 1;
  state.failure = { shape, signature, count, observed };
  return count === 2;
}

export class ToolErrorGuard {
  private states = new Map<string, ToolState>();
  private servers = new Map<string, ServerState>();

  resetTurn() {
    // Late results from an aborted turn can only update the old state.
    this.states = new Map();
    this.servers = new Map();
  }

  private stateFor(toolName: string) {
    let state = this.states.get(toolName);
    if (!state) {
      state = {
        blockedShapes: new Set(),
        retries: new Map(),
        pending: Promise.resolve(),
      };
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
      const shape = `schema:${legacyShape(toolName, input)}:${normalizeErrorSignature(error.message)}`;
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
    scope: ToolScope = { server: '', operation: toolName, readOnly: false },
  ): Promise<ToolResult> {
    const state = this.stateFor(toolName);
    let server = this.servers.get(scope.server);
    if (!server) {
      server = { clock: 0, evidence: new Map(), epoch: 0 };
      this.servers.set(scope.server, server);
    }
    const model = server;
    const shape = `mcp:${legacyShape(scope.operation, input)}`;
    function remember(failure: ToolFailure, started: number) {
      if (
        failure.reason === 'unknown' ||
        failure.reason === 'temporary_failure' ||
        failure.reason === 'cancelled'
      )
        return false;
      const path =
        failure.reason === 'not_found' || failure.reason === 'ambiguous'
          ? referencePath(input, failure.target)
          : undefined;
      const shape = shapeOf(
        input,
        path,
        failure.reason === 'invalid_arguments',
      );
      const key = JSON.stringify([
        failure.code,
        failure.reason,
        failure.target?.kind,
        failure.target?.path,
        path,
        shape,
      ]);
      const prior = state.retries.get(key);
      // Calls already in flight before the same failure was seen are not retries.
      if (prior && prior.observed > started) return false;
      const count = (prior?.count ?? 0) + 1;
      state.retries.set(key, {
        failure,
        path,
        shape,
        count,
        observed: ++model.clock,
      });
      if (path && failure.target?.reference !== undefined) {
        const { kind, reference } = failure.target;
        model.evidence.delete(`${kind}:${reference}`);
        if (kind === 'flow') {
          model.evidence.delete(`story:${reference}`);
          model.evidence.delete(`journey:${reference}`);
        }
      }
      return count === 2;
    }
    const execute = async (): Promise<ToolResult> => {
      signal?.throwIfAborted();
      for (const retry of state.retries.values()) {
        if (
          retry.count < 2 ||
          shapeOf(
            input,
            retry.path,
            retry.failure.reason === 'invalid_arguments',
          ) !== retry.shape
        )
          continue;
        const { target, actions, reason } = retry.failure;
        const next = retry.path && valueAt(input, retry.path);
        if (retry.path && target) {
          if (
            typeof next === 'string' &&
            evidenceFor(model, target, next) >
              (next === target.reference ? retry.observed : 0)
          )
            continue;
        }
        const message = `[HARNESS_CIRCUIT_OPEN] 工具 ${toolName} 已因同一原因失败两次；本次等价调用未执行。`;
        const failure: ToolFailure = {
          code: 'agent.retry_limit',
          reason,
          operation: scope.operation,
          message,
          target:
            target && typeof next === 'string'
              ? { ...target, reference: next }
              : target,
          actions,
        };
        return {
          isError: true,
          details: { error: failure },
          content: [
            {
              type: 'text',
              text: [
                message,
                ...actions.map(({ instruction }) => instruction),
              ].join('\n'),
            },
          ],
        };
      }
      const blocked = block(state, toolName, shape);
      if (blocked) {
        return {
          content: [{ type: 'text' as const, text: blocked }],
          details: undefined,
          isError: true,
        };
      }

      const started = ++model.clock;
      const epoch = model.epoch;
      let result: ToolResult;
      try {
        result = await call();
      } catch (error) {
        if (
          signal?.aborted ||
          !(error instanceof Error) ||
          error.name === 'AbortError' ||
          error.name === 'TimeoutError'
        )
          throw error;
        if (error instanceof McpError && error.code !== ErrorCode.InvalidParams)
          throw error;
        const failure = legacyReferenceFailure(scope.operation, error.message);
        const repeated = failure
          ? remember(failure, started)
          : (error instanceof McpError ||
              validationError.test(error.message)) &&
            recordFailure(state, shape, error.message, started, ++model.clock);
        if (repeated)
          throw new Error(`${error.message}\n\n${correction}`, {
            cause: error,
          });
        throw error;
      }
      if (signal?.aborted) return result;
      if (!result.isError) {
        state.failure = undefined;
        state.blockedShapes.clear();
        if (!scope.readOnly) {
          model.epoch++;
          model.evidence.clear();
        } else if (epoch === model.epoch) {
          let payload: unknown = result.details;
          if (payload === undefined) {
            try {
              payload = JSON.parse(textContent(result));
            } catch {
              /* Not a lookup payload. */
            }
          }
          lookupEvidence(scope.operation, payload, (kind, reference) => {
            const key = `${kind}:${reference}`;
            if ((model.evidence.get(key) ?? 0) < started)
              model.evidence.set(key, started);
          });
        }
        return result;
      }
      const structured = failureDetails(result);
      const text = structured ? '' : textContent(result);
      const failure =
        structured ?? legacyReferenceFailure(scope.operation, text);
      const repeated = failure
        ? remember(failure, started)
        : validationError.test(text) &&
          recordFailure(state, shape, text, started, ++model.clock);
      if (!repeated) return result;
      return {
        ...result,
        content: [
          ...result.content,
          {
            type: 'text',
            text: failure
              ? [
                  correction,
                  ...failure.actions.map(({ instruction }) => instruction),
                ].join('\n')
              : correction,
          },
        ],
      };
    };
    // Only writes queue. Concurrent reads do not become retries in remember().
    if (scope.readOnly) return execute();
    const pending = state.pending.then(execute);
    state.pending = pending.then(
      () => undefined,
      () => undefined,
    );
    return pending;
  }
}
