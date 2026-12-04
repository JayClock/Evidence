import { spawn } from 'node:child_process';
import { Readable, Writable } from 'node:stream';
import { setTimeout as delay } from 'node:timers/promises';
import {
  client,
  ndJsonStream,
  PROTOCOL_VERSION,
  RequestError,
  type ClientConnection,
  type McpServer,
  type RequestPermissionResponse,
  type SystemPrompt,
  type NewSessionRequest,
} from '@agentclientprotocol/sdk';
import {
  createAcpEventProjector,
  type AgentStreamEvent,
} from './streamEvents.js';

import {
  parseTurnTrace,
  TURN_TRACE_NOTIFICATION,
} from '../telemetry/acpTurnTrace.js';
import type { TurnTrace } from '../telemetry/otelHarnessTracer.js';

export interface AcpLaunchSpec {
  command: string;
  args?: string[];
  /** The launcher supplies the complete child environment. */
  env?: NodeJS.ProcessEnv;
}

export interface AcpAgentSessionOptions {
  cwd: string;
  launch: AcpLaunchSpec;
  sessionId?: string;
  mcpServers: McpServer[];
  instructions: readonly string[];
  preferSystemPromptOverride?: boolean;
  /** Restricts ACP requests to tools provided by this host in the active turn. */
  canUseTool?: (name: string) => boolean;
  onTurnTrace?: (trace: TurnTrace) => void;
  onClose?: () => void;
  timeoutMs?: number;
  version?: string;
}

export interface AcpAgentSession {
  start(): Promise<void>;
  getSessionId(): string | undefined;
  prompt(
    text: string,
    correlation?: { turnId: string; userTextOffset: number },
  ): Promise<void>;
  abort(): Promise<void>;
  subscribe(listener: (event: AgentStreamEvent) => void): () => void;
  dispose(): Promise<void>;
}

const cancelled: RequestPermissionResponse = {
  outcome: { outcome: 'cancelled' },
};
const START_TIMEOUT_MS = 20_000;

