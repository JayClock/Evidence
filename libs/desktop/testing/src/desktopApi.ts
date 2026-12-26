import {
  BUILTIN_AGENT_ID,
  type AiConfigStatus,
} from '@evidence/desktop-contracts/aiConfig';
import {
  createModelSession,
  analyzeStoryDeleteImpact,
  prepareCommittedTransaction,
  type ExternalOperatorSource,
  type OperatorCommand,
  type ModelPatchRequest,
  type CommittedOperatorTransaction,
} from '@evidence/model-session';
import {
  DEFAULT_WORKSPACE_CONFIG,
  WORKSPACE_ACCEPTANCE_LIMITS,
} from '@evidence/delivery-contracts';
import type { DomainModelDocument } from '@evidence/schema';
import { liveDeliveryPreview } from './liveDelivery';
import {
  buildDeterministicWhatIfTriggers,
  evaluateWhatIfTrigger,
} from '@evidence/fulfillment';
import {
  previewJourneyStep,
  createDomainGraph,
  createStoryIndex,
  projectModelStories,
  type FlowScenarioTrace,
} from '@evidence/model-core';
import {
  unconfiguredAgentSessionState,
  type AgentEventPayload,
  type AgentTurnIdentity,
  type AgentSessionState,
  type SetAgentConfigOptionInput,
  type AgentPromptInput,
  type CanvasContextRegistration,
  type SensorReport,
  type SensorReportPayload,
} from '@evidence/desktop-contracts/agentIpc';
import type { ArtifactStatus } from '@evidence/desktop-contracts/delivery';
import type { EvidenceDesktopApi } from '@evidence/desktop-contracts/ipc';
import type {
  AppPreferencesSnapshot,
  WorkspaceSettingsSnapshot,
} from '@evidence/desktop-contracts/settings';
import type {
  McpRendererRequest,
  McpRendererResponse,
  McpStatus,
} from '@evidence/desktop-contracts/mcpIpc';
import type {
  CreateProjectDialogResult,
  CreateProjectInput,
  CreateProjectResult,
  DeliveryPreview,
  EvidenceProjectSummary,
  OpenProjectResult,
  PersistenceStatus,
  ProjectTemplateMeta,
} from '@evidence/desktop-contracts/projects';

type PatchCommittedPayload = {
  transaction: CommittedOperatorTransaction & { turnId: string };
};
type LivePersistenceInput = {
  persistenceId: string;
  revision: number;
  document: DomainModelDocument;
};
type LiveModelInput = {
  rootPath: string;
  editorId: string;
  revision: number;
  document: DomainModelDocument;
  baseDocument: DomainModelDocument;
};
export const aiConfigStatus = (
  overrides: Partial<AiConfigStatus> = {},
): AiConfigStatus => ({
  isConfigured: true,
  builtinConfigured: true,
  activeAgentId: BUILTIN_AGENT_ID,
  agents: [
    {
      id: BUILTIN_AGENT_ID,
      name: '内置 Pi',
      kind: 'builtin',
      source: 'builtin',
      runnable: true,
      supportsMcpPassthrough: true,
    },
  ],
  registry: { state: 'ready', fetchedAt: null, agentCount: 0 },
  activeProviderId: 'deepseek',
  activeModelId: 'deepseek-chat',
  activeModelName: 'DeepSeek Chat',
  thinkingLevel: 'off',
  availableModels: [],
  providerCredentials: [],
  customEndpoints: [],
  credentialsPersisted: true,
  ...overrides,
});

export const projectSummary = (
  overrides: Partial<EvidenceProjectSummary> = {},
): EvidenceProjectSummary => ({
  rootPath: '/models/procurement',
  modelDirectory: '/models/procurement/.evidence/model',
  name: '商品采购（Product Procurement）',
  modelId: 'product-procurement',
  entityCount: 12,
  relationshipCount: 8,
  ruleCount: 3,
  lastOpenedAt: '2026-11-11T08:00:00.000Z',
  ...overrides,
});

