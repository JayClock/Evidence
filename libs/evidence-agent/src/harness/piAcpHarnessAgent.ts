import { randomUUID } from 'node:crypto';
import { lstat, readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  agent,
  PROTOCOL_VERSION,
  RequestError,
  type AgentContext,
  type ContentBlock,
  type LoadSessionRequest,
  type NewSessionRequest,
  type SessionUpdate,
  type StopReason,
  type SystemPrompt,
} from '@agentclientprotocol/sdk';
import type {
  AgentSessionEvent,
  AgentSessionRuntime,
  SessionStats,
} from '@earendil-works/pi-coding-agent';
import type { AgentTurnUsage } from '../client/streamEvents.js';
import type { EvidenceModelOptions } from '../completion/modelOptions.js';
import { EVIDENCE_SYSTEM_PROMPT } from '../prompts/index.js';
import {
  noopTelemetry,
  type GenerationErrorInfo,
  type HarnessTelemetry,
  type TurnSpan,
} from '../telemetry/otelHarnessTracer.js';
import { TURN_TRACE_NOTIFICATION } from '../telemetry/acpTurnTrace.js';
import { connectMcpTools } from './mcpToPiTools.js';
import type { ToolErrorGuard } from './toolErrorGuard.js';

export type PiSessionUsage = Pick<SessionStats, 'tokens' | 'cost'>;

type Publish = (update: SessionUpdate) => Promise<void>;
type ModelOptions = Required<
  Pick<EvidenceModelOptions, 'agentDir' | 'modelRuntime'>
> &
  EvidenceModelOptions;

const systemPromptFor = (prompt?: SystemPrompt | null): string => {
  if (!prompt) return EVIDENCE_SYSTEM_PROMPT;
  if (
    !['override', 'append'].includes(prompt.mode) ||
    !prompt.content.length ||
    prompt.content.some((block) => block.type !== 'text')
  ) {
    throw new RequestError(-32602, 'Unsupported system prompt.');
  }
  const blocks = prompt.content.flatMap((block) =>
    block.type === 'text' ? [block.text] : [],
  );
  if (prompt.mode === 'append') blocks.unshift(EVIDENCE_SYSTEM_PROMPT);
  return blocks.join('\n\n');
};

const chunk = (
  sessionUpdate:
    | 'user_message_chunk'
    | 'agent_message_chunk'
    | 'agent_thought_chunk',
  text: string,
  messageId: string,
): SessionUpdate => ({
  sessionUpdate,
  content: { type: 'text', text },
  messageId,
});

async function workspaceExample(cwd: string) {
  const examples = path.dirname(cwd);
  const name = path.basename(cwd);
  if (path.basename(examples) !== 'examples' || !/^[a-z0-9-]+$/.test(name))
    return;
  try {
    const manifest = JSON.parse(
      await readFile(path.join(examples, '../package.json'), 'utf8'),
    );
    if (
      manifest.name === '@evidence/source' &&
      (await lstat(path.join(cwd, '.evidence/model/model.json'))).isFile()
    )
      return name;
  } catch {
    /* Other workspaces can also contain an examples directory. */
  }
  return undefined;
}

type Session = {
  runtime: AgentSessionRuntime;
  systemPrompt: string;
  writeTools: Set<string>;
  workspaceExample?: string;
  closeTools: () => Promise<void>;
  recoverWrites: (signal?: AbortSignal) => Promise<string | undefined>;
  acknowledgeWrites: (signal?: AbortSignal) => Promise<void>;
  toolGuard: ToolErrorGuard;
  turn?: { cancelled: boolean; done?: Promise<unknown> };
};