function openProcess(
  { command, args = [], env }: AcpLaunchSpec,
  cwd: string,
  app: ReturnType<typeof client>,
) {
  const child = spawn(command, args, {
    cwd,
    env,
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (text: string) => {
    stderr = (stderr + text).slice(-4096);
  });
  const connection = app.connect(
    ndJsonStream(Writable.toWeb(child.stdin), Readable.toWeb(child.stdout)),
  );
  let exited = false;
  child.once('error', (error) => connection.close(error));
  // Retain bounded diagnostics locally. Agent logs and RPC errors can contain
  // sensitive arguments, so IPC only receives a generic connection error.
  const closed = new Promise<void>((resolve) =>
    child.once('close', () => {
      exited = true;
      connection.close(new Error('ACP 进程已退出。', { cause: stderr }));
      resolve();
    }),
  );
  const dispose = async () => {
    connection.close();
    child.stdin.end();
    await Promise.race([
      closed,
      delay(
        env?.EVIDENCE_OTEL_ENDPOINT ||
          (env?.LANGFUSE_PUBLIC_KEY && env?.LANGFUSE_SECRET_KEY)
          ? 3000
          : 250,
        undefined,
        { ref: false },
      ),
    ]);
    if (exited) return;
    child.kill('SIGTERM');
    await Promise.race([closed, delay(500, undefined, { ref: false })]);
    if (!exited) child.kill('SIGKILL');
  };
  return { connection, dispose };
}

async function initialize(
  connection: ClientConnection,
  version: string,
  signal: AbortSignal,
) {
  const result = await connection.agent.request(
    'initialize',
    {
      protocolVersion: PROTOCOL_VERSION,
      clientInfo: {
        name: 'evidence-desktop',
        title: 'Evidence Modeling',
        version,
      },
      clientCapabilities: {},
    },
    { cancellationSignal: signal, stopWaitingOnCancel: true },
  );
  if (result.protocolVersion !== PROTOCOL_VERSION)
    throw new Error('此 Agent 不支持 ACP v1。');
  return result;
}

export async function testAcpHandshake(
  launch: AcpLaunchSpec,
  cwd: string,
  timeoutMs = START_TIMEOUT_MS,
  version = '0.0.1',
) {
  const process = openProcess(launch, cwd, client());
  try {
    return await initialize(
      process.connection,
      version,
      AbortSignal.timeout(timeoutMs),
    );
  } finally {
    await process.dispose();
  }
}

export function createAcpAgentSession(
  options: AcpAgentSessionOptions,
): AcpAgentSession {
  const listeners = new Set<(event: AgentStreamEvent) => void>();
  const publish = (event: AgentStreamEvent) => {
    for (const listener of listeners) listener(event);
  };
  const projector = createAcpEventProjector(publish);
  let child: ReturnType<typeof openProcess> | undefined;
  let sessionId: string | undefined;
  let starting: Promise<void> | undefined;
  let disposing: Promise<void> | undefined;
  let active: Promise<void> | undefined;
  let cancelling = false;
  let disposed = false;
  const app = client()
    .onNotification(TURN_TRACE_NOTIFICATION, parseTurnTrace, ({ params }) => {
      if (params && active && params.sessionId === sessionId)
        options.onTurnTrace?.(params);
    })
    .onNotification('session/update', ({ params }) => {
      if (active && params.sessionId === sessionId) projector.update(params);
    })
    .onRequest('session/request_permission', ({ params }) => {
      if (!active || cancelling || disposed || params.sessionId !== sessionId)
        return cancelled;
      const name = params.toolCall.name ?? params.toolCall.title;
      if (!name || !options.canUseTool?.(name)) return cancelled;
      const once = params.options.find(({ kind }) => kind === 'allow_once');
      return once
        ? { outcome: { outcome: 'selected', optionId: once.optionId } }
        : cancelled;
    });

  const start = () => {
    if (disposed) return Promise.reject(new Error('ACP 会话已关闭。'));
    return (starting ??= (async () => {
      const launched = openProcess(options.launch, options.cwd, app);
      child = launched;
      void launched.connection.closed.then(() => {
        options.onClose?.();
        // A broken pipe must also tear down a process that is still running.
        void dispose();
      });
      const signal = AbortSignal.timeout(options.timeoutMs ?? START_TIMEOUT_MS);
      try {
        const { agentCapabilities } = await initialize(
          launched.connection,
          options.version ?? '0.0.1',
          signal,
        );
        const systemPromptSupport =
          agentCapabilities?.sessionCapabilities?.systemPrompt;
        const selectedMode =
          options.preferSystemPromptOverride &&
          systemPromptSupport?.mode?.override
            ? 'override'
            : systemPromptSupport
              ? 'append'
              : undefined;
        const systemPrompt: SystemPrompt | undefined =
          selectedMode && options.instructions.length
            ? {
                mode: selectedMode,
                content: options.instructions.map((text) => ({
                  type: 'text',
                  text,
                })),
              }
            : undefined;
        const setup: NewSessionRequest = {
          cwd: options.cwd,
          mcpServers: options.mcpServers,
          systemPrompt,
        };
        if (options.sessionId && agentCapabilities?.loadSession) {
          try {
            await launched.connection.agent.request(
              'session/load',
              { ...setup, sessionId: options.sessionId },
              { cancellationSignal: signal, stopWaitingOnCancel: true },
            );
            sessionId = options.sessionId;
            return;
          } catch (error) {
            if (!(error instanceof RequestError) || error.code !== -32002)
              throw error;
          }
        }
        const result = await launched.connection.agent.request(
          'session/new',
          setup,
          { cancellationSignal: signal, stopWaitingOnCancel: true },
        );
        sessionId = result.sessionId;
      } catch {
        await dispose();
        throw new Error(
          '无法启动 ACP 会话，请检查 Agent 安装、登录与 MCP 配置。',
        );
      }
    })());
  };

  const dispose = () => {
    disposed = true;
    listeners.clear();
    return (disposing ??= child?.dispose() ?? Promise.resolve());
  };

  return {
    start,
    getSessionId: () => sessionId,
    async prompt(text, correlation) {
      await start();
      if (disposed || !sessionId || !child) throw new Error('ACP 会话已关闭。');
      if (active) throw new Error('本轮访谈尚未结束。');
      const launched = child;
      const id = sessionId;
      active = (async () => {
        let aborted = false;
        try {
          const { stopReason } = await launched.connection.agent.request(
            'session/prompt',
            {
              sessionId: id,
              prompt: [{ type: 'text', text }],
              ...(correlation && {
                _meta: {
                  'evidence/turnId': correlation.turnId,
                  'evidence/userTextOffset': correlation.userTextOffset,
                },
              }),
            },
          );
          aborted = stopReason === 'cancelled';
          if (stopReason === 'refusal')
            throw new Error('Agent 拒绝了本轮请求。');
        } catch {
          if (!cancelling)
            throw new Error('ACP 对话失败，请检查 Agent 登录与模型连接。');
        } finally {
          projector.finish(aborted || cancelling);
        }
      })();
      try {
        await active;
      } finally {
        active = undefined;
        cancelling = false;
      }
    },
    async abort() {
      if (!active || !sessionId || !child || cancelling) return;
      cancelling = true;
      const pending = active.catch(() => undefined);
      try {
        await child.connection.agent.notify('session/cancel', { sessionId });
        await Promise.race([pending, delay(2_000, undefined, { ref: false })]);
      } finally {
        if (cancelling) await dispose();
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose,
  };
}
