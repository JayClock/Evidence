import { randomUUID } from 'node:crypto';
import type { CredentialStore, OAuthCredential } from '@earendil-works/pi-ai';
import { lstat, readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  createAgentSessionFromServices,
  createAgentSessionRuntime,
  createAgentSessionServices,
  SessionManager,
  SettingsManager,
  type AgentSessionRuntime,
  type ModelRuntime,
  type SessionStats,
} from '@earendil-works/pi-coding-agent';
import type {
  AgentStreamEvent,
  AgentTurnUsage,
} from '../client/streamEvents.js';
import { createIsolatedPiModelRuntime } from '../completion/modelOptions.js';
import { EVIDENCE_SYSTEM_PROMPT } from '../prompts/index.js';
import {
  createHarnessTelemetry,
  noopTelemetry,
  type GenerationErrorInfo,
  type HarnessTelemetry,
  type TurnTrace,
} from '../telemetry/otelHarnessTracer.js';
import {
  connectMcpTools,
  type LocalMcp,
  type McpTools,
  type PiMcpServer,
} from './mcpToPiTools.js';
import {
  createPiEventProjector,
  type PiEventProjector,
} from './piStreamEvents.js';

export interface BuiltinPiLaunchConfig {
  agentDir: string;
  providerId: string;
  modelId: string;
  thinkingLevel?: Parameters<SettingsManager['setDefaultThinkingLevel']>[0];
  /** Provider credential kept in memory; not written into Pi settings or child environments. */
  apiKey?: string;
  subscription?: true;
  /** Bound only inside the desktop CLI host; never serialized over workspace RPC. */
  resolveSubscription?: () => Promise<{
    access: string;
    expires: number;
    availableModelIds?: string[];
  }>;
  sessionDirectory: string;
}

// The desktop owns rotation. Resolve each request against its current grant so
// logout and account changes also invalidate long-running Pi sessions.
function subscriptionStore({
  providerId,
  resolveSubscription,
}: BuiltinPiLaunchConfig): CredentialStore {
  if (!resolveSubscription) throw Error('订阅授权不可用，请重新登录。');
  const read: CredentialStore['read'] = async (id, options) => {
    if (id !== providerId) return undefined;
    options?.signal?.throwIfAborted();
    const { access, expires, availableModelIds } = await resolveSubscription();
    if (!access || !(expires > Date.now()))
      throw Error('订阅授权已失效，请重新登录。');
    return {
      type: 'oauth',
      access,
      expires,
      refresh: '',
      availableModelIds,
    } satisfies OAuthCredential;
  };
  return {
    read,
    list: async () => [{ providerId, type: 'oauth' }],
    // Pi requests modify for a token inside its renewal window. Re-read from
    // the sole owner rather than attempting a second refresh in this process.
    modify: (id, _fn, options) => read(id, options),
    async delete() {
      throw Error('请在 AI 模型服务中退出订阅。');
    },
  };
}

export interface PiAgentSessionOptions {
  cwd: string;
  config: BuiltinPiLaunchConfig;
  sessionId?: string;
  /** Resume the latest persisted session for this exact workspace when no ID is supplied. */
  resumeLatest?: boolean;
  mcpServers: PiMcpServer[];
  instructions: readonly string[];
  onTurnTrace?: (trace: TurnTrace) => void;
}

interface TurnCorrelation {
  turnId: string;
  retry?: { taskId: string; requestAttempt: number };
  userTextOffset: number;
  emptyModel?: boolean;
}

export interface PiAgentSession {
  start(): Promise<void>;
  getSessionId(): string | undefined;
  prompt(text: string, correlation?: TurnCorrelation): Promise<void>;
  abort(): Promise<void>;
  subscribe(listener: (event: AgentStreamEvent) => void): () => void;
  dispose(): Promise<void>;
}

export type PiSessionUsage = Pick<SessionStats, 'tokens' | 'cost'> & {
  llmTurns: number;
  firstInputTokens?: number;
};

