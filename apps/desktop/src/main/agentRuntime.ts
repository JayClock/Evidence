import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { z } from 'zod';
import type { LiveDeliveryInput } from '@evidence-poc/desktop-contracts/delivery';
import { BUILTIN_AGENT_ID } from '@evidence-poc/desktop-contracts/aiConfig';
import {
  canvasContextFor,
  matchesCanvasFocus,
  type AgentPermissionOutcome,
  type AgentPermissionRequest,
  type AgentTurnFocus,
  type CanvasContext,
  type McpWriteSettlement,
  type PatchTransaction,
} from '@evidence-poc/desktop-contracts/agentIpc';
import {
  applyModelPatches,
  createDomainGraph,
  MODEL_OPERATORS,
  ModelMutationError,
  modelOperatorLabel,
  primaryNodeIdOf,
  prepareCommittedTransaction,
  RAW_PATCH_OPERATOR,
  selectedEntityDetails,
  type ModelPatchRequest,
  type ModelSelection,
  type ModelWriteOperatorName,
} from '@evidence-poc/evidence-model-core';
import {
  buildWhatIfFocusContext,
  createAcpAgentSession,
  EVIDENCE_INSTRUCTIONS,
  type AcpAgentSession,
  type AcpAgentSessionOptions,
  type AcpMcpServer,
  type AcpPermissionRequest,
  type AcpPermissionResponse,
  type AgentStreamEvent,
  type WhatIfFocusContext,
} from '@evidence-poc/evidence-agent';
import {
  compactCanonicalJson,
  JsonPatchSchema,
  strictValidateDomainModel,
} from '@evidence-poc/evidence-schema';
import {
  checkNativeApiSensor,
  createSensorsEngine,
  type SensorOutcome,
  type SensorReport,
  type SensorsEngine,
} from '@evidence-poc/evidence-agent-sensors';
import {
  openWorkspace,
  readModelDirectory,
  workspacePaths,
} from '@evidence-poc/evidence-model-io';
import {
  MCP_ENDPOINT_ENV,
  MCP_SESSION_TOKEN_ENV,
  EvidenceMcpError,
  TOOL_NAMES,
  type EvidenceMcpAppRequest,
  type EvidenceMcpAppResult,
  type McpAppState,
  type McpBridgeContext,
  type McpPatchResult,
  type McpToolInvocation,
} from '@evidence-poc/evidence-mcp';
import { validateLiveDeliveryInput } from './deliveryProjection';
import { readJson, writeJson } from './ai/aiConfigFiles';
import type { AgentLaunchSelection } from './ai/aiConfigService';

export interface AgentRuntimeTransport {
  publishEvent: (event: AgentStreamEvent) => void;
  publishReport: (report: SensorReport) => void;
  publishPatch: (transaction: PatchTransaction) => void;
  publishPermission: (request: AgentPermissionRequest) => void;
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
  headlessEntry?: string;
  mcpEndpoint?: string;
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
  approvedWrites: Map<string, number>;
};