/** Expose Pi's session runtime and MCP tools through the stable ACP v1 bindings. */
export const createPiAcpHarnessAgent = ({
  getModelOptions,
  sessionDirectory,
  localMcp,
  maxGenerationsPerPrompt,
  telemetry = noopTelemetry,
}: {
  getModelOptions: () => Promise<ModelOptions>;
  sessionDirectory: string;
  /** Optional execution bound for isolated evaluations. */
  maxGenerationsPerPrompt?: number;
  telemetry?: HarnessTelemetry;
  localMcp?: Parameters<typeof connectMcpTools>[0]['localMcp'];
}) => {
  if (
    maxGenerationsPerPrompt !== undefined &&
    (!Number.isSafeInteger(maxGenerationsPerPrompt) ||
      maxGenerationsPerPrompt <= 0)
  )
    throw new Error('Expected a positive generation limit');
  const sessions = new Map<string, Session>();
  let closing = false;
  const cancel = async (entry: Session) => {
    if (!entry.turn) return;
    entry.turn.cancelled = true;
    await entry.runtime.session.abort();
  };
  const closeSession = async (entry: Session) => {
    try {
      await cancel(entry);
      await entry.turn?.done?.catch(() => undefined);
      await entry.runtime.dispose();
    } finally {
      await entry.closeTools();
    }
  };
  const close = async () => {
    closing = true;
    const pending = [...sessions.values()];
    sessions.clear();
    await Promise.allSettled(pending.map(closeSession));
  };

  const open = async (
    request: NewSessionRequest | LoadSessionRequest,
    client: AgentContext,
    signal: AbortSignal,
  ) => {
    const { cwd } = request;
    if (!path.isAbsolute(cwd))
      throw new RequestError(-32602, 'cwd must be absolute.');
    const systemPrompt = systemPromptFor(request.systemPrompt);
    const { agentDir, modelRuntime, model, thinkingLevel } =
      await getModelOptions();
    const sdk = await import('@earendil-works/pi-coding-agent');
    let sessionManager;
    if ('sessionId' in request) {
      const entries = await sdk.SessionManager.list(
        cwd,
        sessionDirectory,
        undefined,
        signal,
      );
      const entry = entries.find(
        ({ id, cwd: savedCwd }) => id === request.sessionId && savedCwd === cwd,
      );
      if (!entry || !(await lstat(entry.path).catch(() => undefined))?.isFile())
        throw new RequestError(-32002, 'Session not found in this workspace.');
      if (sessions.has(entry.id))
        throw new RequestError(-32602, 'Session already loaded.');
      sessionManager = sdk.SessionManager.open(
        entry.path,
        sessionDirectory,
        cwd,
      );
    } else {
      sessionManager = sdk.SessionManager.create(cwd, sessionDirectory);
    }
    const sessionId = sessionManager.getSessionId();
    const mcp = await connectMcpTools({
      servers: request.mcpServers,
      localMcp,
      cwd,
      signal,
    });
    let runtime: AgentSessionRuntime | undefined;
    try {
      runtime = await sdk.createAgentSessionRuntime(
        async ({ sessionManager }) => {
          const services = await sdk.createAgentSessionServices({
            cwd,
            agentDir,
            modelRuntime,
            settingsManager: sdk.SettingsManager.inMemory(),
            resourceLoaderOptions: {
              noSkills: true,
              noExtensions: true,
              noPromptTemplates: true,
              noThemes: true,
              noContextFiles: true,
              systemPromptOverride: () => systemPrompt,
              appendSystemPromptOverride: () => [],
            },
          });
          return {
            ...(await sdk.createAgentSessionFromServices({
              services,
              sessionManager,
              model,
              thinkingLevel,
              noTools: 'builtin',
              customTools: mcp.tools,
              // Only the client-supplied MCP tools may be selected, including on resume.
              tools: mcp.tools.map(({ name }) => name),
            })),
            services,
            diagnostics: services.diagnostics,
          };
        },
        { cwd, agentDir, sessionManager },
      );
      await runtime.session.bindExtensions({});
      signal.throwIfAborted();
      if (closing || sessions.has(sessionId))
        throw new Error('ACP 会话已关闭或已被加载。');
      const entry: Session = {
        runtime,
        systemPrompt,
        closeTools: mcp.close,
        recoverWrites: mcp.recover,
        acknowledgeWrites: mcp.acknowledge,
        toolGuard: mcp.guard,
        workspaceExample:
          telemetry === noopTelemetry ? undefined : await workspaceExample(cwd),
        writeTools: new Set(
          mcp.tools
            .filter((tool) => tool.annotations?.readOnlyHint === false)
            .map((tool) => tool.name),
        ),
      };
      sessions.set(sessionId, entry);
      if ('sessionId' in request) {
        try {
          await replay(
            entry,
            (update) => client.notify('session/update', { sessionId, update }),
            signal,
          );
        } catch (error) {
          sessions.delete(sessionId);
          throw error;
        }
      }
      return { sessionId };
    } catch (error) {
      try {
        await runtime?.dispose();
      } finally {
        await mcp.close();
      }
      throw error;
    }
  };

  const app = agent({ name: 'Evidence built-in Pi' })
    .onRequest('initialize', () => ({
      protocolVersion: PROTOCOL_VERSION,
      agentInfo: {
        name: 'evidence-pi',
        title: 'Evidence · Pi',
        version: '0.0.1',
      },
      agentCapabilities: {
        loadSession: true,
        mcpCapabilities: { http: false, sse: false },
        sessionCapabilities: {
          close: {},
          systemPrompt: { mode: { override: {} } },
        },
      },
    }))
    .onRequest('session/new', ({ params, client, signal }) =>
      open(params, client, signal),
    )
    .onRequest('session/load', async ({ params, client, signal }) => {
      await open(params, client, signal);
    })
    .onRequest('session/close', async ({ params }) => {
      const entry = sessions.get(params.sessionId);
      if (entry) {
        sessions.delete(params.sessionId);
        await closeSession(entry);
      }
    })
    .onNotification('session/cancel', async ({ params }) => {
      const entry = sessions.get(params.sessionId);
      if (entry) await cancel(entry);
    })
    .onRequest('session/prompt', async ({ params, client, signal }) => {
      const { sessionId, prompt } = params;
      const entry = sessions.get(sessionId);
      if (!entry) throw new RequestError(-32002, 'Session not found.');
      if (entry.turn)
        throw new RequestError(-32602, 'A turn is already running.');
      const text = prompt.map(promptText).join('\n');
      if (!text.trim()) throw new RequestError(-32602, 'The prompt is empty.');
      const { session } = entry.runtime;
      const turn: NonNullable<Session['turn']> = { cancelled: false };
      entry.turn = turn;
      entry.toolGuard.resetTurn();
      const cancelTurn = () => {
        void cancel(entry).catch(() => undefined);
      };
      signal.addEventListener('abort', cancelTurn, { once: true });
      const meta = params._meta;
      const turnId =
        typeof meta?.['evidence/turnId'] === 'string'
          ? meta['evidence/turnId']
          : undefined;
      const taskId = meta?.['evidence/taskId'];
      const requestAttempt = meta?.['evidence/requestAttempt'];
      const offset = meta?.['evidence/userTextOffset'];
      const emptyModel = meta?.['evidence/emptyModel'] === true;
      const run = async (
        span?: TurnSpan,
      ): Promise<{ stopReason: StopReason }> => {
        let publishQueue = Promise.resolve();
        if (span && turnId) {
          const { traceId, spanId, traceFlags } = span.parent;
          publishQueue = client
            .notify(TURN_TRACE_NOTIFICATION, {
              sessionId,
              turnId,
              traceparent: `00-${traceId}-${spanId}-${traceFlags & 1 ? '01' : '00'}`,
            })
            .catch(() => undefined);
        }
        const turnUsage: AgentTurnUsage = {
          llmTurns: 0,
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          costUsd: 0,
        };
        let completeUsage = true;
        let firstInputTokens: number | undefined;
        let previousTools = emptyModel
          ? session.getActiveToolNames()
          : undefined;
        if (previousTools) {
          // An empty canvas starts with a bootstrap read. Defer the large
          // growth schemas until that read, unless the server lacks the tool.
          const canBootstrap = previousTools.includes(
            'get_modeling_bootstrap_context',
          );
          session.setActiveToolsByName(
            previousTools.filter(
              (name) =>
                !entry.writeTools.has(name) ||
                name === 'update_model_manifest' ||
                (!canBootstrap &&
                  ['grow_domain', 'grow_contract'].includes(name)),
            ),
          );
        }
        const restoreTools = () => {
          if (!previousTools) return;
          session.setActiveToolsByName(previousTools);
          previousTools = undefined;
        };
        const notifyUpdate = (update: SessionUpdate) => {
          publishQueue = publishQueue.then(() =>
            client.notify('session/update', { sessionId, update }),
          );
          void publishQueue.catch(cancelTurn);
        };
        const publishUpdate = projectPiUpdates(notifyUpdate, span);
        const unsubscribe = session.subscribe((event) => {
          if (
            event.type === 'message_end' &&
            event.message.role === 'assistant'
          ) {
            turnUsage.llmTurns++;
            const { input, output, cacheRead, cacheWrite, cost } =
              event.message.usage;
            firstInputTokens ??= input + cacheRead + cacheWrite;
            // Pi uses all-zero counters when a provider omits usage. Never
            // present a partial sum as the cost or token count of a full turn.
            if (!(input || output || cacheRead || cacheWrite))
              completeUsage = false;
            turnUsage.inputTokens += input;
            turnUsage.outputTokens += output;
            turnUsage.cacheReadTokens += cacheRead;
            turnUsage.cacheWriteTokens += cacheWrite;
            // A zero catalog estimate also occurs for unpriced models.
            if (turnUsage.costUsd !== null) {
              turnUsage.costUsd =
                cost?.totalFromProvider || cost?.total > 0
                  ? turnUsage.costUsd + cost.total
                  : null;
            }
            restoreTools();
          }
          publishUpdate(event);
        });
        const stream = session.agent.streamFunction;
        let attempts = 0;
        let budgetError: RequestError | undefined;
        if (span || maxGenerationsPerPrompt !== undefined) {
          session.agent.streamFunction = async (model, context, options) => {
            attempts++;
            if (
              maxGenerationsPerPrompt !== undefined &&
              attempts > maxGenerationsPerPrompt
            ) {
              budgetError = new RequestError(
                -32603,
                'Generation budget exhausted',
              );
              throw budgetError;
            }
            if (!span) return stream(model, context, options);
            const startedAt = performance.now();
            const generation = span.startGeneration(model, context);
            let receivedChunks = 0;
            const interrupt = (error: unknown) =>
              generation.interrupt(
                options?.signal?.aborted === true,
                generationErrorInfo(
                  error,
                  model.provider,
                  startedAt,
                  receivedChunks,
                ),
              );
            try {
              const events = await stream(model, context, {
                ...options,
                onProviderStreamEvent(data, eventModel) {
                  receivedChunks++;
                  return options?.onProviderStreamEvent?.(data, eventModel);
                },
              });
              // Observe the result without consuming Pi's stream iterator.
              void events
                .result()
                .then((response) => {
                  const error =
                    response.stopReason === 'error'
                      ? generationErrorInfo(
                          response.errorMessage,
                          response.provider,
                          startedAt,
                          receivedChunks,
                        )
                      : undefined;
                  generation.finish(response, error);
                })
                .catch(interrupt);
              return events;
            } catch (error) {
              interrupt(error);
              throw error;
            }
          };
        }
        try {
          signal.throwIfAborted();
          const recovery = await entry.recoverWrites(signal);
          if (turn.cancelled) return { stopReason: 'cancelled' };
          if (recovery) {
            const toolCallId = randomUUID();
            notifyUpdate({
              sessionUpdate: 'tool_call',
              toolCallId,
              name: 'get_model_operation',
              title: '核对中断的模型写入',
              status: 'in_progress',
            });
            notifyUpdate({
              sessionUpdate: 'tool_call_update',
              toolCallId,
              name: 'get_model_operation',
              status: 'completed',
              rawOutput: recovery,
            });
          }
          if (recovery)
            await session.sendCustomMessage(
              {
                customType: 'evidence-operation-recovery',
                content: `运行时写入核对（不是会话摘要）：${recovery}\n未知不代表成功或失败，不要自动重放。`,
                display: false,
              },
              { deliverAs: 'nextTurn' },
            );
          await session.prompt(text, { expandPromptTemplates: false });
          await publishQueue;
          if (turn.cancelled) return { stopReason: 'cancelled' };
          // Pi can turn a stream error into an assistant error message.
          if (budgetError) throw budgetError;
          const last = [...session.messages]
            .reverse()
            .find((message) => message.role === 'assistant');
          if (last?.stopReason === 'error')
            throw new RequestError(
              -32603,
              modelFailureMessage(last.errorMessage),
            );
          const stopReason: StopReason =
            last?.stopReason === 'length'
              ? 'max_tokens'
              : last?.stopReason === 'aborted'
                ? 'cancelled'
                : 'end_turn';
          const { tokens, cost, contextUsage } = session.getSessionStats();
          if (contextUsage && contextUsage.tokens !== null) {
            await client.notify('session/update', {
              sessionId,
              update: {
                sessionUpdate: 'usage_update',
                used: contextUsage.tokens,
                size: contextUsage.contextWindow,
                cost: { amount: cost, currency: 'USD' },
                _meta: {
                  'evidence/tokens': tokens,
                  'evidence/llmTurns': turnUsage.llmTurns,
                  'evidence/firstInputTokens': firstInputTokens ?? null,
                  ...(completeUsage &&
                    turnUsage.llmTurns > 0 && {
                      'evidence/turnUsage': turnUsage,
                    }),
                },
              },
            });
          }
          if (stopReason === 'end_turn' && !turn.cancelled)
            await entry.acknowledgeWrites(signal);
          return turn.cancelled ? { stopReason: 'cancelled' } : { stopReason };
        } catch (error) {
          if (turn.cancelled) return { stopReason: 'cancelled' };
          if (budgetError) throw budgetError;
          if (error instanceof RequestError) throw error;
          throw new RequestError(-32603, modelFailureMessage(error));
        } finally {
          if (span || maxGenerationsPerPrompt !== undefined)
            session.agent.streamFunction = stream;
          unsubscribe();
          restoreTools();
        }
      };
      try {
        const done = telemetry.withTurnSpan(
          {
            sessionId,
            turnId: turnId ?? randomUUID(),
            taskId: typeof taskId === 'string' ? taskId : turnId,
            requestAttempt:
              typeof requestAttempt === 'number' &&
              Number.isSafeInteger(requestAttempt) &&
              requestAttempt > 0
                ? requestAttempt
                : 1,
            modelId: session.model?.id,
            writeTools: entry.writeTools,
            workspaceExample: entry.workspaceExample,
            systemPrompt: entry.systemPrompt,
            userText:
              typeof offset === 'number' &&
              Number.isSafeInteger(offset) &&
              offset >= 0 &&
              offset <= text.length
                ? text.slice(offset)
                : text,
          },
          run,
        );
        turn.done = done;
        return await done;
      } finally {
        signal.removeEventListener('abort', cancelTurn);
        entry.toolGuard.resetTurn();
        entry.turn = undefined;
      }
    });
  return { app, close };
};