type SessionHooks = {
  telemetry?: HarnessTelemetry;
  modelRuntime?: ModelRuntime;
  localMcp?: LocalMcp;
  maxGenerationsPerPrompt?: number;
  onUsage?: (usage: PiSessionUsage) => void;
};

type OpenSession = {
  runtime: AgentSessionRuntime;
  mcp: McpTools;
  writeTools: Set<string>;
  telemetry: HarnessTelemetry;
  workspaceExample?: string;
};

type ActiveTurn = {
  controller: AbortController;
  done?: Promise<void>;
  stopping?: Promise<void>;
};

type StopReason = 'end_turn' | 'cancelled' | 'max_tokens';

export function createPiAgentSession(
  options: PiAgentSessionOptions,
): PiAgentSession {
  return createSession(options);
}

/** Run the same Pi session against an isolated evaluation host and its in-process MCP transport. */
export function createPiEvaluationSession(
  options: PiAgentSessionOptions,
  hooks: SessionHooks,
): PiAgentSession {
  return createSession(options, {
    ...hooks,
    telemetry: hooks.telemetry ?? noopTelemetry,
  });
}

function createSession(
  {
    cwd,
    config,
    sessionId: resumeId,
    resumeLatest,
    mcpServers,
    instructions,
    onTurnTrace,
  }: PiAgentSessionOptions,
  {
    telemetry: providedTelemetry,
    modelRuntime: providedModelRuntime,
    localMcp,
    maxGenerationsPerPrompt,
    onUsage,
  }: SessionHooks = {},
): PiAgentSession {
  if (
    maxGenerationsPerPrompt !== undefined &&
    (!Number.isSafeInteger(maxGenerationsPerPrompt) ||
      maxGenerationsPerPrompt <= 0)
  )
    throw new Error('Expected a positive generation limit');

  const systemPrompt = instructions.length
    ? instructions.join('\n\n')
    : EVIDENCE_SYSTEM_PROMPT;
  const listeners = new Set<(event: AgentStreamEvent) => void>();
  const publish = (event: AgentStreamEvent) => {
    for (const listener of listeners) listener(event);
  };
  let opening: { controller: AbortController; done: Promise<void> } | undefined;
  let entry: OpenSession | undefined;
  let sessionId: string | undefined;
  let active: ActiveTurn | undefined;
  let closing: Promise<void> | undefined;
  let disposed = false;

  async function open(signal: AbortSignal) {
    const {
      agentDir,
      providerId,
      modelId,
      apiKey,
      sessionDirectory,
      thinkingLevel,
    } = config;
    if (![cwd, agentDir, sessionDirectory].every(path.isAbsolute))
      throw new Error(
        'Pi requires absolute workspace, agent and session paths.',
      );
    const modelRuntime =
      providedModelRuntime ??
      (config.subscription
        ? await createIsolatedPiModelRuntime(
            undefined,
            {},
            subscriptionStore(config),
          )
        : await createIsolatedPiModelRuntime(
            agentDir,
            apiKey ? { [providerId]: apiKey } : {},
          ));
    signal.throwIfAborted();
    const model = modelRuntime
      .getAvailableSnapshot()
      .find(({ provider, id }) => provider === providerId && id === modelId);
    if (!model) throw new Error('内置 Pi 模型不可用，请检查 AI 设置。');
    let sessionManager: SessionManager | undefined;
    if (resumeId || resumeLatest) {
      const saved = await SessionManager.list(
        cwd,
        sessionDirectory,
        undefined,
        signal,
      );
      for (const candidate of saved) {
        if (candidate.cwd !== cwd || (resumeId && candidate.id !== resumeId))
          continue;
        if ((await lstat(candidate.path).catch(() => undefined))?.isFile()) {
          sessionManager = SessionManager.open(
            candidate.path,
            sessionDirectory,
            cwd,
          );
          break;
        }
      }
    }
    // A session ID can be allocated before Pi has written any history.
    sessionManager ??= SessionManager.create(cwd, sessionDirectory);
    const mcp = await connectMcpTools({
      servers: mcpServers,
      localMcp,
      cwd,
      signal,
    });
    let runtime: AgentSessionRuntime | undefined;
    let telemetry: HarnessTelemetry | undefined;
    try {
      runtime = await createAgentSessionRuntime(
        async ({ sessionManager }) => {
          const services = await createAgentSessionServices({
            cwd,
            agentDir,
            modelRuntime,
            settingsManager: SettingsManager.inMemory(),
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
            ...(await createAgentSessionFromServices({
              services,
              sessionManager,
              model,
              thinkingLevel,
              noTools: 'builtin',
              customTools: mcp.tools,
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
      telemetry = providedTelemetry ?? (await createHarnessTelemetry());
      const example =
        telemetry === noopTelemetry ? undefined : await workspaceExample(cwd);
      signal.throwIfAborted();
      entry = {
        runtime,
        mcp,
        telemetry,
        workspaceExample: example,
        writeTools: new Set(
          mcp.tools
            .filter((tool) => tool.annotations?.readOnlyHint === false)
            .map((tool) => tool.name),
        ),
      };
      sessionId = runtime.session.sessionManager.getSessionId();
    } catch (error) {
      try {
        await runtime?.dispose();
      } finally {
        await mcp.close();
        if (!providedTelemetry) await shutdownTelemetry(telemetry);
      }
      throw error;
    }
  }

  const start = () => {
    if (disposed) return Promise.reject(new Error('Pi 会话已关闭。'));
    if (entry) return Promise.resolve();
    if (opening) return opening.done;
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(20_000),
    ]);
    const done = open(signal)
      .catch((error: unknown) => {
        if (controller.signal.aborted) throw error;
        if (
          config.subscription &&
          error instanceof Error &&
          /credential|oauth|订阅授权/i.test(error.message)
        ) {
          throw new Error(subscriptionAuthFailure);
        }
        throw new Error('无法启动 Pi 会话，请检查 AI 设置与 MCP 配置。');
      })
      .finally(() => {
        opening = undefined;
      });
    opening = { controller, done };
    return done;
  };

  const cancel = (turn: ActiveTurn) => {
    turn.controller.abort();
    return (turn.stopping ??=
      entry?.runtime.session.abort() ?? Promise.resolve());
  };

  async function runTurn(
    { runtime, mcp, writeTools, telemetry, workspaceExample }: OpenSession,
    id: string,
    text: string,
    correlation: TurnCorrelation | undefined,
    signal: AbortSignal,
    projector: PiEventProjector,
  ) {
    const { session } = runtime;
    const turnId = correlation?.turnId;
    const offset = correlation?.userTextOffset;
    const attempt = correlation?.retry?.requestAttempt;
    mcp.guard.resetTurn();
    const identity = {
      sessionId: id,
      turnId: turnId ?? randomUUID(),
      taskId: correlation?.retry?.taskId ?? turnId,
      requestAttempt:
        attempt && Number.isSafeInteger(attempt) && attempt > 0 ? attempt : 1,
    };
    try {
      const result = await telemetry.withTurnSpan(
        {
          ...identity,
          modelId: session.model?.id,
          writeTools,
          workspaceExample,
          systemPrompt,
          userText:
            offset !== undefined &&
            Number.isSafeInteger(offset) &&
            offset >= 0 &&
            offset <= text.length
              ? text.slice(offset)
              : text,
        },
        async (span): Promise<{ stopReason: StopReason }> => {
          if (span && turnId)
            onTurnTrace?.({ ...identity, parent: span.parent });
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
          let previousTools = correlation?.emptyModel
            ? session.getActiveToolNames()
            : undefined;
          if (previousTools) {
            // Defer large growth schemas until the first model response on an empty canvas.
            const canBootstrap = previousTools.includes(
              'get_modeling_bootstrap_context',
            );
            session.setActiveToolsByName(
              previousTools.filter(
                (name) =>
                  !writeTools.has(name) ||
                  name === 'update_model_manifest' ||
                  (!canBootstrap &&
                    (name === 'grow_domain' || name === 'grow_contract')),
              ),
            );
          }
          const restoreTools = () => {
            if (!previousTools) return;
            session.setActiveToolsByName(previousTools);
            previousTools = undefined;
          };
          const unsubscribe = session.subscribe((event) => {
            if (
              event.type === 'message_end' &&
              event.message.role === 'assistant'
            ) {
              turnUsage.llmTurns++;
              const { input, output, cacheRead, cacheWrite, cost } =
                event.message.usage;
              firstInputTokens ??= input + cacheRead + cacheWrite;
              // All-zero counters mean the provider omitted usage. Don't report a partial sum.
              completeUsage &&=
                tokenCount(input) &&
                tokenCount(output) &&
                tokenCount(cacheRead) &&
                tokenCount(cacheWrite) &&
                Boolean(input || output || cacheRead || cacheWrite);
              turnUsage.inputTokens += input;
              turnUsage.outputTokens += output;
              turnUsage.cacheReadTokens += cacheRead;
              turnUsage.cacheWriteTokens += cacheWrite;
              if (turnUsage.costUsd !== null) {
                const total = cost.total;
                turnUsage.costUsd =
                  Number.isFinite(total) &&
                  total >= 0 &&
                  (total > 0 || cost.totalFromProvider)
                    ? turnUsage.costUsd + total
                    : null;
              }
              restoreTools();
            }
            projector.update(event, span);
          });
          const stream = session.agent.streamFunction;
          let attempts = 0;
          let budgetError: Error | undefined;
          session.agent.streamFunction = async (model, context, options) => {
            // Pi may still be in preflight when abort is called. Never start a new provider request afterward.
            signal.throwIfAborted();
            if (
              maxGenerationsPerPrompt !== undefined &&
              ++attempts > maxGenerationsPerPrompt
            ) {
              budgetError = new Error('Generation budget exhausted');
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
          try {
            signal.throwIfAborted();
            const recovery = await mcp.recover(signal);
            signal.throwIfAborted();
            if (recovery) {
              const callId = randomUUID();
              projector.startTool(callId, 'get_model_operation', undefined);
              projector.endTool(callId, 'get_model_operation', recovery, false);
              await session.sendCustomMessage(
                {
                  customType: 'evidence-operation-recovery',
                  content: `运行时写入核对（不是会话摘要）：${recovery}\n未知不代表成功或失败，不要自动重放。`,
                  display: false,
                },
                { deliverAs: 'nextTurn' },
              );
            }
            signal.throwIfAborted();
            await session.prompt(text, {
              expandPromptTemplates: false,
              preflightResult(status) {
                // Abort can arrive before Pi starts the run. Wait for its stream controller
                // to be installed, then cancel that run too.
                if (status === 'started' && signal.aborted)
                  queueMicrotask(() => {
                    void session.abort().catch(() => undefined);
                  });
              },
            });
            if (signal.aborted) return { stopReason: 'cancelled' };
            // Pi can convert a rejected provider request into an assistant error message.
            if (budgetError) throw budgetError;
            const last = session.messages.findLast(
              (message) => message.role === 'assistant',
            );
            if (last?.stopReason === 'error')
              throw new Error(last.errorMessage);
            const stopReason: StopReason =
              last?.stopReason === 'length'
                ? 'max_tokens'
                : last?.stopReason === 'aborted'
                  ? 'cancelled'
                  : 'end_turn';
            if (onUsage) {
              const { tokens, cost, contextUsage } = session.getSessionStats();
              if (contextUsage && contextUsage.tokens !== null)
                onUsage({
                  tokens,
                  cost,
                  llmTurns: turnUsage.llmTurns,
                  firstInputTokens,
                });
            }
            if (completeUsage && turnUsage.llmTurns > 0)
              publish({ type: 'turn-usage', usage: turnUsage });
            if (stopReason === 'end_turn') await mcp.acknowledge(signal);
            return { stopReason: signal.aborted ? 'cancelled' : stopReason };
          } catch (error) {
            if (signal.aborted) return { stopReason: 'cancelled' };
            if (budgetError) throw budgetError;
            throw new Error(modelFailureMessage(error, config.subscription));
          } finally {
            session.agent.streamFunction = stream;
            unsubscribe();
            restoreTools();
          }
        },
      );
      return result.stopReason;
    } finally {
      mcp.guard.resetTurn();
    }
  }

  return {
    start,
    getSessionId: () => sessionId,
    async prompt(text, correlation) {
      if (disposed) throw new Error('Pi 会话已关闭。');
      if (active) throw new Error('本轮访谈尚未结束。');
      if (!text.trim()) throw new Error('访谈内容不能为空。');
      const turn: ActiveTurn = { controller: new AbortController() };
      active = turn;
      const { signal } = turn.controller;
      const projector = createPiEventProjector(publish);
      const done = (async () => {
        let stopReason: StopReason | undefined;
        try {
          await start();
          if (!signal.aborted)
            stopReason = await runTurn(
              entry!,
              sessionId!,
              text,
              correlation,
              signal,
              projector,
            );
        } catch (error) {
          if (!signal.aborted) throw error;
        } finally {
          projector.finish();
          publish({
            type: 'agent-settled',
            aborted: signal.aborted || stopReason === 'cancelled',
            ...(stopReason === 'max_tokens' &&
              !signal.aborted && { incomplete: true }),
          });
        }
      })();
      turn.done = done;
      try {
        await done;
      } finally {
        active = undefined;
      }
    },
    async abort() {
      const turn = active;
      const starting = opening;
      starting?.controller.abort();
      if (turn) {
        await cancel(turn);
        await turn.done?.catch(() => undefined);
      } else {
        await starting?.done.catch(() => undefined);
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      disposed = true;
      listeners.clear();
      return (closing ??= (async () => {
        opening?.controller.abort();
        const turn = active;
        try {
          if (turn) {
            await cancel(turn);
            await turn.done?.catch(() => undefined);
          }
          await opening?.done.catch(() => undefined);
          await entry?.runtime.dispose();
        } finally {
          await entry?.mcp.close();
          if (!providedTelemetry) await shutdownTelemetry(entry?.telemetry);
          entry = undefined;
        }
      })());
    },
  };
}

const tokenCount = (value: number) => Number.isSafeInteger(value) && value >= 0;

async function shutdownTelemetry(telemetry: HarnessTelemetry | undefined) {
  await telemetry?.shutdown().catch(() => {
    console.warn('Evidence could not finish exporting trace data.');
  });
}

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

const errorCodeOf = (error: unknown) => {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? error.code
      : undefined;
  return typeof code === 'string' || typeof code === 'number'
    ? String(code)
    : undefined;
};

const subscriptionAuthFailure =
  '订阅授权不可用，请在 AI 模型服务中重新登录或手动切换认证方式。';

function modelFailureMessage(error: unknown, subscription = false) {
  const message =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? error.message
        : '';
  const code = errorCodeOf(error);
  if (subscription) {
    if (
      /\b(?:429|insufficient_quota|rate_limit_error|rate_limit_exceeded)\b|usage limit|quota exceeded/iu.test(
        `${code} ${message}`,
      )
    ) {
      return '订阅额度或请求频率受限，请稍后重试或手动切换认证方式。';
    }
    if (
      /\b(?:401|403)\b|credential|oauth|unauthorized|authentication|订阅授权/iu.test(
        `${code} ${message}`,
      )
    ) {
      return subscriptionAuthFailure;
    }
  }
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
