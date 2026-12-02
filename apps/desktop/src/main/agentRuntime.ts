import { randomUUID } from 'node:crypto';
import type { LiveDeliveryInput } from '@evidence-poc/desktop-contracts/delivery';
import {
  canvasContextFor,
  matchesCanvasFocus,
  type AgentTurnFocus,
  type McpWriteSettlement,
  type PatchTransaction,
} from '@evidence-poc/desktop-contracts/agentIpc';
import {
  createDomainGraph,
  primaryNodeIdOf,
  prepareCommittedTransaction,
  type ExternalOperatorSource,
  type ModelSelection,
} from '@evidence-poc/evidence-model-core';
import { validateLiveDeliveryInput } from './deliveryProjection';
import path from 'node:path';

import {
  buildWhatIfFocusContext,
  TOOL_NAMES,
  createEvidenceAgentSession,
  createEvidenceToolsExtension,
  type AgentStreamEvent,
  type CanvasContext,
  type EvidenceAgentSession,
  type EvidenceAgentSessionOptions,
  type EvidenceModelOptions,
  type ModelPatchRequest,
  type ModelPatchResult,
  type WhatIfFocusContext,
} from '@evidence-poc/evidence-agent';
import { compactCanonicalJson } from '@evidence-poc/evidence-schema';
import {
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

/** How the runtime reaches the renderer without importing Electron. */
export interface AgentRuntimeTransport {
  publishEvent: (event: AgentStreamEvent) => void;
  publishReport: (report: SensorReport) => void;
  publishPatch: (transaction: PatchTransaction) => void;
}

export interface AgentRuntimeOptions {
  /** Absolute project root that owns `.evidence/`. */
  rootPath: string;
  transport: AgentRuntimeTransport;
  sensors?: Pick<SensorsEngine, 'runFullSensors' | 'checkStageGate'>;
  sessionFactory?: (
    options: EvidenceAgentSessionOptions,
  ) => EvidenceAgentSession;
  sessionDirectory?: string;
  /** Transcript the session continues, when the project already has one. */
  sessionFile?: string | null;
  getModelOptions?: () => Promise<EvidenceModelOptions>;
}

export interface AgentRuntime {
  readonly rootPath: string;
  readonly modelRoot: string;
  prompt: (
    text: string,
    focus?: AgentTurnFocus,
    expectedRevision?: number,
    committed?: PatchTransaction[],
    turnId?: string,
  ) => Promise<void>;
  commitMcpPatch: (
    request: ModelPatchRequest,
    expectedRevision: number,
  ) => McpWriteSettlement;
  steer: (text: string) => Promise<'handled' | 'queued'>;
  abort: () => Promise<void>;
  /** Explicit sensor run, returning the verdict the caller awaits. */
  runSensors: (scopeRefs?: readonly string[]) => Promise<SensorOutcome>;
  latestReport: () => SensorReport | null;
  /** Updates the conversation mirror; only the persistence pipeline generates on disk. */
  notifyModelChanged: (input: LiveDeliveryInput) => void;
  /** Records what the canvas shows so tools can read the selection. */
  setCanvasContext: (context: CanvasContext) => void;
  getCanvasContext: () => CanvasContext;
  getSession: () => EvidenceAgentSession | null;
  resetModel: () => Promise<void>;
  dispose: () => void;
}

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

/**
 * One Pi conversation, one sensor engine and one model source tree.
 *
 * Sessions start lazily. The main process commits agent edits; the renderer
 * replays the published transactions in its local undo history.
 */
export const createAgentRuntime = ({
  rootPath,
  transport,
  sensors,
  sessionFactory = createEvidenceAgentSession,
  sessionDirectory,
  sessionFile,
  getModelOptions,
}: AgentRuntimeOptions): AgentRuntime => {
  const resolvedRoot = path.resolve(rootPath);
  const { model: modelRoot, evidence: projectDirectory } =
    workspacePaths(resolvedRoot);
  // The sensors carry their checks and schemas, so one engine per project needs
  // no install directory: it reads the model and decides.
  const engine = sensors ?? createSensorsEngine();

  let live: LiveDeliveryInput | undefined;
  let runSequence = 0;
  let disposed = false;
  let session: EvidenceAgentSession | null = null;
  let latestReport: SensorReport | null = null;
  let canvasContext: CanvasContext = {
    projectRoot: projectDirectory,
    selection: { kind: 'none' },
    selectedEntities: [],
  };

  let activeTurn: {
    id: string;
    canvas: CanvasContext;
    focusNodeId: string | null;
    readOnly: boolean;
    whatIf?: WhatIfFocusContext;
    cancelled: boolean;
    committed: PatchTransaction[];
  } | null = null;

  const commitPatch = (
    request: ModelPatchRequest,
    source: ExternalOperatorSource,
  ): McpWriteSettlement => {
    if (!live)
      return { success: false, error: '当前画布尚未同步，未提交模型变更。' };
    try {
      const prepared = prepareCommittedTransaction(
        live.document,
        request,
        source,
      );
      if (!prepared.transaction)
        return { success: true, appliedCommands: [], createdIds: [] };
      const transaction: PatchTransaction = {
        ...prepared.transaction,
        id: randomUUID(),
        turnId: activeTurn?.id ?? randomUUID(),
        baseRevision: live.revision,
        revision: live.revision + 1,
        ...(activeTurn?.focusNodeId != null
          ? { focusNodeId: activeTurn.focusNodeId }
          : {}),
      };
      live = {
        ...live,
        revision: transaction.revision,
        document: prepared.document,
      };
      latestReport = null;
      activeTurn?.committed.push(transaction);
      // A missed notification must not turn a committed write into a failed tool call.
      try {
        transport.publishPatch(transaction);
      } catch {
        /* replay on prompt settlement */
      }
      return {
        success: true,
        appliedCommands: [transaction.operator],
        createdIds: transaction.createdIds,
        transaction,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '模型补丁提交失败。',
      };
    }
  };

  const commitAgentPatch = (
    request: ModelPatchRequest,
    generation: number,
  ): ModelPatchResult => {
    if (
      disposed ||
      generation !== modelGeneration ||
      !activeTurn ||
      activeTurn.cancelled
    )
      return { success: false, error: '访谈已结束，未提交模型变更。' };
    if (activeTurn.readOnly)
      return { success: false, error: '体检探问只读，未提交模型变更。' };
    const { transaction: _transaction, ...result } = commitPatch(
      request,
      'agent',
    );
    return result;
  };

  const runSensors = async (
    scopeRefs?: readonly string[],
    signal?: AbortSignal,
  ): Promise<SensorOutcome> => {
    const sequence = ++runSequence;
    const captured = live;
    const outcome = await engine.runFullSensors({
      modelRoot,
      ...(captured === undefined
        ? {}
        : { document: captured.document, baseDocument: captured.baseDocument }),
      ...(signal === undefined ? {} : { signal }),
      ...(scopeRefs === undefined ? {} : { scopeRefs }),
    });
    const report =
      captured === undefined
        ? outcome.report
        : { ...outcome.report, documentRevision: captured.revision };
    if (!disposed && sequence === runSequence && captured === live) {
      latestReport = report;
      transport.publishReport(report);
    }
    return { ...outcome, report };
  };

  /**
   * Reads the latest mirrored canvas document, including unsaved patches.
   * Headless callers without a live registration fall back to the saved model.
   */
  const loadDocument = async () =>
    live?.document ??
    (await readModelDirectory(openWorkspace(resolvedRoot).model)).document;

  let starting: Promise<EvidenceAgentSession> | null = null;
  let modelGeneration = 0;

  const ensureSession = async (): Promise<EvidenceAgentSession> => {
    if (session !== null) {
      return session;
    }

    const pending = (starting ??= startSession());
    try {
      return await pending;
    } finally {
      if (starting === pending) starting = null;
    }
  };

  const startSession = async (): Promise<EvidenceAgentSession> => {
    const generation = modelGeneration;
    const modelOptions = await getModelOptions?.();
    if (disposed || generation !== modelGeneration)
      throw new Error('模型配置已变化，请重试。');
    const created = sessionFactory({
      ...modelOptions,
      projectRoot: projectDirectory,
      ...(sessionDirectory === undefined ? {} : { sessionDirectory }),
      ...(sessionFile === undefined || sessionFile === null
        ? {}
        : { sessionFile }),
      customTools: [],
      tools: Object.values(TOOL_NAMES),
      extensionFactories: [
        createEvidenceToolsExtension({
          modelRoot,
          runSensors: async ({ scope, signal }) =>
            (
              await runSensors(
                scope === undefined ? undefined : [scope],
                signal,
              )
            ).report,
          loadBaseDocument: async () => live?.baseDocument,
          refreshApi: async () => {
            await runSensors();
          },
          applyModelPatch: async (patch) => commitAgentPatch(patch, generation),
          getCanvasContext: async () => activeTurn?.canvas ?? canvasContext,
          getWhatIfContext: () => activeTurn?.whatIf,
          loadDocument,
        }),
      ],
    });

    created.subscribe(transport.publishEvent);
    try {
      await created.start();
      if (disposed || generation !== modelGeneration)
        throw new Error('模型配置已变化，请重试。');
      session = created;
      return created;
    } catch (error) {
      await created.dispose();
      throw error;
    }
  };

  return {
    rootPath: resolvedRoot,
    modelRoot,
    commitMcpPatch: (request, expectedRevision) => {
      if (activeTurn)
        return { success: false, error: 'AI 正在编辑模型，请等待本轮结束。' };
      if (disposed || !live || live.revision !== expectedRevision)
        return { success: false, error: '画布修订版本已变化，请重试。' };
      return commitPatch(request, 'mcp');
    },
    prompt: async (
      text,
      focus,
      expectedRevision,
      committed = [],
      turnId: string = randomUUID(),
    ) => {
      if (activeTurn !== null) throw new Error('本轮访谈尚未结束。');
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
      const turn = {
        id: turnId,
        canvas,
        focusNodeId: focus ? primaryNodeIdOf(selection) : null,
        readOnly: inquiryFocus?.readOnly === true,
        whatIf,
        cancelled: false,
        committed,
      };
      activeTurn = turn;
      try {
        const active = await ensureSession();
        if (turn.cancelled) throw new Error('访谈已取消。');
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
        await active.prompt(
          prefix + (inquiry === '' ? '' : `${inquiry}\n`) + text,
        );
      } finally {
        if (activeTurn === turn) activeTurn = null;
      }
    },
    steer: async (text) => {
      if (session === null) {
        throw new Error('还没有正在进行的访谈，无法插话。');
      }

      return session.steer(text);
    },
    abort: async () => {
      if (activeTurn) activeTurn.cancelled = true;
      if (session !== null) {
        await session.abort();
      }
    },
    runSensors,
    latestReport: () => latestReport,
    notifyModelChanged: (input) => {
      validateLiveDeliveryInput(input);
      if (path.resolve(input.rootPath) !== resolvedRoot)
        throw new Error('模型不属于当前项目。');
      if (live !== undefined && input.revision <= live.revision) return;
      if (activeTurn) throw new Error('AI 正在编辑模型，请等待本轮结束。');
      live = structuredClone({
        ...input,
        baseDocument: live?.baseDocument ?? input.baseDocument,
      });
      latestReport = null;
    },
    setCanvasContext: (context) => {
      canvasContext = context;
    },
    getCanvasContext: () => canvasContext,
    getSession: () => session,
    resetModel: async () => {
      if (activeTurn) activeTurn.cancelled = true;
      ++modelGeneration;
      const previous = session;
      if (previous) sessionFile = previous.getSessionFile() ?? sessionFile;
      session = null;
      starting = null;
      try {
        await previous?.abort();
      } finally {
        await previous?.dispose();
      }
    },
    dispose: () => {
      disposed = true;
      ++runSequence;
      live = undefined;
      void Promise.resolve(session?.dispose()).catch(console.error);
      session = null;
      starting = null;
    },
  };
};

/** Tool names the desktop expects the extension to register. */
export const EXPECTED_TOOL_NAMES = Object.values(TOOL_NAMES);