const errorCodeOf = (error: unknown) => {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? error.code
      : undefined;
  return typeof code === 'string' || typeof code === 'number'
    ? String(code)
    : undefined;
};

function modelFailureMessage(error: unknown) {
  const message =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? error.message
        : '';
  const code = errorCodeOf(error);
  if (
    code === '529' ||
    /\b(?:overloaded_error|model (?:is )?overloaded|529)\b/iu.test(message)
  )
    return '模型服务过载，请稍后重试；如已发起写入，先核对操作结果。';
  if (
    code === '429' ||
    /\b(?:rate_limit_error|rate_limit_exceeded|429)\b/iu.test(message)
  )
    return '模型服务请求受限，请稍后重试；如已发起写入，先核对操作结果。';
  return '模型请求失败，请检查模型连接。';
}

function generationErrorInfo(
  error: unknown,
  provider: string,
  startedAt: number,
  receivedChunks: number,
): GenerationErrorInfo {
  const message =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? error.message
        : 'Model stream failed.';
  let causeCode: string | undefined;
  let cause = error;
  const seen = new Set<unknown>();
  while (
    cause &&
    typeof cause === 'object' &&
    'cause' in cause &&
    !seen.has(cause)
  ) {
    seen.add(cause);
    cause = cause.cause;
    causeCode = errorCodeOf(cause) ?? causeCode;
  }
  // Pi providers can serialize the cause chain into AssistantMessage.errorMessage.
  causeCode ??= message.match(
    /\b(?:UND_ERR_[A-Z_]+|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EPIPE|ENOTFOUND|EAI_AGAIN)\b/u,
  )?.[0];
  return {
    name: error instanceof Error ? error.name : undefined,
    code: errorCodeOf(error),
    message,
    causeCode,
    elapsedMs: Math.round(performance.now() - startedAt),
    provider,
    receivedChunks,
  };
}