const cancelled: AcpPermissionResponse = { outcome: { outcome: 'cancelled' } };
const writeName = (name: string) => name.split(/__|\//).at(-1) ?? '';
const evidenceTools = new Set<string>(Object.values(TOOL_NAMES));
const isModelWrite = (name: string): name is ModelWriteOperatorName =>
  name === RAW_PATCH_OPERATOR || Object.hasOwn(MODEL_OPERATORS, name);
const approvalKey = ({ name, input }: McpToolInvocation) =>
  compactCanonicalJson([writeName(name), input ?? {}]);
const modelWriteOptions = [
  { optionId: 'allow_once', kind: 'allow_once', name: '允许本次' },
  { optionId: 'reject_once', kind: 'reject_once', name: '拒绝' },
] as const;

function turnSelection(
  focus: AgentTurnFocus,
  published: ModelSelection,
): ModelSelection {
  if (focus.kind === 'what_if')
    return {
      kind: 'entities',
      nodeIds: [focus.entityId],
      primaryId: focus.entityId,
      attributeName: null,
    };
  if (matchesCanvasFocus(focus, published)) return published;
  if (focus.kind === 'canvas') return { kind: 'none' };
  if (focus.kind === 'relationship')
    return { kind: 'relationship', edgeId: focus.edgeId };
  return {
    kind: 'entities',
    nodeIds: [...new Set(focus.nodeIds)],
    primaryId: focus.nodeIds[0],
    attributeName: null,
  };
}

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
}: AgentRuntimeOptions) => {
  const resolvedRoot = path.resolve(rootPath);
  const { model: modelRoot, evidence: projectDirectory } =
    workspacePaths(resolvedRoot);
  const engine = sensors ?? createSensorsEngine();
  const sessionIds = new Map<string, string>();
  const permissions = new Map<
    string,
    (outcome: AgentPermissionOutcome) => void
  >();
  let live: LiveDeliveryInput | undefined;
  let runSequence = 0;
  let disposed = false;
  let generation = 0;
  let session: ActiveSession | undefined;
  let opening: ActiveSession | undefined;
  let activeTurn: Turn | null = null;
  let latestReport: SensorReport | null = null;
  let canvasContext: CanvasContext = {
    projectRoot: projectDirectory,
    selection: { kind: 'none' },
    selectedEntities: [],
  };

  const ask = (
    turn: Turn,
    request: Omit<AgentPermissionRequest, 'rootPath' | 'requestId'>,
    timeout = 120_000,
  ) =>
    new Promise<AgentPermissionOutcome>((resolve) => {
      const signal = turn.controller.signal;
      if (signal.aborted || disposed) {
        resolve('reject_once');
        return;
      }
      const requestId = randomUUID();
      const reject = () => finish('reject_once');
      const timer = setTimeout(reject, timeout);
      const finish = (outcome: AgentPermissionOutcome) => {
        permissions.delete(requestId);
        clearTimeout(timer);
        signal.removeEventListener('abort', reject);
        resolve(outcome);
      };
      permissions.set(requestId, finish);
      signal.addEventListener('abort', reject, { once: true });
      try {
        transport.publishPermission({ ...request, rootPath, requestId });
      } catch {
        reject();
      }
    });

  const requestPermission = async (
    token: string,
    { sessionId, toolCall, options }: AcpPermissionRequest,
  ): Promise<AcpPermissionResponse> => {
    const turn = activeTurn;
    if (
      !turn?.running ||
      turn.sessionToken !== token ||
      turn.controller.signal.aborted
    )
      return cancelled;
    const name = writeName(toolCall.name ?? toolCall.title ?? '');
    const modelChange = isModelWrite(name);
    const readOnly =
      !modelChange &&
      (toolCall.kind === 'read' ||
        toolCall.kind === 'search' ||
        ((!toolCall.kind || toolCall.kind === 'other') &&
          evidenceTools.has(name)));
    const available = options.filter(
      ({ kind }) => kind === 'allow_once' || kind === 'reject_once',
    );
    let outcome: AgentPermissionOutcome = 'reject_once';
    if (readOnly) outcome = 'allow_once';
    else if (!turn.readOnly && available.length) {
      const title = toolCall.title?.trim();
      outcome = await ask(turn, {
        sessionId,
        toolCallId: toolCall.toolCallId,
        title:
          modelChange && (!title || writeName(title) === name)
            ? modelOperatorLabel(name)
            : title || toolCall.name || '工具调用',
        kind: toolCall.kind ?? undefined,
        modelChange,
        input: toolCall.rawInput,
        options: available,
      });
    }
    if (turn.controller.signal.aborted) return cancelled;
    const option = available.find(({ kind }) => kind === outcome);
    if (!option) return cancelled;
    if (outcome === 'allow_once' && modelChange) {
      const key = approvalKey({ name, input: toolCall.rawInput });
      turn.approvedWrites.set(key, (turn.approvedWrites.get(key) ?? 0) + 1);
    }
    return { outcome: { outcome: 'selected', optionId: option.optionId } };
  };

  const commitMcpPatch = (
    request: ModelPatchRequest,
    expectedRevision: number,
    { sessionToken }: McpBridgeContext = {},
  ): McpWriteSettlement => {
    const turn = activeTurn;
    if (
      sessionToken !== undefined &&
      (!turn?.running ||
        sessionToken !== turn.sessionToken ||
        turn.controller.signal.aborted)
    )
      return {
        success: false,
        error: 'ACP 访谈已结束或取消，未提交模型变更。',
      };
    if (turn && sessionToken === undefined)
      return { success: false, error: 'AI 正在编辑模型，请等待本轮结束。' };
    if (turn?.readOnly)
      return { success: false, error: '体检探问只读，未提交模型变更。' };
    if (disposed || !live || live.revision !== expectedRevision)
      return { success: false, error: '画布修订版本已变化，请重试。' };
    try {
      const command = request.command;
      const whatIf = turn?.whatIf;
      if (
        command?.operator === 'record_breach_outcome' &&
        whatIf &&
        command.input?.requestRef === whatIf.request.id
      ) {
        const { forkSource } = command.input;
        if (
          forkSource &&
          (forkSource.storyId !== whatIf.forkSource.storyId ||
            forkSource.stepId !== whatIf.forkSource.stepId)
        )
          throw new Error('违约分支的起点与当前推演步骤不一致。');
        request = {
          ...request,
          command: {
            ...command,
            input: { ...command.input, forkSource: whatIf.forkSource },
          },
        };
      }
      const prepared = prepareCommittedTransaction(
        live.document,
        request,
        turn ? 'agent' : 'mcp',
      );
      if (!prepared.transaction)
        return {
          success: true,
          appliedCommands: [],
          createdIds: [],
          createdEntities: [],
          operatorResult: prepared.operatorResult,
        };
      const transaction: PatchTransaction = {
        ...prepared.transaction,
        id: randomUUID(),
        turnId: turn?.id ?? randomUUID(),
        baseRevision: live.revision,
        revision: live.revision + 1,
        ...(turn?.focusNodeId != null && { focusNodeId: turn.focusNodeId }),
      };
      live = {
        ...live,
        revision: transaction.revision,
        document: prepared.document,
      };
      latestReport = null;
      turn?.committed.push(transaction);
      try {
        transport.publishPatch(transaction);
      } catch {
        /* Replay on prompt settlement. */
      }
      return {
        success: true,
        appliedCommands: [transaction.operator],
        createdIds: transaction.createdIds,
        createdEntities: transaction.createdEntities,
        operatorResult: prepared.operatorResult,
        transaction,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '模型补丁提交失败。',
        ...(error instanceof ModelMutationError && { code: error.code }),
      };
    }
  };

  const requestSessionPatch = async (
    patch: ModelPatchRequest,
    sessionToken: string,
  ): Promise<McpPatchResult> => {
    const turn = activeTurn;
    const snapshot = live;
    const reject = (error: string): McpPatchResult => ({
      success: false,
      error,
      revision: live?.revision ?? 0,
      undoable: false,
      diagnostics: [],
    });
    if (
      !snapshot ||
      !turn?.running ||
      turn.sessionToken !== sessionToken ||
      turn.controller.signal.aborted
    )
      return reject('ACP 访谈已结束或取消，未提交模型变更。');
    if (turn.readOnly) return reject('体检探问只读，未提交模型变更。');
    const approvalInput = patch.command?.input ?? {
      rationale: patch.rationale,
      patches: patch.patches,
    };
    // The approval is for the actual command being committed, not the
    // untrusted transport's display metadata.
    const key = approvalKey({ name: patch.operator, input: approvalInput });
    const grants = key ? (turn.approvedWrites.get(key) ?? 0) : 0;
    if (key && grants) {
      if (grants === 1) turn.approvedWrites.delete(key);
      else turn.approvedWrites.set(key, grants - 1);
    } else {
      // Some external Agents invoke MCP tools without a permission request.
      const outcome = await ask(
        turn,
        {
          sessionId: session?.client.getSessionId() ?? '',
          toolCallId: randomUUID(),
          title: modelOperatorLabel(patch.operator),
          kind: 'edit',
          modelChange: true,
          input: approvalInput,
          options: modelWriteOptions,
        },
        45_000,
      );
      if (outcome !== 'allow_once') return reject('操作者拒绝了模型变更。');
    }
    if (activeTurn !== turn) return reject('ACP 访谈已结束，未提交模型变更。');
    const { transaction, ...result } = commitMcpPatch(
      patch,
      snapshot.revision,
      { sessionToken },
    );
    const diagnostics =
      live && result.success
        ? strictValidateDomainModel(live.document).issues.map((issue) => ({
            severity: 'block' as const,
            code: issue.code,
            message: `${issue.path}: ${issue.message}`,
          }))
        : [];
    return {
      ...result,
      revision: live?.revision ?? snapshot.revision,
      undoable: transaction !== undefined,
      diagnostics,
    };
  };

  const runSensors = async (
    scopeRefs?: readonly string[],
    signal?: AbortSignal,
  ): Promise<SensorOutcome> => {
    const sequence = ++runSequence;
    const captured = live;
    const outcome = await engine.runFullSensors({
      modelRoot,
      ...(captured && {
        document: captured.document,
        baseDocument: captured.baseDocument,
      }),
      signal,
      scopeRefs,
    });
    const report = captured
      ? { ...outcome.report, documentRevision: captured.revision }
      : outcome.report;
    if (
      !disposed &&
      !signal?.aborted &&
      sequence === runSequence &&
      captured === live
    ) {
      latestReport = report;
      transport.publishReport(report);
    }
    return { ...outcome, report };
  };

  const handleMcpRead = async (
    request: EvidenceMcpAppRequest,
    context: McpBridgeContext,
  ): Promise<EvidenceMcpAppResult | undefined> => {
    const turn =
      context.sessionToken !== undefined &&
      activeTurn?.sessionToken === context.sessionToken
        ? activeTurn
        : null;
    const signal = turn?.controller.signal;
    signal?.throwIfAborted();
    switch (request.method) {
      case 'get_app_state': {
        if (!context.sessionToken || !live) return;
        const report = latestReport;
        return {
          isRunning: true,
          activeProject: {
            rootPath: resolvedRoot,
            modelRoot,
            modelId: live.document.manifest.id,
            modelVersion: live.document.manifest.version,
            documentRevision: live.revision,
          },
          selection: (turn?.canvas ?? canvasContext).selection,
          whatIf: turn?.whatIf,
          sensorsSummary: report
            ? {
                blockCount: report.blockCount,
                warnCount: report.warnCount,
                decisionOwedCount: report.keyDataSummary.decisionOwedCount,
                isStageGateReady: report.isStageGateReady,
              }
            : null,
          mcp: { connections: 1, calls: 0 },
        } satisfies McpAppState;
      }
      case 'get_selected_entity': {
        if (!context.sessionToken || !live) return undefined;
        const selected = selectedEntityDetails(
          createDomainGraph(live.document),
          (turn?.canvas ?? canvasContext).selection,
        );
        if (!selected)
          throw new EvidenceMcpError(
            'NO_SELECTION',
            '画布上没有选中的业务对象。',
          );
        return selected;
      }
      case 'run_sensors': {
        const scope =
          typeof request.scope === 'string' ? [request.scope] : undefined;
        return { value: (await runSensors(scope, signal)).report };
      }
      case 'sync_api_projection':
      case 'get_api_diff': {
        if (request.method === 'sync_api_projection')
          await runSensors(undefined, signal);
        const current =
          live?.document ??
          (await readModelDirectory(openWorkspace(resolvedRoot).model))
            .document;
        const patches =
          request.method === 'get_api_diff' &&
          request.proposedPatches !== undefined
            ? JsonPatchSchema.parse(request.proposedPatches)
            : undefined;
        const outcome = await checkNativeApiSensor({
          currentDocument: patches
            ? applyModelPatches(current, patches)
            : current,
          baseDocument: patches ? current : live?.baseDocument,
        });
        return { value: outcome };
      }
      default:
        return undefined;
    }
  };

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
    const token = randomUUID();
    const mcpServers: AcpMcpServer[] = [];
    if (supportsMcpPassthrough) {
      if (!headlessEntry || !mcpEndpoint)
        throw new Error('桌面 MCP 工具入口不可用。');
      mcpServers.push({
        name: 'evidence-mcp',
        command: process.execPath,
        args: [headlessEntry, '--mcp-stdio'],
        env: [
          { name: 'ELECTRON_RUN_AS_NODE', value: '1' },
          { name: MCP_ENDPOINT_ENV, value: mcpEndpoint },
          { name: MCP_SESSION_TOKEN_ENV, value: token },
        ],
      });
    }
    const resumeKey =
      agentId === BUILTIN_AGENT_ID
        ? agentId
        : createHash('sha256')
            .update(
              compactCanonicalJson([
                agentId,
                launch.command,
                launch.args ?? [],
              ]),
            )
            .digest('hex');
    const resumeFile =
      sessionDirectory && path.join(sessionDirectory, `acp-${resumeKey}.json`);
    const previous =
      sessionIds.get(resumeKey) ??
      (resumeFile
        ? await readJson(resumeFile, sessionIdSchema, null).catch(() => null)
        : null);
    if (disposed || generation !== current || turn.controller.signal.aborted)
      throw new Error('访谈已取消。');
    const client = sessionFactory({
      cwd: resolvedRoot,
      launch,
      mcpServers,
      version,
      sessionId: previous ?? undefined,
      instructions: EVIDENCE_INSTRUCTIONS,
      preferSystemPromptOverride: agentId === BUILTIN_AGENT_ID,
      requestPermission: (request) => requestPermission(token, request),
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
    modelRoot,
    commitMcpPatch,
    requestSessionPatch,
    handleMcpRead,
    ownsToken: (token: string) =>
      !disposed && (session?.token === token || opening?.token === token),
    resolvePermission(requestId: string, outcome: AgentPermissionOutcome) {
      const finish = permissions.get(requestId);
      if (!finish) return false;
      finish(outcome);
      return true;
    },
    async prompt(
      text: string,
      focus?: AgentTurnFocus,
      expectedRevision?: number,
      committed: PatchTransaction[] = [],
      turnId: string = randomUUID(),
    ) {
      if (disposed) throw new Error('当前项目已关闭。');
      if (activeTurn) throw new Error('本轮访谈尚未结束。');
      if (expectedRevision !== undefined && live?.revision !== expectedRevision)
        throw new Error('画布修订版本已变化，请重试。');
      const graph = live && createDomainGraph(live.document);
      if (focus?.kind === 'what_if' && !graph)
        throw new Error('当前画布尚未同步，请重新选择推演步骤。');
      const whatIf =
        focus?.kind === 'what_if' && graph
          ? buildWhatIfFocusContext(graph, focus)
          : undefined;
      const selection = focus
        ? turnSelection(focus, canvasContext.selection)
        : canvasContext.selection;
      const canvas =
        selection === canvasContext.selection
          ? canvasContext
          : graph
            ? canvasContextFor(canvasContext.projectRoot, graph, selection)
            : {
                projectRoot: canvasContext.projectRoot,
                modelId: canvasContext.modelId,
                selection,
                selectedEntities: [],
              };
      const inquiryFocus =
        focus?.kind === 'entities' || focus?.kind === 'relationship'
          ? focus
          : undefined;
      const turn: Turn = {
        id: turnId,
        canvas,
        focusNodeId: focus ? primaryNodeIdOf(selection) : null,
        readOnly: inquiryFocus?.readOnly === true,
        whatIf,
        controller: new AbortController(),
        running: false,
        committed,
        approvedWrites: new Map(),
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
          ? `本轮任务：异常探问。以下上下文是当前画布的业务材料与本地假设判定。遵循异常探问流程，信息不足时继续追问；质疑原规则时核对业务依据，确认并授权后修订规则。确认触发条件及处置方式并获授权后，调用 record_breach_outcome，传入 requestRef 与 forkSource。\n${compactCanonicalJson(whatIf)}`
          : turn.readOnly
            ? '本轮任务：只读体检探问，不提交模型变更。'
            : inquiryFocus?.inquiry === 'trace'
              ? '本轮任务：选区澄清与权责确认。达成共识后可调用算子工具更新模型。'
              : '';
        const instructions =
          '在 Evidence 画布中问询和建模。通过 evidence-mcp 读取当前选区和领域模型，所有模型修改均使用 evidence-mcp 工具。禁止直接写入 .evidence/model。';
        turn.running = true;
        try {
          await active.client.prompt(
            `${prefix}${inquiry ? `${inquiry}\n` : ''}${instructions}\n\n${text}`,
          );
        } finally {
          turn.running = false;
          const id = active.client.getSessionId();
          if (id && sessionIds.get(active.agentId) !== id) {
            sessionIds.set(active.agentId, id);
            if (active.resumeFile)
              await writeJson(active.resumeFile, id).catch(() => undefined);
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
    runSensors,
    latestReport: () => latestReport,
    notifyModelChanged(input: LiveDeliveryInput) {
      validateLiveDeliveryInput(input);
      if (path.resolve(input.rootPath) !== resolvedRoot)
        throw new Error('模型不属于当前项目。');
      if (live && input.revision <= live.revision) return;
      if (activeTurn) throw new Error('AI 正在编辑模型，请等待本轮结束。');
      live = structuredClone({
        ...input,
        baseDocument: live?.baseDocument ?? input.baseDocument,
      });
      latestReport = null;
    },
    setCanvasContext(context: CanvasContext) {
      canvasContext = context;
    },
    getCanvasContext: () => canvasContext,
    resetModel,
    dispose() {
      disposed = true;
      ++runSequence;
      live = undefined;
      void resetModel().catch(() => undefined);
    },
  };
};

export type AgentRuntime = ReturnType<typeof createAgentRuntime>;