/** Starter cards the dashboard fetches; the counts mirror the main process. */
export const defaultTemplates = (): readonly ProjectTemplateMeta[] => [
  {
    id: 'blank',
    name: '空白模型',
    description:
      '只有 model.json 的空源树，适合已经想清楚业务边界的建模者从零开始。',
    entityCount: 0,
    relationshipCount: 0,
    ruleCount: 0,
  },
  {
    id: 'procurement',
    archetypeId: 'goods-procurement',
    name: '公对公商品采购履约',
    description:
      '询价与报价、采购协议，加上发货、支付、开票三组履约项与对应凭证。',
    entityCount: 22,
    relationshipCount: 15,
    ruleCount: 3,
  },
  {
    id: 'subscription',
    archetypeId: 'content-subscription',
    name: '专栏订阅与断更补偿',
    description: '订阅付款与内容访问两组履约项，断更退款作为违约触发项。',
    entityCount: 24,
    relationshipCount: 14,
    ruleCount: 4,
  },
  {
    id: 'service_blueprint',
    name: '服务蓝图起点',
    description: '把服务蓝图的阶段与活动落成一条最小链路。',
    entityCount: 17,
    relationshipCount: 10,
    ruleCount: 1,
  },
];

export const commandPatch = (
  baseline: DomainModelDocument,
  command: OperatorCommand,
  rationale: string = command.operator,
): ModelPatchRequest => ({
  operator: command.operator,
  rationale,
  command,
  baseline,
});

export const healthyReport = (
  overrides: Partial<SensorReport> = {},
): SensorReport => ({
  timestamp: '2026-11-11T08:00:00.000Z',
  passed: true,
  blockCount: 0,
  warnCount: 0,
  infoCount: 0,
  issues: [],
  keyDataSummary: {
    totalItems: 12,
    resolvedCount: 12,
    decisionOwedCount: 0,
    unresolvedItems: [],
  },
  isStageGateReady: false,
  unavailableSensors: [],
  ...overrides,
});

/** Test hooks for the agent surface; nothing here touches real IPC. */
export interface AgentMockController {
  emitSessionState: (state: AgentSessionState) => void;
  /** Streams one agent event to every renderer subscriber. */
  emitEvent: (
    event: AgentEventPayload['event'],
    turn: AgentTurnIdentity,
  ) => void;
  /** Streams one sensor verdict to every renderer subscriber. */
  emitReport: (report: SensorReport) => void;
  /** Publishes a new snapshot from the simulated server. */
  commitPatch: (
    patch: ModelPatchRequest,
    focusNodeId?: string,
    turnId?: string,
  ) => PatchCommittedPayload;
  liveModel: () => LiveModelInput | undefined;
  /** Canvas selections the renderer published. */
  canvasContexts: CanvasContextRegistration[];
}

/** Test hooks for the MCP bridge; nothing here touches a real socket. */
export interface McpMockController {
  /** Main asks the renderer to answer one tool call. */
  request: (request: McpRendererRequest) => void;
  requestWrite: (patch: ModelPatchRequest) => void;
  /** Answers the renderer sent back, in order. */
  responses: McpRendererResponse[];
  /** Broadcasts a bridge status to the renderer. */
  emitStatus: (status: McpStatus) => void;
  /** Toggles screenshot mode the way the main process does. */
  setCaptureMode: (active: boolean) => void;
  captureModes: boolean[];
  setStatus: (status: McpStatus) => void;
}

export interface DesktopApiMock extends EvidenceDesktopApi {
  calls: {
    open: string[];
    openExample: string[];
    persistence: LivePersistenceInput[];
    flushPersistence: string[];
    openEditorWindow: string[];
    importedSource: string[];
    showOpenDialog: number;
    showCreateDialog: number;
    create: CreateProjectInput[];
    prompt: AgentPromptInput[];
    warmSession: string[];
    setConfigOption: SetAgentConfigOptionInput[];
    abort: string[];
    triggerSensors: string[];
    modelChanged: string[];
    deliveryLivePreview: string[];
  };
  disconnectRuntime: () => void;
  setReloadResult: (result: OpenProjectResult) => void;
  emitArtifactStatus: (event: ArtifactStatus) => void;
  emitPersistenceStatus: (
    event: Omit<PersistenceStatus, 'seq'> & { seq?: number; error?: string },
  ) => void;
  agentMock: AgentMockController;
  mcpMock: McpMockController;
}

/**
 * Installs a scripted `window.evidenceAPI` for renderer tests and returns the
 * call log, so component tests never touch Electron IPC.
 */
