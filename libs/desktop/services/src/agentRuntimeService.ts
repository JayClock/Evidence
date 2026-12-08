import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { z } from 'zod';
import type { LiveDeliveryInput } from '@evidence-poc/desktop-contracts/delivery';
import { BUILTIN_AGENT_ID } from '@evidence-poc/desktop-contracts/aiConfig';
import {
  type AgentTurnFocus,
  type CanvasContext,
  type LiveModelInput,
  type PatchTransaction,
} from '@evidence-poc/desktop-contracts/agentIpc';
import {
  createAcpAgentSession,
  createHarnessTelemetry,
  type FeedbackKind,
  type TurnTrace,
  EVIDENCE_PROMPT_SECTIONS,
  INTENT_ROUTING_INSTRUCTIONS,
  STORY_ENTRY_INSTRUCTIONS,
  STORY_NARRATION_INSTRUCTIONS,
  type AcpAgentSession,
  type AcpAgentSessionOptions,
  type AcpMcpServer,
  type AcpLaunchSpec,
  type AgentStreamEvent,
} from '@evidence-poc/evidence-agent';
import type { WhatIfFocusContext } from '@evidence-poc/evidence-fulfillment';
import type { SensorReport } from '@evidence-poc/evidence-model-core';
import {
  compactCanonicalJson,
  digestBytes,
} from '@evidence-poc/evidence-schema';
import type { SensorsEngine } from '@evidence-poc/evidence-sensors';
import {
  checkWorkspacePath,
  openWorkspace,
  workspacePaths,
} from '@evidence-poc/evidence-model-io';
import {
  MCP_HTTP_URL_ENV,
  MCP_BEARER_TOKEN_ENV,
  createMcpBearerToken,
  TOOL_NAMES,
} from '@evidence-poc/evidence-mcp';
import {
  createDesktopMcpSession,
  isMcpModelWrite,
} from './desktopMcpSession.js';
import { createLocalConfig } from './localConfig.js';

export interface AgentLaunchSelection {
  agentId: string;
  launch: AcpLaunchSpec;
  supportsMcpPassthrough: boolean;
}

export function workspaceAgentSessionDirectory(rootPath: string) {
  const { root, cache } = openWorkspace(rootPath);
  const directory = path.join(cache, 'sessions');
  checkWorkspacePath(root, directory, 'directory');
  return directory;
}

export interface AgentRuntimeTransport {
  publishEvent: (event: AgentStreamEvent) => void;
  publishReport: (report: SensorReport) => void;
  publishPatch: (transaction: PatchTransaction) => void;
}

export interface AgentRuntimeOptions {
  rootPath: string;
  transport: AgentRuntimeTransport;
  sensors?: Pick<SensorsEngine, 'runFullSensors'>;
  sessionFactory?: (options: AcpAgentSessionOptions) => AcpAgentSession;
  sessionDirectory?: string;
  resolveLaunchSpec?: (
    sessionDirectory: string,
  ) => Promise<AgentLaunchSelection>;
  exportFeedback?: (trace: TurnTrace, kind: FeedbackKind) => Promise<void>;
  headlessEntry?: string;
  mcpEndpoint?: string | (() => string | undefined);
  version?: string;
}

type ActiveSession = {
  client: AcpAgentSession;
  agentId: string;
  token: string;
  resumeFile?: string;
};
type Turn = {
  id: string;
  canvas: CanvasContext;
  focusNodeId: string | null;
  readOnly: boolean;
  whatIf?: WhatIfFocusContext;
  controller: AbortController;
  sessionToken?: string;
  running: boolean;
  committed: PatchTransaction[];
  lastWriteAt?: number;
};

const evidenceTools = new Set<string>(Object.values(TOOL_NAMES));
const sessionIdSchema = z.string().min(1).max(4096).nullable();

