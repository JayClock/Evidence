import { createReadStorySynthesizer } from '@evidence/agent/browser';
import { synthesizeReadStories } from '@evidence/api/delivery';
import {
  DomainFocusCanvas,
  LiveChainProvider,
} from '@evidence/desktop-feature-canvas';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, GitBranch, Sparkles } from 'lucide-react';
import { createModelSession, primaryNodeIdOf } from '@evidence/model-session';
import {
  projectBoundaryIndependence,
  alignStoryVariations,
  projectModelStories,
  variationExamples,
  rehearsalPrefixPrompt,
  type FlowPrefixProgress,
  type SensorIssue,
} from '@evidence/model-core';
import { useCanvasQuickMutations } from './editor/useCanvasQuickMutations';
import {
  isContextEntity,
  type Assumption,
  type DomainModelDocument,
} from '@evidence/schema';
import type { EvidenceProjectSummary } from '@evidence/desktop-contracts/projects';
import { WorkbenchSaveStatus } from '../components/WorkbenchSaveStatus';
import { CommandPalette } from '../components/command/CommandPalette';
import {
  DomainLedgerTable,
  downloadLedgerCsv,
  useEntityLedger,
} from '@evidence/desktop-feature-ledger';
import { FlowNavigatorRail } from '../components/layout/FlowNavigatorRail';
import {
  DomainBoundaryZoomView,
  VariationComparisonView,
  StepEngineeringXRay,
  type StoryReviewJump,
} from '@evidence/desktop-feature-story';
import {
  DeliverySheet,
  useDeliveryHub,
  type DeliveryTab,
} from '@evidence/desktop-feature-delivery';
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  Toaster,
  toast,
} from '@evidence/desktop-ui-kit';
import { useMcpBridge } from '../state/useMcpBridge';
import { useAiConfiguration } from '../state/AiConfiguration';
import { useEditorSession } from '../state/useEditorSession';
import { EditorCanvasStage } from './editor/EditorCanvasStage';
import { ChainStepDrawer } from './editor/ChainStepDrawer';
import type { RehearsalScope } from '@evidence/desktop-contracts/agentIpc';
import { StoryReviewStage } from './editor/StoryReviewStage';
import { WorkbenchTopBar } from './editor/WorkbenchTopBar';
import {
  buildTriage,
  nextTriageItem,
  type TriageItem,
} from './editor/triageItems';
import {
  indexFindingsByStep,
  modelHealthFindings,
  type HealthAction,
  type HealthFinding,
} from './editor/modelHealthFindings';
import { StoryFirstStage } from './editor/StoryFirstStage';
import { EditorAiComposer } from './editor/EditorAiComposer';
import { AgentSessionProvider } from '../state/AgentSessionState';
import { CompanionGraphPane } from './editor/CompanionGraphPane';
import { ChainDebugDrawer } from './editor/ChainDebugDrawer';
import { WorkbenchSplitter } from './editor/WorkbenchSplitters';
import { ProjectLoader } from './editor/ProjectLoader';
import { useCanvasNavigation } from './editor/useCanvasNavigation';
import { useEditorSurfaces } from './editor/useEditorSurfaces';
import { useEditorModeling } from './editor/useEditorModeling';
import { useEditorPlayback } from './editor/useEditorPlayback';
import { useEditorDiagnostics } from './editor/useEditorDiagnostics';
import { useWorkspaceCommands } from './editor/useWorkspaceCommands';

export const EditorScreen = ({ rootPath }: { rootPath: string }) => (
  <ProjectLoader key={rootPath} rootPath={rootPath}>
    {({ project, document, persistenceId, initialPrompt, startAiDraft }) => (
      <EditorWorkspace
        project={project}
        initialDocument={document}
        persistenceId={persistenceId}
        initialPrompt={initialPrompt}
        startAiDraft={startAiDraft}
      />
    )}
  </ProjectLoader>
);

interface EditorWorkspaceProps {
  project: EvidenceProjectSummary;
  initialDocument: DomainModelDocument;
  persistenceId?: string;
  initialPrompt?: string;
  startAiDraft?: boolean;
}