function promptText(block: ContentBlock): string {
  if (block.type === 'text') return block.text;
  if (block.type === 'resource_link')
    return `${block.title ?? block.name}: ${block.uri}`;
  throw new RequestError(-32602, 'Unsupported prompt content.');
}

function projectPiUpdates(
  publish: (update: SessionUpdate) => void,
  span?: TurnSpan,
) {
  let messageId = randomUUID();
  const tools = new Set<string>();
  return (event: AgentSessionEvent) => {
    switch (event.type) {
      case 'message_start':
        if (event.message.role === 'assistant') messageId = randomUUID();
        break;
      case 'message_end':
        if (
          event.message.role === 'assistant' &&
          event.message.stopReason !== 'error'
        ) {
          span?.recordResponse?.(
            event.message.content
              .flatMap((part) => (part.type === 'text' ? [part.text] : []))
              .join('\n'),
          );
        }
        break;
      case 'message_update': {
        const delta = event.assistantMessageEvent;
        if (delta.type === 'text_delta')
          publish(chunk('agent_message_chunk', delta.delta, messageId));
        if (delta.type === 'thinking_delta') {
          const thought = delta.partial.content[delta.contentIndex];
          if (thought?.type === 'thinking' && !thought.redacted)
            publish(chunk('agent_thought_chunk', delta.delta, messageId));
        }
        break;
      }
      case 'auto_retry_start':
        span?.recordRequestRetry?.();
        break;
      case 'tool_execution_start':
        span?.startTool(event.toolName, event.toolCallId, event.args);
        tools.add(event.toolCallId);
        publish({
          sessionUpdate: 'tool_call',
          toolCallId: event.toolCallId,
          name: event.toolName,
          title: event.toolName,
          status: 'in_progress',
          rawInput: event.args,
        });
        break;
      case 'tool_execution_update':
        if (tools.has(event.toolCallId))
          publish({
            sessionUpdate: 'tool_call_update',
            toolCallId: event.toolCallId,
            rawOutput: safeToolOutput(event.partialResult),
          });
        break;
      case 'tool_execution_end': {
        const isError = event.isError || event.result?.isError === true;
        const output = safeToolOutput(event.result);
        span?.endTool(
          event.toolName,
          event.toolCallId,
          isError,
          output,
          event.result?.details,
        );
        publish({
          sessionUpdate: 'tool_call_update',
          toolCallId: event.toolCallId,
          name: event.toolName,
          status: isError ? 'failed' : 'completed',
          rawOutput: output,
        });
        break;
      }
    }
  };
}