/** One ACP conversation and one live model mirror per editor. */
export const createAgentRuntime = ({
  rootPath,
  transport,
  sensors,
  sessionFactory = createAcpAgentSession,
  sessionDirectory,
  resolveLaunchSpec,
  headlessEntry,
  mcpEndpoint,
  version,
  exportFeedback = async (trace, kind) => {
    const telemetry = await createHarnessTelemetry();
    try {
      telemetry.recordFeedback(trace, kind);
    } finally {
      await telemetry.shutdown();
    }
  },
}: AgentRuntimeOptions) => {
  const resolvedRoot = path.resolve(rootPath);
  const sessionIds = new Map<string, string>();
  const traces = new Map<
    string,
    { trace: TurnTrace; writtenAt?: number; sent: Set<FeedbackKind> }
  >();
  const feedback = (turnId: string, kind: FeedbackKind) => {
    const turn = traces.get(turnId);
    if (!turn || turn.sent.has(kind)) return;
    if (kind !== 'retry_turn' && turn.writtenAt === undefined) return;
    if (
      (kind === 'undo_ai_write' || kind === 'overwrite_ai_write') &&
      Date.now() - (turn.writtenAt ?? 0) > 60_000
    )
      return;
    turn.sent.add(kind);
    void exportFeedback(turn.trace, kind).catch(() => turn.sent.delete(kind));
  };
  let disposed = false;
  let generation = 0;
  let session: ActiveSession | undefined;
  let opening: ActiveSession | undefined;
  let activeTurn: Turn | null = null;
  const model = createDesktopMcpSession({
    rootPath: resolvedRoot,
    sensors,
    publishReport: transport.publishReport,
    getTurn: () => activeTurn,
    onCommit(transaction) {
      const turn = activeTurn;
      if (turn) {
        turn.committed.push(transaction);
        turn.lastWriteAt = Date.now();
        const traced = traces.get(turn.id);
        if (traced) traced.writtenAt = turn.lastWriteAt;
      }
      try {
        transport.publishPatch(transaction);
      } catch {
        /* Replay on prompt settlement. */
      }
    },
  });

  const openSession = async (turn: Turn) => {
    if (session) {
      turn.sessionToken = session.token;
      return session;
    }
    const current = generation;
    const directory =
      sessionDirectory ??
      path.join(workspacePaths(resolvedRoot).cache, 'sessions');
    const selection = await resolveLaunchSpec?.(directory);
    if (!selection) throw new Error('AI_NOT_CONFIGURED: 请配置 AI 对话引擎。');
    if (disposed || generation !== current || turn.controller.signal.aborted)
      throw new Error('访谈已取消。');
    const { agentId, launch, supportsMcpPassthrough } = selection;
    const token = createMcpBearerToken();
    const mcpServers: AcpMcpServer[] = [];
    if (supportsMcpPassthrough) {
      const endpoint =
        typeof mcpEndpoint === 'function' ? mcpEndpoint() : mcpEndpoint;
      if (!headlessEntry || !endpoint)
        throw new Error('桌面 MCP 工具入口不可用。');
      mcpServers.push({
        name: 'evidence-mcp',
        command: process.execPath,
        args: [headlessEntry, '--mcp-stdio'],
        env: [
          { name: 'ELECTRON_RUN_AS_NODE', value: '1' },
          { name: MCP_HTTP_URL_ENV, value: endpoint },
          { name: MCP_BEARER_TOKEN_ENV, value: token },
        ],
      });
    }
    const resumeKey =
      agentId === BUILTIN_AGENT_ID
        ? agentId
        : digestBytes(
            compactCanonicalJson([agentId, launch.command, launch.args ?? []]),
          );
    const resumeFile =
      sessionDirectory && path.join(sessionDirectory, `acp-${resumeKey}.json`);
    let previous = sessionIds.get(resumeKey) ?? null;
    if (previous === null && resumeFile) {
      try {
        previous = createLocalConfig(resumeFile, sessionIdSchema, null).read();
      } catch {
        // A stale resume marker should not prevent a new session.
      }
    }
    if (disposed || generation !== current || turn.controller.signal.aborted)
      throw new Error('访谈已取消。');
    const client = sessionFactory({
      cwd: resolvedRoot,
      launch,
      mcpServers,
      version,
      sessionId: previous ?? undefined,
      instructions: Object.values(EVIDENCE_PROMPT_SECTIONS),
      preferSystemPromptOverride: agentId === BUILTIN_AGENT_ID,
      canUseTool:
        supportsMcpPassthrough && agentId !== BUILTIN_AGENT_ID
          ? (toolName) => {
              const turn = activeTurn;
              const name = toolName.replace(
                /^(?:mcp__evidence-mcp__|evidence-mcp\/)/,
                '',
              );
              return (
                turn?.running === true &&
                turn.sessionToken === token &&
                !turn.controller.signal.aborted &&
                evidenceTools.has(name) &&
                (!turn.readOnly || !isMcpModelWrite(name))
              );
            }
          : undefined,
      onTurnTrace: (trace) => {
        const turn = activeTurn;
        if (
          agentId !== BUILTIN_AGENT_ID ||
          !turn ||
          turn.sessionToken !== token ||
          trace.turnId !== turn.id
        )
          return;
        traces.set(turn.id, {
          trace,
          writtenAt: turn.lastWriteAt,
          sent: new Set(),
        });
        if (traces.size > 100)
          traces.delete(traces.keys().next().value as string);
      },
      onClose: () => {
        if (session?.token === token) session = undefined;
        if (activeTurn?.sessionToken === token) activeTurn.controller.abort();
      },
    });
    const created = { client, agentId: resumeKey, token, resumeFile };
    opening = created;
    turn.sessionToken = token;
    client.subscribe((event) => {
      if (activeTurn?.sessionToken === token && !disposed)
        transport.publishEvent(event);
    });
    try {
      await client.start();
      if (disposed || generation !== current || turn.controller.signal.aborted)
        throw new Error('访谈已取消。');
      session = created;
      return created;
    } catch (error) {
      await client.dispose();
      throw error;
    } finally {
      if (opening === created) opening = undefined;
    }
  };

  const cancelTurn = () => {
    activeTurn?.controller.abort();
  };
  const resetModel = async () => {
    cancelTurn();
    ++generation;
    const previous = session ?? opening;
    session = opening = undefined;
    try {
      await previous?.client.abort();
    } finally {
      await previous?.client.dispose();
    }
  };
  return {
    rootPath: resolvedRoot,
    modelRoot: model.modelRoot,
    commitMcpPatch: model.commitMcpPatch,
    requestSessionPatch: model.requestSessionPatch,
    handleMcpRead: model.handleMcpRead,
    ownsToken: (token: string) =>
      !disposed && (session?.token === token || opening?.token === token),
    async prompt(
      text: string,
      focus?: AgentTurnFocus,
      expectedRevision?: number,
      committed: PatchTransaction[] = [],
      turnId: string = randomUUID(),
      retryOfTurnId?: string,
    ) {
      if (disposed) throw new Error('当前项目已关闭。');
      if (activeTurn) throw new Error('本轮访谈尚未结束。');
      const { selection, whatIf, canvas, focusNodeId } = model.prepareTurn(
        focus,
        expectedRevision,
      );
      const inquiryFocus =
        focus?.kind === 'entities' || focus?.kind === 'relationship'
          ? focus
          : undefined;
      const turn: Turn = {
        id: turnId,
        canvas,
        focusNodeId,
        readOnly: inquiryFocus?.readOnly === true,
        whatIf,
        controller: new AbortController(),
        running: false,
        committed,
      };
      activeTurn = turn;
      try {
        const active = await openSession(turn);
        if (turn.controller.signal.aborted) throw new Error('访谈已取消。');
        const prefix =
          !focus || selection.kind === 'none'
            ? ''
            : selection.kind === 'relationship'
              ? `【关系焦点：${selection.edgeId}】\n`
              : `【对象焦点：${selection.nodeIds.join('、')}】\n`;
        const inquiry = whatIf
          ? `本轮任务：异常探问。以下上下文是当前画布的业务材料与本地假设判定。遵循异常探问流程，信息不足时继续追问；质疑原规则时先核对业务依据，依据明确且本轮要求修改时修订规则。确认触发条件及处置方式且本轮要求记录时，调用 record_breach_outcome，传入 requestRef 与 forkSource，沿用上下文给出的 forkSource.asOf，并填写首步旁白 forkSource.narration。补偿请求声明 deadlineMeaning 时，须在 forkSource.values.expired_at 填入经业务确认的截止时刻，未知时先追问。\n${compactCanonicalJson(whatIf)}`
          : turn.readOnly
            ? '本轮任务：只读体检探问，不提交模型变更。'
            : inquiryFocus?.inquiry === 'trace'
              ? '本轮任务：选区澄清与权责确认。达成共识后可调用算子工具更新模型。'
              : '';
        const instructions =
          '在 Evidence 画布中问询和建模。通过 evidence-mcp 读取当前选区和领域模型，所有模型修改均使用 evidence-mcp 工具。禁止直接写入 .evidence/model。';
        // Some external ACP assistants do not accept a system prompt.
        const modelingInstructions =
          active.agentId !== BUILTIN_AGENT_ID && !turn.readOnly
            ? `\n${INTENT_ROUTING_INSTRUCTIONS}\n${STORY_ENTRY_INSTRUCTIONS}\n${STORY_NARRATION_INSTRUCTIONS}`
            : '';
        turn.running = true;
        try {
          if (retryOfTurnId) feedback(retryOfTurnId, 'retry_turn');
          const preamble = `${prefix}${inquiry ? `${inquiry}\n` : ''}${instructions}${modelingInstructions}\n\n`;
          await active.client.prompt(
            preamble + text,
            active.agentId === BUILTIN_AGENT_ID
              ? { turnId, userTextOffset: preamble.length }
              : undefined,
          );
        } finally {
          turn.running = false;
          const id = active.client.getSessionId();
          if (id && sessionIds.get(active.agentId) !== id) {
            sessionIds.set(active.agentId, id);
            if (active.resumeFile)
              try {
                createLocalConfig(
                  active.resumeFile,
                  sessionIdSchema,
                  null,
                ).save(id);
              } catch {
                // Resumption is best effort.
              }
          }
        }
      } finally {
        turn.controller.abort();
        activeTurn = null;
      }
    },
    async abort() {
      if (activeTurn) await resetModel();
    },
    runSensors: model.runSensors,
    latestReport: model.latestReport,
    notifyModelChanged(
      input: LiveDeliveryInput,
      signal?: LiveModelInput['feedback'],
    ) {
      if (model.replace(input) && signal) feedback(signal.turnId, signal.kind);
    },
    setCanvasSelection: model.setCanvasSelection,
    resetModel,
    dispose() {
      disposed = true;
      model.dispose();
      void resetModel().catch(() => undefined);
    },
  };
};

export type AgentRuntime = ReturnType<typeof createAgentRuntime>;