const EditorWorkspace = ({
  project,
  initialDocument,
  persistenceId,
  initialPrompt,
  startAiDraft,
}: EditorWorkspaceProps) => {
  const readPolicy = useRef<{ exposeTopLevelCollections?: boolean }>({});
  const [model] = useState(() =>
    createModelSession({
      maintainReads: createReadStorySynthesizer((document) =>
        synthesizeReadStories(document, readPolicy.current),
      ),
      document: initialDocument,
    }),
  );
  const ai = useAiConfiguration();
  useEffect(() => {
    let current = true;
    void window.evidenceAPI.settings
      .getWorkspace(project.rootPath)
      .then((result) => {
        if (current && result.success)
          readPolicy.current = result.data.config.delivery.hypermedia;
      })
      .catch(() => {
        /* Settings reports load failures and retains the last valid policy. */
      });
    return () => {
      current = false;
    };
  }, [project.rootPath, ai?.settingsRevision]);
  const setSettingsWorkspace = ai?.setWorkspace;
  useLayoutEffect(() => {
    setSettingsWorkspace?.({ rootPath: project.rootPath, name: project.name });
    return () => setSettingsWorkspace?.(null);
  }, [setSettingsWorkspace, project.rootPath, project.name]);
  const surfaces = useEditorSurfaces(model, window.evidenceAPI.settings);
  const {
    ledgerOpen,
    selectedFlowId,
    deliveryOpen: isDeliveryOpen,
    closeDelivery,
    showReview,
    showDelivery,
    workspaceRef,
    layout,
  } = surfaces;
  const session = useEditorSession(
    project,
    model,
    persistenceId,
    surfaces.collapsedContextIds,
  );
  const { state, flush, reloadFromDisk } = session;
  const terminalWorkObjectRefs = useMemo(
    () =>
      new Set(
        state.document.relationships.flatMap((edge) =>
          edge.kind === 'references' &&
          edge.flowKind === 'escalation' &&
          edge.terminalRemedyKind
            ? [edge.sourceRef]
            : [],
        ),
      ),
    [state.document.relationships],
  );
  const modeling = useEditorModeling(state, initialDocument, surfaces);
  const { liveModel, modelActionsBlocked } = modeling;
  const [assumptionConfirmations, setAssumptionConfirmations] = useState(0);
  const [deliveryTab, setDeliveryTab] = useState<DeliveryTab>('openapi');
  const [preflightInitiallyExpanded, setPreflightInitiallyExpanded] =
    useState(false);
  const [deliveryReadId, setDeliveryReadId] = useState<string>();
  const deliveryHandoff = useRef(false);
  const { contextKinds, contextLabels } = useMemo(() => {
    const contexts = state.document.entities.filter(isContextEntity);
    return {
      contextKinds: new Map(contexts.map(({ id, kind }) => [id, kind])),
      contextLabels: new Map(contexts.map(({ id, label }) => [id, label])),
    };
  }, [state.document.entities]);
  const playback = useEditorPlayback(
    state,
    surfaces,
    contextKinds,
    terminalWorkObjectRefs,
  );
  const { story } = playback;
  const [reviewJump, setReviewJump] = useState<StoryReviewJump>();
  const openReview = (
    jump: Omit<StoryReviewJump, 'nonce'>,
    stepId?: string,
  ) => {
    const { flowId } = jump;
    const flow = playback.localFlows.find((flow) => flow.flowId === flowId);
    const step =
      jump.sequence === undefined
        ? flow?.steps.find(
            (step) =>
              (!stepId ||
                (step.storyId === flowId && step.stepId === stepId)) &&
              (flow.journey || step.origin === 'local'),
          )
        : flow?.steps.find(({ sequence }) => sequence === jump.sequence);
    const sequence = jump.sequence ?? step?.sequence;
    surfaces.enterStoryReview(
      flowId,
      sequence,
      jump.target === 'engineering' ? 'engineering' : 'business',
    );
    if (step && jump.target !== 'engineering')
      navigation.focusNode(step.entityId);
    setReviewJump((current) => ({
      ...jump,
      sequence,
      nonce: (current?.nonce ?? 0) + 1,
    }));
  };
  const restoreCanvasFocus = (event: Event) => {
    event.preventDefault();
    if (!workspaceRef.current?.contains(document.activeElement))
      surfaces.returnToCanvas();
  };
  const openAssumption = (assumption: Assumption) => {
    const target = assumption.targetRefs[0];
    if (target)
      openReview(
        {
          target: 'assumption',
          flowId: target.storyId,
          assumptionId: assumption.id,
        },
        target.stepId,
      );
  };
  const triage = useMemo(
    () => buildTriage(state.document, playback.localFlows),
    [state.document, playback.localFlows],
  );
  const openTriageItem = ({ kind, id, flowId, sequence }: TriageItem) =>
    openReview({
      target: kind,
      flowId,
      sequence,
      ...(kind === 'assumption' ? { assumptionId: id } : { disputeId: id }),
    });
  const storyTriage = selectedFlowId
    ? triage.byFlow.get(selectedFlowId)
    : undefined;
  const nextInStory = storyTriage && nextTriageItem(storyTriage, reviewJump);
  const nextInInbox = nextTriageItem(triage.inbox, reviewJump);
  const navigatorWidth = layout.sidebarOpen
    ? `clamp(190px, ${layout.navigatorWidth}px, calc(100% - ${layout.companionGraphOpen ? 620 : 360}px))`
    : '0px';
  const companionWidth = layout.companionGraphOpen
    ? `clamp(260px, ${layout.companionWidth}px, min(56%, calc(100% - 360px - ${navigatorWidth})))`
    : '0px';
  const { journeys, structuralFlows } = useMemo(
    () => ({
      journeys: playback.localFlows.filter(({ journey }) => journey),
      structuralFlows: playback.localFlows.filter(
        ({ source }) => source === 'structural',
      ),
    }),
    [playback.localFlows],
  );

  const navigation = useCanvasNavigation(
    state,
    surfaces,
    playback.simulation,
    playback.localFlows,
    story.flows,
  );
  const quickMutate = useCanvasQuickMutations(
    state.session,
    !modelActionsBlocked,
  );
  const { revealOnGraph, focusNode, focusIssue, resolveIssueTarget } =
    navigation;
  const { sensors, diagnosticsStale, diagnostics, syncStatus, artifacts } =
    useEditorDiagnostics(state, liveModel.revision);
  useMcpBridge({
    session: state.session,
    getRevision: liveModel.getRevision,
    commitMcpPatch: liveModel.commitMcpPatch,
  });
  const { persistence } = state;
  const pendingPersistence = persistence.kind !== 'persisted';
  const externalConflict = persistence.kind === 'conflict';
  const delivery = useDeliveryHub(
    window.evidenceAPI.projects,
    project.rootPath,
    state.session,
    initialDocument,
    ai?.settingsRevision ?? 0,
  );
  const routeLabels = useMemo(() => {
    const labels = new Map<string, string>();
    for (const { entityRef, method, path } of delivery.analysis?.reviewRoutes ??
      [])
      if (!labels.has(entityRef))
        labels.set(entityRef, `${method.toUpperCase()} ${path}`);
    return labels;
  }, [delivery.analysis?.reviewRoutes]);
  const engineering = surfaces.canvasLens === 'engineering';
  const storyFlows = delivery.analysis?.storyFlows;
  const domain = surfaces.domainFocus;
  const boundary = useMemo(
    () => domain && projectBoundaryIndependence(state.graph, domain.contextRef),
    [state.graph, domain?.contextRef],
  );
  const comparison =
    surfaces.stageView.kind === 'variation_compare'
      ? surfaces.stageView
      : undefined;
  const comparisonBaseId = comparison?.baseStoryId ?? selectedFlowId;
  const examples = useMemo(
    () =>
      comparisonBaseId
        ? variationExamples(
            state.document,
            playback.localFlows,
            comparisonBaseId,
          )
        : [],
    [state.document, playback.localFlows, comparisonBaseId],
  );
  const variantId =
    examples.find(({ id }) => id === comparison?.variantStoryId)?.id ??
    examples[0]?.id;
  const base = useMemo(
    () =>
      comparison &&
      projectModelStories(state.document, {
        targetFlowId: comparison.baseStoryId,
      }).selected?.projection,
    [comparison?.baseStoryId, state.document],
  );
  const variant = useMemo(
    () =>
      comparison &&
      variantId &&
      projectModelStories(state.document, { targetFlowId: variantId }).selected
        ?.projection,
    [comparison?.baseStoryId, variantId, state.document],
  );
  const comparisonRows = useMemo(
    () =>
      base && variant
        ? alignStoryVariations(base, variant, state.document)
        : [],
    [base, variant, state.document],
  );
  const chainAction = engineering && (
    <Button size="xs" variant="outline" onClick={surfaces.openChainDebug}>
      <GitBranch aria-hidden="true" className="size-3.5" /> 链式联调
    </Button>
  );
  const domainStories = (state.document.domainStories ?? []).filter(
    (item) => item.contextRef === domain?.contextRef,
  );
  const lifecycle =
    domainStories.find((item) => item.id === domain?.domainStoryId) ??
    domainStories[0];
  const flowId = domain
    ? lifecycle?.id
    : storyFlows?.find(({ storyId }) => storyId === selectedFlowId)?.storyId;
  const storyReadiness = delivery.analysis?.storyReadiness;
  const activeStory = playback.localFlows.find(
    ({ flowId }) => flowId === selectedFlowId,
  );
  const activeWork =
    activeStory?.steps.find(
      ({ sequence }) => sequence === surfaces.activeFlowStep,
    ) ??
    activeStory?.steps.find(
      ({ origin }) => activeStory.journey || origin === 'local',
    );
  const domainStep =
    lifecycle?.steps.find(
      ({ id }) => domain?.stepRef === lifecycle.id + '#' + id,
    ) ?? lifecycle?.steps[0];
  const domainStepRef =
    lifecycle && domainStep ? lifecycle.id + '#' + domainStep.id : undefined;
  const chainTarget = domain
    ? lifecycle && domainStep && domainStepRef
      ? {
          ref: domainStepRef,
          entityId: domainStep.entityRef,
          sequence: lifecycle.steps.indexOf(domainStep) + 1,
        }
      : undefined
    : activeWork;

  const flowProgress = useMemo(() => {
    const progress = new Map<string, FlowPrefixProgress>();
    for (const { flowId, prefixProgress } of playback.localFlows) {
      if (prefixProgress) progress.set(flowId, prefixProgress);
    }
    if (!delivery.stale) {
      for (const item of storyReadiness ?? []) {
        progress.set(item.storyId, {
          compiledCount: item.compiledPrefixLength,
          totalCount: item.totalSteps,
          frontierStepSequence: item.frontierStepSequence,
          frontierCategory: item.frontierCategory,
          modelingReadyPrefixLength: item.modelingReadyPrefixLength,
        });
      }
    }
    return progress;
  }, [delivery.stale, playback.localFlows, storyReadiness]);
  const frontierFlowIds = useMemo(
    () =>
      new Set(
        [...flowProgress]
          .filter(([, progress]) => progress.frontierStepSequence !== undefined)
          .map(([id]) => id),
      ),
    [flowProgress],
  );
  const activeReadiness = storyReadiness?.find(
    ({ storyId }) => storyId === flowId,
  );
  // Legacy previews without readiness can still start a bound story. A real
  // readiness report set (even an empty one) must confirm the prefix.
  const hasExecutablePrefix =
    !!lifecycle ||
    storyReadiness === undefined ||
    (activeReadiness?.compiledPrefixLength ?? 0) > 0;
  const chainEnabled =
    engineering && surfaces.chainDebugOpen && !delivery.stale;
  const chainRequest = useMemo(
    () =>
      flowId && hasExecutablePrefix
        ? {
            rootPath: project.rootPath,
            document: state.document,
            flowId,
          }
        : undefined,
    [project.rootPath, state.document, flowId, hasExecutablePrefix],
  );
  const deliverySync =
    !delivery.stale && delivery.analysis?.savedDelivery
      ? delivery.analysis.savedDelivery
      : syncStatus;
  const entityLedger = useEntityLedger(
    state.graph,
    diagnosticsStale ? null : diagnostics,
    ledgerOpen,
    delivery.analysis?.reviewRoutes,
  );
  const generateScenario = (storyId: string | null) => {
    const story = state.document.stories.find(({ id }) => id === storyId);
    const prompt = story
      ? `请以所选验收场景「${story.title}」（故事 ID ${story.id}）为依据，核对异常处置和负向边界。业务违约用 upsert_stories 的 forkFrom 续写完整补偿；纯技术拒收由验收层派生，CEL 门槛反例用 mutate_rules 写入 counterexamples 并引用故事步骤，不要写进领域故事。`
      : '请根据当前模型的核心合同与履约对，核对端到端主流程所需的当事人、请求、确认与因果步骤。为已确认的业务流程用 upsert_stories 的 fulfillment 条目 提交完整故事，填写唯一 id、title、type: "story"、kind: "primary"、合同 primaryContextRef 和 steps，使其可投影为 HTTP / Bruno 验收用例。';
    closeDelivery();
    showReview();
    void modeling.dispatchIntent({
      focus: { kind: 'canvas' },
      prompt,
      sketch: false,
    });
  };

  const findings = useMemo(
    () =>
      modelHealthFindings({
        graph: state.graph,
        validation: state.validation,
        analysis: delivery.stale ? null : delivery.analysis,
        sensorIssues: diagnosticsStale ? [] : (sensors.report?.issues ?? []),
        sync: deliverySync,
        acceptance: artifacts?.acceptance,
        active: modeling.hardening.active,
        failures: modeling.hardening.failures,
      }),
    [
      state.graph,
      state.validation,
      delivery.stale,
      delivery.analysis,
      diagnosticsStale,
      sensors.report,
      deliverySync,
      artifacts?.acceptance,
      modeling.hardening.active,
      modeling.hardening.failures,
    ],
  );
  const findingsByStep = useMemo(
    () => indexFindingsByStep(findings, playback.localFlows),
    [findings, playback.localFlows],
  );
  const blockers = findings.filter(({ blocking }) => blocking);
  const checking =
    sensors.loading || delivery.loading || !!modeling.hardening.active;
  const checkAgain = () => {
    if (checking) return;
    modeling.hardening.retry();
    void sensors.refresh();
    delivery.refresh?.();
  };
  const { commands, commandTargets, paletteOpen, setPaletteOpen } =
    useWorkspaceCommands(
      session,
      surfaces,
      modeling,
      navigation.requestZoom,
      checkAgain,
      checking,
      nextInInbox ? () => openTriageItem(nextInInbox) : undefined,
    );
  const tellAi = (findings: readonly HealthFinding[], bulk = false) => {
    const first = findings[0];
    if (modelActionsBlocked || !first) return;
    const targets = findings.map((item) =>
      [
        item.label,
        item.prompt,
        item.routeIds?.length && `路由 ${item.routeIds.join('、')}`,
        item.ruleId && `规则 ID ${item.ruleId}`,
        item.story &&
          `定位 ${item.story.ownerId ?? item.story.flowId}#${item.story.stepId}`,
      ]
        .filter(Boolean)
        .join('。'),
    );
    const prompt =
      !bulk && first.repair === 'example'
        ? '核对所选步骤对应的业务凭证、路由和因果引用，补齐模拟演练单据，保留已确认口径。'
        : !bulk && first.repair === 'inquiry'
          ? '先复核当前模型，再用业务问题请我澄清。'
          : '请复核并修复以下交付阻断。业务事实不足时登记待确认口径，修复后运行 run_sensors。';
    void modeling.dispatchIntent({
      focus:
        !bulk && first.entityId
          ? { kind: 'entities', nodeIds: [first.entityId] }
          : { kind: 'canvas' },
      prompt: `${prompt}\n${targets.map((target) => `- ${target}`).join('\n')}`,
      ...(!bulk && first.repair === 'inquiry'
        ? { readOnly: true }
        : { sketch: false }),
    });
  };
  const focusEngineeringEntity = (entityId: string, stepOnly = false) => {
    const target =
      activeStory?.source === 'authored'
        ? activeWork?.entityId === entityId
          ? activeWork
          : activeStory.steps.find((step) => step.entityId === entityId)
        : undefined;
    const related = playback.entityToStories.get(entityId)?.[0];
    const flowId = target ? selectedFlowId : related?.flowId;
    if (!flowId && stepOnly) return false;
    surfaces.setChainDebugOpen(false);
    if (flowId) {
      openReview({
        target: 'engineering',
        flowId,
        sequence: target?.sequence ?? related?.sequence,
      });
    } else {
      surfaces.exitStageView();
      surfaces.showEngineering();
      revealOnGraph(entityId);
    }
    return true;
  };
  const openCanvasIssues = (issues: readonly SensorIssue[]) => {
    if (!issues.length) return;
    for (const issue of issues) {
      const finding = findings.find(({ id }) => id === issue.issueId);
      const target = resolveIssueTarget(issue);
      const entityId =
        finding?.entityId ?? (target?.kind === 'node' ? target.id : undefined);
      if (entityId && focusEngineeringEntity(entityId, true)) return;
    }
    setPreflightInitiallyExpanded(true);
    setDeliveryTab('openapi');
    showDelivery();
  };
  const openCentralContract = () => {
    surfaces.setChainDebugOpen(false);
    if (domain) {
      if (!lifecycle || !domainStep || !domainStepRef) return;
      surfaces.selectDomainStep(
        lifecycle.id,
        domainStep.entityRef,
        domainStepRef,
      );
      requestAnimationFrame(() => {
        const card = Array.from(
          workspaceRef.current?.querySelectorAll<HTMLElement>(
            '[data-domain-step]',
          ) ?? [],
        ).find(({ dataset }) => dataset.domainStep === domainStepRef);
        const contract = card?.querySelector<HTMLElement>(
          '[data-engineering-contract]',
        );
        contract?.focus({ preventScroll: true });
        contract?.scrollIntoView?.({ block: 'nearest' });
      });
    } else if (selectedFlowId && activeWork) {
      openReview({
        target: 'engineering',
        flowId: selectedFlowId,
        sequence: activeWork.sequence,
      });
    }
  };
  const closeDeliveryForAction = () => {
    if (!isDeliveryOpen) return;
    deliveryHandoff.current = true;
    closeDelivery();
  };
  const handleHealthAction = (action: HealthAction, item: HealthFinding) => {
    if (action === 'restore') {
      const analysis = delivery.stale ? null : delivery.analysis;
      if (
        !analysis ||
        !item.routeIds?.length ||
        delivery.loading ||
        pendingPersistence ||
        externalConflict
      )
        return;
      closeDeliveryForAction();
      void modeling.dispatchIntent({
        focus: item.entityId
          ? { kind: 'entities', nodeIds: [item.entityId] }
          : { kind: 'canvas' },
        prompt: `请为 ${item.routeIds.join('、')} 补齐可执行的故事和前置步骤，并检查交付结果。`,
        sketch: false,
      });
    } else if (action === 'locate') {
      closeDeliveryForAction();
      surfaces.setChainDebugOpen(false);
      if (item.story) {
        openReview(
          {
            target: 'engineering',
            flowId: item.story.flowId,
            sequence: item.story.sequence,
          },
          item.story.stepId,
        );
      } else {
        const target = item.sensor && resolveIssueTarget(item.sensor);
        if (target?.kind === 'node') focusEngineeringEntity(target.id);
        else if (target && item.sensor) {
          surfaces.exitStageView();
          surfaces.showEngineering();
          layout.openCompanionGraph();
          focusIssue(item.sensor);
        } else if (item.entityId) focusEngineeringEntity(item.entityId);
      }
    } else if (item.repair === 'simulate' && item.entityId) {
      closeDeliveryForAction();
      if (story.openAtEntityExample(item.entityId)) surfaces.openWhatIf();
    } else if (item.repair === 'retry') {
      checkAgain();
    } else {
      closeDeliveryForAction();
      tellAi([item]);
    }
  };

  return (
    <LiveChainProvider
      api={window.evidenceAPI.chainDebug}
      graph={state.graph}
      enabled={chainEnabled}
      request={chainEnabled ? chainRequest : undefined}
      network={delivery.analysis?.preview.network}
      activeFlowStep={surfaces.activeFlowStep}
      focusEntity={(id, ref) => {
        surfaces.openChainDebug();
        if (domain && lifecycle) {
          surfaces.selectDomainStep(lifecycle.id, id, ref);
          return;
        }
        const step = activeStory?.steps.find((step) => step.ref === ref);
        if (step) surfaces.selectFlowStep(step.sequence);
        focusNode(id);
      }}
    >
      <div
        ref={workspaceRef}
        tabIndex={-1}
        className="flex h-full flex-col bg-background focus:outline-none"
      >
        <WorkbenchTopBar
          state={state}
          surfaces={surfaces}
          healthBlocks={blockers.length}
          deliveryReady={
            !!delivery.analysis &&
            !delivery.stale &&
            !delivery.error &&
            !pendingPersistence &&
            !externalConflict &&
            triage.inbox.length === 0
          }
          assumptionConfirmations={assumptionConfirmations}
          saveStatus={
            <WorkbenchSaveStatus
              persistence={persistence}
              reloadError={state.reloadError}
              onReload={() => void reloadFromDisk()}
              onRetryPersistence={() => void flush()}
            />
          }
          deliveryProgress={
            story.projection?.prefixProgress?.totalCount
              ? `${story.projection.prefixProgress.compiledCount}/${story.projection.prefixProgress.totalCount}`
              : undefined
          }
          checking={checking}
          modelActionsBlocked={modelActionsBlocked}
          openCommands={() => setPaletteOpen(true)}
        />
        <div
          data-region="workspace-stage"
          className="relative isolate grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)]"
          style={{
            gridTemplateColumns: `${navigatorWidth} minmax(360px, 1fr) ${companionWidth}`,
          }}
        >
          <div
            id="flow-navigator"
            data-workbench-pane=""
            data-state={layout.sidebarOpen ? 'open' : 'closed'}
            inert={!layout.sidebarOpen}
            aria-hidden={!layout.sidebarOpen || undefined}
            className="col-start-1 row-start-1 min-h-0 min-w-0 overflow-clip"
          >
            <FlowNavigatorRail
              flowProgress={flowProgress}
              terminalWorkObjectRefs={terminalWorkObjectRefs}
              coverage={storyFlows}
              frontierFlowIds={frontierFlowIds}
              stories={state.document.stories}
              journeys={journeys}
              contextLabels={contextLabels}
              contextKinds={contextKinds}
              domainStories={state.document.domainStories}
              readStories={state.document.readStories}
              onOpenReadStory={(id) => {
                setDeliveryReadId(id);
                setDeliveryTab('openapi');
                showDelivery();
              }}
              activeDomainRef={domain?.contextRef}
              activeDomainStoryId={domain?.domainStoryId}
              onOpenDomain={surfaces.openDomain}
              structuralFlows={structuralFlows}
              activeJourneyActs={
                story.projection?.journey ? story.projection.acts : undefined
              }
              activeActKey={story.activeAct?.actKey}
              reviewScenes={
                story.projection?.flowId === selectedFlowId
                  ? story.projection.scenes
                  : undefined
              }
              hardening={modeling.hardening.active}
              triageItems={triage.inbox}
              activeStep={surfaces.activeFlowStep}
              onSelectTriageItem={openTriageItem}
              selectedStoryId={selectedFlowId}
              onSelectFlow={playback.selectFlow}
              onSelectStep={playback.chooseStep}
              onPreviewStep={surfaces.setPreviewFlowStep}
            />
          </div>
          {layout.sidebarOpen && (
            <WorkbenchSplitter
              side="navigator"
              width={layout.navigatorWidth}
              onResize={layout.setNavigatorWidth}
            />
          )}
          <StoryFirstStage
            composer={
              <AgentSessionProvider
                rootPath={state.rootPath}
                running={modeling.agent.running}
              >
                <EditorAiComposer
                  state={state}
                  surfaces={surfaces}
                  modeling={modeling}
                  navigation={navigation}
                  playback={playback}
                  initialPrompt={initialPrompt}
                  startAiDraft={startAiDraft}
                />
              </AgentSessionProvider>
            }
          >
            {domain && boundary && (
              <DomainBoundaryZoomView
                title={
                  contextLabels.get(domain.contextRef) ?? domain.contextRef
                }
                parentTitle={story.projection?.storyTitle}
                boundary={boundary}
                stories={domainStories}
                activeRef={domainStepRef}
                label={(id) => state.graph.getEntity(id)?.label ?? id}
                onBack={surfaces.exitDomain}
                onSelectStep={(item, step) =>
                  surfaces.selectDomainStep(
                    item.id,
                    step.entityRef,
                    `${item.id}#${step.id}`,
                  )
                }
                renderEngineering={
                  engineering
                    ? (item, step, sequence) => {
                        const method = {
                          create: 'POST',
                          read: 'GET',
                          update: 'PATCH',
                          replace: 'PUT',
                          delete: 'DELETE',
                        }[step.operation];
                        const route =
                          (!delivery.stale &&
                            delivery.analysis?.candidateRoutes.find(
                              (route) =>
                                route.entityRef === step.entityRef &&
                                route.method === method &&
                                (step.operation !== 'read' ||
                                  route.responseShape === 'item') &&
                                route.activatedByStories.includes(item.id),
                            )) ||
                          undefined;
                        const ref = item.id + '#' + step.id;
                        return (
                          <StepEngineeringXRay
                            scene={{
                              storyId: item.id,
                              stepId: step.id,
                              stepIndex: sequence,
                              activity: {
                                workObject: { entityId: step.entityRef },
                              },
                            }}
                            graph={state.graph}
                            expanded={domainStepRef === ref}
                            binding={
                              route && { route, selectedForExport: true }
                            }
                            onOpenChainDebug={() => {
                              surfaces.selectDomainStep(
                                item.id,
                                step.entityRef,
                                ref,
                              );
                              surfaces.openChainDebug();
                            }}
                          />
                        );
                      }
                    : undefined
                }
                actions={chainAction}
              />
            )}
            {comparison && base && (
              <VariationComparisonView
                key={`${comparison.baseStoryId}:${variantId ?? ''}`}
                baseTitle={base.storyTitle}
                examples={examples}
                variantId={variantId}
                rows={comparisonRows}
                busy={modelActionsBlocked}
                onBack={surfaces.exitStageView}
                onSelect={(id) =>
                  surfaces.openVariationComparison(comparison.baseStoryId, id)
                }
                onDecide={
                  ai?.aiConfigured === false
                    ? undefined
                    : (variationKind) => {
                        const storyId =
                          state.document.journeys.find(
                            ({ id }) => id === comparison.baseStoryId,
                          )?.rootStoryId ?? comparison.baseStoryId;
                        return modeling.dispatchIntent({
                          focus: {
                            kind: 'canvas',
                            reviewRequest: {
                              kind: 'variation',
                              storyId,
                              variationKind,
                              comparisonFlowId: variantId,
                            },
                          },
                          prompt:
                            variationKind === 'pre_contract'
                              ? '请按已选例子抽离签约前渠道，保留共用签约和履约。'
                              : '请按已选例子建立可替换履约方式，以确认凭据角色反转依赖。',
                          sketch: false,
                        });
                      }
                }
              />
            )}
            <div hidden={!!domain || !!comparison} className="h-full min-h-0">
              <StoryReviewStage
                state={state}
                surfaces={surfaces}
                modeling={modeling}
                story={story}
                analysis={!delivery.stale ? delivery.analysis : null}
                quickMutate={quickMutate}
                onOpenChainDebug={(sequence) => {
                  surfaces.selectFlowStep(sequence);
                  surfaces.openChainDebug();
                }}
                stageActions={
                  <>
                    {selectedFlowId &&
                      story.projection?.source === 'authored' && (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            surfaces.openVariationComparison(selectedFlowId);
                          }}
                        >
                          <ArrowLeftRight
                            aria-hidden="true"
                            className="size-3.5"
                          />{' '}
                          对比变化点
                        </Button>
                      )}
                    {chainAction}
                  </>
                }
                reviewJump={reviewJump}
                nextTriage={nextInStory}
                stepFindings={
                  selectedFlowId
                    ? findingsByStep.get(selectedFlowId)
                    : undefined
                }
                onRepairFinding={(finding) =>
                  handleHealthAction('repair', finding)
                }
                checking={
                  sensors.loading ||
                  delivery.loading ||
                  !!modeling.hardening.active
                }
                triageCount={storyTriage?.length ?? 0}
                onSelectTriageItem={openTriageItem}
                onAssumptionConfirmed={() =>
                  setAssumptionConfirmations((count) => count + 1)
                }
                revealOnGraph={revealOnGraph}
                onOpenPrerequisite={(storyId, stepId) => {
                  const step = playback.localFlows
                    .find(({ flowId }) => flowId === storyId)
                    ?.steps.find(
                      (candidate) =>
                        candidate.origin === 'local' &&
                        candidate.stepId === stepId,
                    );
                  if (step)
                    playback.navigateStory(storyId, step.sequence, '前置事实');
                }}
              />
            </div>
          </StoryFirstStage>
          {layout.companionGraphOpen && (
            <WorkbenchSplitter
              side="companion"
              width={layout.companionWidth}
              onResize={layout.setCompanionWidth}
            />
          )}
          <CompanionGraphPane
            open={layout.companionGraphOpen}
            onOpenLedger={surfaces.openLedger}
          >
            {liveModel.error !== null && (
              <p
                role="alert"
                className="absolute inset-x-3 top-2 z-20 rounded border border-border bg-surface p-2 text-xs text-destructive"
              >
                实时诊断同步失败：{liveModel.error}
              </p>
            )}
            <div className="h-full min-h-0">
              <EditorCanvasStage
                domainFocus={
                  domain && (
                    <DomainFocusCanvas
                      graph={state.graph}
                      contextRef={domain.contextRef}
                      selection={primaryNodeIdOf(state.selection)}
                      routes={delivery.analysis?.candidateRoutes}
                      onExit={surfaces.exitDomain}
                      onSelect={state.session.select}
                      onDelivery={showDelivery}
                      engineering={engineering}
                      onToggleLens={surfaces.toggleCanvasLens}
                    />
                  )
                }
                state={state}
                surfaces={surfaces}
                navigation={navigation}
                modeling={modeling}
                playback={playback}
                diagnostics={diagnostics}
                onOpenIssues={openCanvasIssues}
                quickMutate={quickMutate}
                routeLabels={routeLabels}
              />
            </div>
          </CompanionGraphPane>
        </div>
        <ChainDebugDrawer
          open={
            engineering &&
            surfaces.chainDebugOpen &&
            !isDeliveryOpen &&
            !ledgerOpen
          }
          onOpenChange={surfaces.setChainDebugOpen}
          onCloseAutoFocus={restoreCanvasFocus}
        >
          <ChainStepDrawer
            analysis={delivery.stale ? null : delivery.analysis}
            flowId={flowId}
            target={chainTarget}
            domain={!!domain}
            story={story}
            entityLabel={(id) => state.graph.getEntity(id)?.label ?? id}
            chooseFlow={playback.selectFlow}
            onJumpToStep={surfaces.selectFlowStep}
            onOpenCentralContract={
              chainTarget ? openCentralContract : undefined
            }
            onGenerateScenario={
              modelActionsBlocked
                ? undefined
                : () => generateScenario(selectedFlowId)
            }
            onRehearsalPrefix={
              modelActionsBlocked
                ? undefined
                : (scope: RehearsalScope) => {
                    void modeling.dispatchIntent({
                      focus: { kind: 'canvas' },
                      prompt: rehearsalPrefixPrompt(
                        scope.flowId,
                        scope.fromStep,
                        scope.toStep,
                      ),
                      rehearsal: scope,
                      sketch: false,
                    });
                  }
            }
            deliveryError={delivery.error}
          />
        </ChainDebugDrawer>
        <DeliverySheet
          open={isDeliveryOpen}
          onOpenChange={surfaces.setDeliveryOpen}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            setDeliveryReadId(undefined);
            setPreflightInitiallyExpanded(false);
            if (!deliveryHandoff.current) restoreCanvasFocus(event);
            deliveryHandoff.current = false;
          }}
          tab={deliveryTab}
          onTabChange={setDeliveryTab}
          hub={delivery}
          onGenerateStory={
            modelActionsBlocked
              ? undefined
              : (entityId, capability) => {
                  closeDelivery();
                  void modeling.dispatchIntent({
                    focus: { kind: 'entities', nodeIds: [entityId] },
                    prompt: `请为「${capability}」补充一条可执行的故事。查阅操作请创建独立 read_story，写操作请使用业务或领域故事，复用已有前置步骤并运行 run_sensors。`,
                    sketch: false,
                  });
                }
          }
          initialStoryId={deliveryReadId ?? selectedFlowId}
          sync={deliverySync}
          acceptance={artifacts?.acceptance ?? null}
          findings={findings}
          checking={checking}
          onCheck={checkAgain}
          onHealthAction={handleHealthAction}
          preflightInitiallyExpanded={preflightInitiallyExpanded}
          busy={modelActionsBlocked}
          canLocate={(finding) =>
            !!finding.story ||
            (!!finding.sensor && resolveIssueTarget(finding.sensor) !== null) ||
            (!!finding.entityId && state.layout.nodeById.has(finding.entityId))
          }
          canRestore={
            !delivery.loading &&
            !delivery.stale &&
            !pendingPersistence &&
            !externalConflict
          }
          onRepairBlockers={
            !blockers.length
              ? undefined
              : () => {
                  closeDeliveryForAction();
                  tellAi(blockers, true);
                }
          }
          pendingPersistence={pendingPersistence}
          externalChange={externalConflict}
          onJumpToAssumption={({ storyId, stepId, sequence, assumptionId }) => {
            deliveryHandoff.current = true;
            const assumption = state.document.assumptions?.find(
              ({ id }) => id === assumptionId,
            );
            const refs = assumption?.targetRefs ?? [];
            const binding = storyFlows
              ?.find((flow) => flow.storyId === storyId)
              ?.steps.find((step) => step.sequence === sequence);
            const owningStoryId = binding?.storyId ?? storyId;
            const exact = refs.some(
              (ref) =>
                ref.storyId === owningStoryId &&
                (ref.stepId === undefined || ref.stepId === stepId),
            );
            if (assumption && !exact) openAssumption(assumption);
            else
              openReview(
                {
                  target: assumption ? 'assumption' : 'step',
                  flowId: storyId,
                  sequence,
                  assumptionId,
                },
                stepId,
              );
          }}
          onFocusEntity={(entityRef, lens) => {
            closeDelivery();
            if (lens === 'engineering') focusEngineeringEntity(entityRef);
            else {
              showReview();
              focusNode(entityRef);
            }
          }}
          onDebugFlow={(id, entityRef, sequence) => {
            closeDelivery();
            playback.selectFlow(id, sequence);
            surfaces.openChainDebug();
            focusNode(entityRef);
          }}
          renderScenarioAction={(storyId) => (
            <Button
              type="button"
              variant="outline"
              disabled={modelActionsBlocked}
              onClick={() => generateScenario(storyId)}
            >
              <Sparkles
                aria-hidden="true"
                className="size-3.5"
                data-icon="inline-start"
              />
              AI 生成验收场景
            </Button>
          )}
        />{' '}
        <Dialog
          open={ledgerOpen}
          onOpenChange={(open) => {
            if (!open) surfaces.closeLedger();
          }}
        >
          <DialogContent
            data-workbench-ledger=""
            className="flex h-[min(80vh,720px)] max-w-[min(94vw,1120px)] flex-col"
            onCloseAutoFocus={restoreCanvasFocus}
          >
            <div className="border-b border-border px-4 pt-3.5 pb-2 pr-12">
              <div className="flex items-center justify-between gap-2">
                <DialogTitle>实体总台账</DialogTitle>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={!entityLedger.rows.length}
                  onClick={() => {
                    try {
                      downloadLedgerCsv(state.project.name, entityLedger.rows);
                    } catch {
                      toast.error('无法导出总台账 CSV');
                    }
                  }}
                >
                  导出 CSV
                </Button>
              </div>
              <DialogDescription className="sr-only">
                查看实体、诊断和对应接口
              </DialogDescription>
            </div>
            <div className="min-h-0 flex-1">
              <DomainLedgerTable
                ledger={entityLedger}
                selectedNodeId={primaryNodeIdOf(state.selection)}
                onRevealOnGraph={revealOnGraph}
              />
            </div>
          </DialogContent>
        </Dialog>
        <CommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          commands={commands}
          targets={commandTargets}
          onFocusTarget={revealOnGraph}
        />
        <Toaster />
      </div>
    </LiveChainProvider>
  );
};