export const installDesktopApi = ({
  projects = [],
  openResult = {
    success: true,
    project: projectSummary(),
    document: { manifest: {} } as never,
    issues: [],
  },
  dialogResult = { success: false, canceled: true } as const,
  createDialogResult = { success: false, canceled: true } as const,
  createResult = {
    success: true,
    project: projectSummary(),
    document: { manifest: {} } as never,
  },
  templates = defaultTemplates(),
  sensorReport = healthyReport(),
  storySource,
  deliveryPreviewResult = {
    success: false,
    error: '测试没有配置交付预览。',
  } as const,
}: {
  projects?: readonly EvidenceProjectSummary[];
  openResult?: OpenProjectResult;
  dialogResult?: Awaited<
    ReturnType<EvidenceDesktopApi['projects']['showOpenDialog']>
  >;
  createDialogResult?: CreateProjectDialogResult;
  createResult?: CreateProjectResult;
  templates?: readonly ProjectTemplateMeta[];
  sensorReport?: SensorReport;
  storySource?: () => {
    document: DomainModelDocument;
    flows?: readonly FlowScenarioTrace[];
  };
  deliveryPreviewResult?:
    | { success: true; preview: DeliveryPreview }
    | { success: false; error: string };
} = {}): DesktopApiMock => {
  const calls: DesktopApiMock['calls'] = {
    open: [],
    openExample: [],
    persistence: [],
    flushPersistence: [],
    openEditorWindow: [],
    importedSource: [],
    showOpenDialog: 0,
    showCreateDialog: 0,
    create: [],
    prompt: [],
    warmSession: [],
    setConfigOption: [],
    abort: [],
    triggerSensors: [],
    modelChanged: [],
    deliveryLivePreview: [],
  };

  const rootPath =
    openResult.success === true
      ? openResult.project.rootPath
      : '/models/procurement';

  const sessionListeners = new Set<(state: AgentSessionState) => void>();
  const sessionStates = new Map<string, AgentSessionState>();
  const sessionStateFor = (root: string) =>
    sessionStates.get(root) ?? unconfiguredAgentSessionState(root);
  const eventListeners = new Set<(payload: AgentEventPayload) => void>();
  const reportListeners = new Set<(payload: SensorReportPayload) => void>();
  const artifactListeners = new Set<(status: ArtifactStatus) => void>();
  const persistenceListeners = new Set<(status: PersistenceStatus) => void>();
  let persistenceSeq = 0;
  const emitPersistenceStatus: DesktopApiMock['emitPersistenceStatus'] = (
    status,
  ) => {
    const seq = status.seq ?? ++persistenceSeq;
    persistenceSeq = Math.max(persistenceSeq, seq);
    for (const listener of persistenceListeners)
      listener({ ...status, seq } as PersistenceStatus);
  };
  let live: LiveModelInput | undefined;
  let reloadResult: OpenProjectResult | undefined;
  const runtimeListeners = new Set<(event: unknown) => void>();
  let model: ReturnType<typeof createModelSession>;
  function readStorySource() {
    const source = storySource?.() ?? live;
    if (!source) throw Error('SESSION_CLOSED');
    return source;
  }
  function storyStep(flowId: string, stepRef: string) {
    const source = readStorySource();
    const { document } = source;
    const flow =
      'flows' in source
        ? source.flows?.find((candidate) => candidate.flowId === flowId)
        : undefined;
    if (!flow)
      return { document, ...createStoryIndex(document).step(flowId, stepRef) };
    const step = flow.steps.find(({ ref }) => ref === stepRef);
    if (!step) throw Error('STEP_NOT_FOUND');
    return { document, flow, step };
  }
  function snapshot() {
    if (!live) throw Error('SESSION_CLOSED');
    const checkpoints = model.getCheckpoints();
    const currentCheckpointId = checkpoints.findLast(
      (cp) => cp.afterDocument === model.getDocument(),
    )?.turnId;
    return {
      revision: live.revision,
      seq: live.revision,
      flows: createStoryIndex(live.document).flows,
      persistedRevision: live.revision,
      sourceDigest: 'test',
      document: live.document,
      canUndo: model.canUndo(),
      canRedo: model.canRedo(),
      checkpoints,
      currentCheckpointId,
    };
  }
  function applied() {
    if (!live) throw Error('SESSION_CLOSED');
    const revision = ++live.revision,
      sessionId = live.editorId;
    live.document = model.getDocument();
    calls.modelChanged.push(rootPath);
    calls.persistence.push({
      persistenceId: sessionId,
      revision,
      document: live.document,
    });
    for (const listener of runtimeListeners)
      listener({ type: 'applied', revision, seq: revision, sessionId });
    emitPersistenceStatus({
      persistenceId: sessionId,
      revision,
      kind: 'persisted',
    });
  }
  let nextPatchId = 0;
  const canvasContexts: CanvasContextRegistration[] = [];
  let latest: SensorReport | null = null;

  const mcpRequestListeners = new Set<(request: McpRendererRequest) => void>();
  const mcpStatusListeners = new Set<(status: McpStatus) => void>();
  const mcpCaptureListeners = new Set<(active: boolean) => void>();
  const mcpResponses: McpRendererResponse[] = [];
  const captureModes: boolean[] = [];
  let mcpStatus: McpStatus = {
    listening: true,
    endpoint: '/tmp/evidence-mcp-test.sock',
    connections: 0,
    calls: 0,
    registeredClients: [],
    error: null,
  };

  const mcpMock: McpMockController = {
    request: (request) => {
      for (const listener of mcpRequestListeners) {
        listener(request);
      }
    },
    requestWrite(request) {
      commitPatch(request, 'mcp');
    },
    responses: mcpResponses,
    emitStatus: (next) => {
      mcpStatus = next;

      for (const listener of mcpStatusListeners) {
        listener(next);
      }
    },
    setCaptureMode: (active) => {
      captureModes.push(active);

      for (const listener of mcpCaptureListeners) {
        listener(active);
      }
    },
    captureModes,
    setStatus: (next) => {
      mcpStatus = next;
    },
  };

  const commitPatch = (
    request: ModelPatchRequest,
    source: ExternalOperatorSource,
    focusNodeId?: string,
    turnId: string = crypto.randomUUID(),
  ): PatchCommittedPayload | null => {
    if (!live) throw new Error('No live model');
    const prepared = prepareCommittedTransaction(
      live.document,
      request,
      source,
    );
    if (!prepared.transaction) return null;
    const transaction = {
      ...prepared.transaction,
      id: `tx-${++nextPatchId}`,
      turnId,
      baseRevision: live.revision,
      revision: live.revision + 1,
      ...(focusNodeId === undefined ? {} : { focusNodeId }),
    };
    model.applyCommittedTurn([transaction], { turnId, focusNodeId });
    applied();
    return { transaction };
  };

  const agentMock: AgentMockController = {
    emitSessionState: (state) => {
      sessionStates.set(state.rootPath, state);
      for (const listener of sessionListeners) listener(state);
    },
    emitEvent: (event, { rootPath, persistenceId, turnId }) => {
      for (const listener of eventListeners) {
        listener({ rootPath, persistenceId, turnId, event });
      }
    },
    emitReport: (report) => {
      latest = report;
      if (!live?.editorId) return;
      for (const listener of reportListeners) {
        listener({
          rootPath: live.rootPath,
          persistenceId: live.editorId,
          report,
        });
      }
    },
    liveModel: () => live,
    commitPatch: (
      request,
      focusNodeId,
      turnId = calls.prompt.at(-1)?.turnId,
    ) => {
      const payload = commitPatch(request, 'agent', focusNodeId, turnId);
      if (!payload) throw new Error('Expected a model change');
      return payload;
    },
    canvasContexts,
  };

  let workspaceSettings: WorkspaceSettingsSnapshot = {
    revision: 'initial',
    acceptanceLimits: WORKSPACE_ACCEPTANCE_LIMITS,
    config: structuredClone(DEFAULT_WORKSPACE_CONFIG),
  };
  let preferences: AppPreferencesSnapshot = {
    preferences: {
      canvasLens: 'business',
      autoUpdate: true,
      theme: 'light',
      defaultProjectsDir: '/Users/user/Documents/EvidenceProjects',
      reopenLastProject: false,
      closeDashboardOnOpen: true,
    },
    homeDirectory: '/Users/user',
    autoUpdateDisabledByEnvironment: false,
  };
  let lensPersisted = false;
  let maximized = false;
  const preferenceListeners = new Set<
    (snapshot: AppPreferencesSnapshot) => void
  >();
  const noChain = async () => {
    throw new Error('No chain session installed in test');
  };
  const api: DesktopApiMock = {
    chainDebug: {
      startSession: noChain,
      invoke: noChain,
      resetSession: noChain,
      stopSession: async () => undefined,
    },
    calls,
    agentMock,
    mcpMock,
    emitPersistenceStatus,
    disconnectRuntime: () => {
      for (const listener of runtimeListeners)
        listener({ type: 'disconnected', sessionId: live?.editorId });
    },
    setReloadResult: (result) => {
      reloadResult = result;
    },
    emitArtifactStatus: (event) => {
      for (const listener of artifactListeners) listener(event);
    },
    aiConfig: {
      getStatus: async () => aiConfigStatus(),
      reload: async () => api.aiConfig.getStatus(),
      saveProviderKey: async () => api.aiConfig.getStatus(),
      saveCustomEndpoint: async () => api.aiConfig.getStatus(),
      deleteCustomEndpoint: async () => api.aiConfig.getStatus(),
      selectAgent: async () => api.aiConfig.getStatus(),
      testAgentHandshake: async () => ({ success: true, latencyMs: 1 }),
      selectModel: async () => api.aiConfig.getStatus(),
      testConnection: async () => ({ success: true, latencyMs: 1 }),
      refreshRegistry: async () => api.aiConfig.getStatus(),
      openAgentRepository: async () => undefined,
      onChanged: () => () => undefined,
    },
    settings: {
      getWorkspace: async () => ({ success: true, data: workspaceSettings }),
      updateWorkspace: async ({ config }) => {
        workspaceSettings = {
          ...workspaceSettings,
          config,
          revision: `${workspaceSettings.revision}-saved`,
        };
        return { success: true, data: workspaceSettings };
      },
      getAppPreferences: async (legacy) => {
        if (legacy && !lensPersisted) {
          preferences = {
            ...preferences,
            preferences: { ...preferences.preferences, canvasLens: legacy },
          };
          lensPersisted = true;
        }
        return { success: true, data: preferences };
      },
      updateAppPreferences: async (patch) => {
        lensPersisted ||= patch.canvasLens !== undefined;
        preferences = {
          ...preferences,
          preferences: { ...preferences.preferences, ...patch },
        };
        for (const listener of preferenceListeners) listener(preferences);
        return { success: true, data: preferences };
      },
      onAppPreferencesChanged: (listener) => {
        preferenceListeners.add(listener);
        return () => preferenceListeners.delete(listener);
      },
    },
    projects: {
      showOpenDialog: async () => {
        calls.showOpenDialog += 1;

        return dialogResult;
      },
      showCreateDialog: async () => {
        calls.showCreateDialog += 1;

        return createDialogResult;
      },
      create: async (input) => {
        calls.create.push(input);

        return createResult;
      },
      startDraft: async ({ initialPrompt }) => {
        if (!createResult.success) return createResult;
        const result = {
          success: true,
          project: projectSummary({ rootPath: '/drafts/fixture', draft: true }),
          document: createResult.document,
        } as const;
        calls.openEditorWindow.push(result.project.rootPath);
        calls.importedSource.push(initialPrompt);
        return result;
      },
      saveDraft: async () => ({ success: false, canceled: true }),
      listTemplates: async () => ({ success: true, templates }),
      openExample: async (archetypeId) => {
        calls.openExample.push(archetypeId);
      },
      open: async (rootPath, reload) => {
        calls.open.push(rootPath);
        const replacement = reload ? reloadResult : undefined;
        const result = replacement ?? openResult;
        if (!result.success || !result.document.entities) return result;
        const persistenceId = result.persistenceId ?? 'editor';
        if (!live || replacement) {
          model = createModelSession({ document: result.document });
          live = {
            rootPath,
            editorId: persistenceId,
            revision: 0,
            document: result.document,
            baseDocument: result.document,
          };
          calls.modelChanged.push(rootPath);
        }
        return {
          ...result,
          project: { ...result.project, rootPath },
          persistenceId,
          snapshot: {
            ...snapshot(),
            sessionId: persistenceId,
            sourceDigest: result.sourceDigest ?? 'test',
          },
        };
      },
      onRuntimeEvent(listener) {
        runtimeListeners.add(listener);
        return () => runtimeListeners.delete(listener);
      },
      async request(sessionId, method, params = {}) {
        if (!live || live.editorId !== sessionId) throw Error('SESSION_CLOSED');
        if (method === 'story.deleteImpact')
          return {
            revision: live.revision,
            data: analyzeStoryDeleteImpact(
              live.document,
              String(params.storyId),
              params,
            ),
          };
        if (method === 'workspace.flush') {
          calls.flushPersistence.push(sessionId);
          return {
            sessionId,
            revision: live.revision,
            persistedRevision: live.revision,
            sourceDigest: 'test',
            readOnly: false,
          };
        }
        if (method === 'workspace.snapshot')
          return { sessionId, revision: live.revision, data: snapshot() };
        const { expectedRevision, operationId, ...command } = params;
        if (live.revision !== expectedRevision)
          throw Error('REVISION_CONFLICT');
        const before = model.getDocument();
        switch (method) {
          case 'model.apply':
            model.dispatch(command as OperatorCommand);
            break;
          case 'model.undo':
            model.undo();
            break;
          case 'model.redo':
            model.redo();
            break;
          case 'checkpoint.restore':
            model.restoreCheckpoint(
              String(params.checkpointId),
              params.position === 'after' ? 'after' : 'before',
            );
            break;
          default:
            throw Error('UNKNOWN_METHOD');
        }
        if (model.getDocument() !== before) applied();
        return { sessionId, revision: live.revision, operationId };
      },
      inspectDisk: async (rootPath) => {
        const disk = reloadResult ?? openResult;
        return disk.success
          ? {
              success: true,
              rootPath,
              document: disk.document,
              sourceDigest: disk.sourceDigest ?? 'test',
            }
          : disk;
      },
      readPersistenceStatus: async () => null,
      onPersistenceStatus: (listener) => {
        persistenceListeners.add(listener);
        return () => {
          persistenceListeners.delete(listener);
        };
      },
      listRecent: async () => ({ success: true, projects }),
      removeRecent: async () => ({ success: true }),
      revealInFinder: async () => undefined,
      resolveDefaultPath: async (name) => {
        const baseDir = preferences.preferences.defaultProjectsDir;
        return { rootPath: baseDir + '/' + name, baseDir };
      },
      openEditorWindow: async (rootPath, initialPrompt) => {
        calls.openEditorWindow.push(rootPath);
        if (initialPrompt !== undefined)
          calls.importedSource.push(initialPrompt);
      },

      openDocumentation: async () => ({
        success: false,
        error: '未找到完整的已发布离线 API 文档。',
      }),
      deliveryLivePreview: async (input) => {
        calls.deliveryLivePreview.push(input.rootPath);
        return deliveryPreviewResult.success
          ? {
              success: true,
              analysis: liveDeliveryPreview(
                input.revision,
                deliveryPreviewResult.preview,
              ),
            }
          : {
              success: false,
              revision: input.revision,
              error: deliveryPreviewResult.error,
            };
      },
      readArtifactStatus: async () => null,
      onArtifactStatus: (listener) => {
        artifactListeners.add(listener);
        return () => {
          artifactListeners.delete(listener);
        };
      },
    },
    agent: {
      discardReviewPreview: async () => undefined,
      getSessionState: async ({ rootPath }) => sessionStateFor(rootPath),
      warmSession: async ({ rootPath }) => {
        calls.warmSession.push(rootPath);
        return sessionStateFor(rootPath);
      },
      setConfigOption: async (input) => {
        calls.setConfigOption.push(input);
        const state = sessionStateFor(input.rootPath);
        const option = state.configOptions.find(
          ({ id }) => id === input.configId,
        );
        const { value } = input;
        if (
          state.phase !== 'ready' ||
          !option ||
          typeof option.currentValue !== typeof value
        )
          return { success: false, error: 'No matching session option', state };
        const next = {
          ...state,
          configOptions: state.configOptions.map((entry) => {
            if (entry !== option) return entry;
            if (entry.type === 'boolean' && typeof value === 'boolean')
              return { ...entry, currentValue: value };
            if (entry.type === 'select' && typeof value === 'string')
              return { ...entry, currentValue: value };
            return entry;
          }),
        };
        agentMock.emitSessionState(next);
        return { success: true, state: next };
      },
      onSessionStateChanged: (listener) => {
        sessionListeners.add(listener);
        return () => sessionListeners.delete(listener);
      },
      prompt: async (input) => {
        calls.prompt.push(input);

        return { success: true };
      },
      abort: async ({ rootPath }) => {
        calls.abort.push(rootPath);

        return { success: true };
      },
      triggerSensors: async ({ rootPath }) => {
        calls.triggerSensors.push(rootPath);
        latest = sensorReport;

        return sensorReport;
      },
      latestReport: async () => latest,
      publishCanvasContext: async (input) => {
        canvasContexts.push(input);
      },
      onEvent: (listener) => {
        eventListeners.add(listener);

        return () => eventListeners.delete(listener);
      },
      onReport: (listener) => {
        reportListeners.add(listener);

        return () => reportListeners.delete(listener);
      },
    },
    mcp: {
      getStatus: async () => mcpStatus,
      onStatus: (listener) => {
        mcpStatusListeners.add(listener);

        return () => mcpStatusListeners.delete(listener);
      },
      onRequest: (listener) => {
        mcpRequestListeners.add(listener);

        return () => mcpRequestListeners.delete(listener);
      },
      respond: (response) => {
        mcpResponses.push(response);
      },
      onCaptureMode: (listener) => {
        mcpCaptureListeners.add(listener);

        return () => mcpCaptureListeners.delete(listener);
      },
    },
    story: {
      async compare({ checkpointId, flowId, variantId }) {
        const { document } = readStorySource();
        const project = (doc: typeof document, targetFlowId: string) =>
          projectModelStories(doc, { targetFlowId }).selected?.projection;
        if (variantId)
          return {
            before: project(document, flowId),
            after: project(document, variantId),
          };
        const cp = model
          .getCheckpoints()
          .find((c) => c.turnId === checkpointId);
        return cp
          ? {
              before: project(cp.beforeDocument, flowId),
              after: project(cp.afterDocument, flowId),
            }
          : {};
      },
      async reviewChanges() {
        return {
          contract: {
            kind: 'unavailable',
            message: '此工作区没有已发布的 OpenAPI 契约。',
          },
        };
      },
      async step({ flowId, stepRef }) {
        const { document, flow, step } = storyStep(flowId, stepRef);
        return {
          preview: previewJourneyStep(document, flow, step),
          triggers: buildDeterministicWhatIfTriggers(
            createDomainGraph(document),
            flow,
            step,
          ),
        };
      },
      async simulate({ flowId, stepRef, triggerId }) {
        const { document, flow, step } = storyStep(flowId, stepRef);
        const graph = createDomainGraph(document);
        const trigger = buildDeterministicWhatIfTriggers(
          graph,
          flow,
          step,
        ).find((t) => t.id === triggerId);
        if (!trigger) throw Error('TRIGGER_NOT_FOUND');
        return {
          evaluation: evaluateWhatIfTrigger(graph, flow, step, trigger),
        };
      },
      counterexamples: async () => [],
      saveCounterexample: async () => {
        throw Error('BUSINESS_COUNTEREXAMPLES_UNAVAILABLE');
      },
      runCounterexamples: async () => [],
      read: async ({ flowId }) =>
        createStoryIndex(readStorySource().document).read(flowId),
    },
    system: {
      platform: 'darwin',
      toggleWindowMaximize: async () => {
        maximized = !maximized;
        return maximized;
      },
      getPathForFile: () => '',
    },
  };

  Object.defineProperty(window, 'evidenceAPI', {
    value: api,
    configurable: true,
    writable: true,
  });

  return api;
};

declare global {
  interface Window {
    evidenceAPI: EvidenceDesktopApi;
  }
}

export function editorClientForTest(
  session: ReturnType<typeof createModelSession>,
): import('@evidence/model-session').EditorClient {
  let revision = 0;
  session.subscribe((event) => {
    if (event.type === 'document-changed') revision++;
  });
  return {
    ...session,
    revision: () => revision,
    deleteImpact: async (id, options) =>
      analyzeStoryDeleteImpact(session.getDocument(), id, options),
    requestEdit: async (command, options) => {
      if (options && options.expectedRevision !== revision)
        throw Error('REVISION_CONFLICT');
      const before = session.getDocument();
      session.dispatch(command);
      return before !== session.getDocument();
    },
    undo: async () => session.undo(),
    redo: async () => session.redo(),
    restoreCheckpoint: async (...args) => session.restoreCheckpoint(...args),
  };
}