const safeToolOutput = (
  result: { content?: { type: string; text?: string }[] } | undefined,
) =>
  result?.content
    ?.flatMap((item) =>
      item.type === 'text' && item.text !== undefined ? [item.text] : [],
    )
    .join('\n');

async function replay(
  { runtime }: Session,
  publish: Publish,
  signal: AbortSignal,
) {
  for (const entry of runtime.session.sessionManager.getBranch()) {
    signal.throwIfAborted();
    if (entry.type !== 'message') continue;
    const { message, id } = entry;
    if (message.role === 'user') {
      const text =
        typeof message.content === 'string'
          ? message.content
          : message.content
              .flatMap((part) => (part.type === 'text' ? [part.text] : []))
              .join('\n');
      if (text) await publish(chunk('user_message_chunk', text, id));
    } else if (message.role === 'assistant') {
      for (const part of message.content) {
        if (part.type === 'text')
          await publish(chunk('agent_message_chunk', part.text, id));
        if (part.type === 'thinking' && !part.redacted)
          await publish(chunk('agent_thought_chunk', part.thinking, id));
        if (part.type === 'toolCall')
          await publish({
            sessionUpdate: 'tool_call',
            toolCallId: part.id,
            title: part.name,
            name: part.name,
            rawInput: part.arguments,
            status: 'pending',
          });
      }
    } else if (message.role === 'toolResult') {
      await publish({
        sessionUpdate: 'tool_call_update',
        toolCallId: message.toolCallId,
        name: message.toolName,
        status: message.isError ? 'failed' : 'completed',
        rawOutput: safeToolOutput(message),
      });
    }
  }
}
