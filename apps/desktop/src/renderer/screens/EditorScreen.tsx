import { buildStoryToolGroups, readStoryTools } from './editor/storyToolGroups';
import { type GlossaryOrigin, type ToolSource } from './editor/useToolReturn';
import {
  DeliveryStepContext,
  stepFindings,
} from './editor/DeliveryStepContext';
import { StepDiagnostics } from './editor/StepDiagnostics';
import { remoteProjection } from '../state/remoteProjection';
import {
  DomainFocusCanvas,
  FlowActiveBanner,
  gapSlotPrompt,
} from '@evidence/desktop-feature-canvas';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Sparkles, X } from 'lucide-react';
import {
  type EditorSnapshot,
  primaryNodeIdOf,
} from '@evidence/model-session/view';
import {
  createWorkspaceSearchRecords,
  indexGlossaryRoutes,
  projectBoundaryIndependence,
  rehearsalPrefixPrompt,
  rehearsalRangeOf,
  resolveStoryTraces,
  zoomableContextForStep,
  type SensorIssue,
  type StoryFieldHop,
} from '@evidence/model-core';
import { useCanvasQuickMutations } from './editor/useCanvasQuickMutations';
import {
  canonicalStepRef,
  isContextEntity,
  equalJsonData,
  digestBytes,
  prettyCanonicalJson,
  type Assumption,
} from '@evidence/schema';
import type { EvidenceProjectSummary } from '@evidence/desktop-contracts/projects';
import { WorkbenchSaveStatus } from '../components/WorkbenchSaveStatus';
import { CommandPalette } from '../components/command/CommandPalette';
import {
  ConceptGlossaryDialog,
  type GlossaryOccurrence,
} from '@evidence/desktop-feature-ledger';
import { useGlossaryNavigation } from './editor/useGlossaryNavigation';
import { useGlossaryQuestion } from './editor/useGlossaryQuestion';
import {
  BusinessRegressionSet,
  DomainBoundaryZoomView,
  ReadStoryPermissionsView,
  SupportingSourceDialog,
  supportingStorySources,
  StoryVariationComparison,
  StoryToolsMenu,
  FlowNavigatorRail,
  StoryReviewStage,
  StoryReviewList,
  type TriageFilter,
  useStoryComparisonRetention,
  useStoryNavigation,
  useStoryQueryScope,
  useStoryReviewComments,
  buildStorySearchIndex,
  buildTriage,
  type StorySearchResult,
  type StoryLocation,
  type StoryLocationSource,
  type TriageItem,
} from '@evidence/desktop-feature-story';
import {
  acceptanceReceipts,
  ChainDebugDrawer,
  ChainStepDrawer,
  DeliverySheet,
  repairIntent,
  resolveDeliveryStepDebug,
  useDeliveryChain,
  useDeliveryHub,
  useDeliveryFindings,
  type HealthAction,
  type HealthFinding,
  type DeliveryTab,
} from '@evidence/desktop-feature-delivery';
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Toaster,
  WorkbenchDialog,
} from '@evidence/desktop-ui-kit';
import { useMcpBridge } from '../state/useMcpBridge';
import { useAiConfiguration } from '../state/AiConfiguration';
import { useEditorSession } from '../state/useEditorSession';
import { EditorCanvasStage } from './editor/EditorCanvasStage';
import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import type { RehearsalScope } from '@evidence/desktop-contracts/agentIpc';
import { WorkbenchTopBar } from './editor/WorkbenchTopBar';
import { StoryFirstStage } from './editor/StoryFirstStage';
import { EditorAiComposer } from './editor/EditorAiComposer';
import { useEditorReview } from './editor/useEditorReview';
import type { ReviewSource } from './editor/EditorReviewProposal';
import { AgentSessionProvider } from '../state/AgentSessionState';
import { CompanionGraphPane } from './editor/CompanionGraphPane';
import {
  EntityStoryLocation,
  indexEntityStoryTargets,
  type EntityStoryTarget,
} from './editor/EntityStoryLocation';
import { WorkbenchSplitter } from './editor/WorkbenchSplitters';
import { ProjectLoader } from './editor/ProjectLoader';
import { useCanvasNavigation } from './editor/useCanvasNavigation';
import { useEditorSurfaces } from './editor/useEditorSurfaces';
import { useEditorModeling } from './editor/useEditorModeling';
import { useEditorPlayback } from './editor/useEditorPlayback';
import { useEditorDiagnostics } from './editor/useEditorDiagnostics';
import { useWorkspaceCommands } from './editor/useWorkspaceCommands';
import { domainStorySources } from './editor/domainStorySources';
import { WorkbenchShortcutHelp } from './editor/WorkbenchShortcutHelp';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const receiptSaveLabels = {
  queued: '未保存',
  writing: '正在保存…',
  persisted: '已保存',
  failed: '保存失败',
  conflict: '文件已在外部更新',
  unknown: 'CLI 连接中断',
};

export const EditorScreen = ({ rootPath }: { rootPath: string }) => {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <ProjectLoader key={rootPath} rootPath={rootPath}>
        {({
          project,
          snapshot,
          persistenceId,
          initialPrompt,
          startAiDraft,
          guidedModeling,
        }) => (
          <EditorWorkspace
            project={project}
            snapshot={snapshot}
            persistenceId={persistenceId}
            initialPrompt={initialPrompt}
            startAiDraft={startAiDraft}
            guidedModeling={guidedModeling}
          />
        )}
      </ProjectLoader>
    </QueryClientProvider>
  );
};

interface EditorWorkspaceProps {
  project: EvidenceProjectSummary;
  persistenceId: string;
  snapshot: EditorSnapshot;
  initialPrompt?: string;
  startAiDraft?: boolean;
  guidedModeling?: true;
}

const EditorWorkspace = ({
  project,
  snapshot,
  persistenceId,
  initialPrompt,
  startAiDraft,
  guidedModeling,
}: EditorWorkspaceProps) => {
  const [projection] = useState(() => {
    return remoteProjection(
      persistenceId,
      snapshot,
      window.evidenceAPI.projects,
    );
  });
  const ai = useAiConfiguration();
  const setSettingsWorkspace = ai?.setWorkspace;
  useLayoutEffect(() => {
    setSettingsWorkspace?.({ rootPath: project.rootPath, name: project.name });
    return () => setSettingsWorkspace?.(null);
  }, [setSettingsWorkspace, project.rootPath, project.name]);
  const surfaces = useEditorSurfaces(projection, window.evidenceAPI.settings);
  const {
    glossaryOpen,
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
    projection,
    surfaces.collapsedContextIds,
  );
  const { state, flush, reloadFromDisk, retryLayout, refreshProjection } =
    session;
  const storyHandle =
    state.runtimeConnected && state.persistence.kind !== 'conflict'
      ? state.persistenceId
      : undefined;
  useStoryQueryScope(storyHandle, project.rootPath, state.persistenceRevision);
  const reviewComments = useStoryReviewComments(state.persistenceId);
  const modeling = useEditorModeling(
    state,
    surfaces,
    reviewComments,
    guidedModeling,
  );
  const { liveModel, modelActionsBlocked } = modeling;
  const review = useEditorReview(state, surfaces, modeling);
  const [commentListOpen, setCommentListOpen] = useState(false);
  const [rehearsalInteraction, setRehearsalInteraction] = useState(0);
  const interruptRehearsal = () =>
    setRehearsalInteraction((version) => version + 1);
  const [storyToolsOwner, setStoryToolsOwner] = useState<string>();
  const [deliveryTab, setDeliveryTab] = useState<DeliveryTab>('openapi');
  const [deliveryTarget, setDeliveryTarget] =
    useState<React.ComponentProps<typeof DeliverySheet>['openTarget']>();
  const deliveryRequest = useRef(0);
  const { tool, closeDeliveryForAction } = surfaces;
  let comparisonReturn:
    | Extract<GlossaryOrigin, { kind: 'comparison' }>
    | undefined;
  for (let visit = tool.visit; visit; visit = visit.previous) {
    const { target } = visit;
    if (target.kind === 'glossary' && target.origin.kind === 'comparison') {
      comparisonReturn = target.origin;
      break;
    }
  }
  useStoryComparisonRetention(
    storyHandle,
    state.rootPath,
    state.persistenceRevision,
    comparisonReturn?.stage.baseStoryId,
    comparisonReturn?.state?.variantStoryId ??
      comparisonReturn?.stage.variantStoryId,
  );
  const glossaryPreview =
    tool.visit?.target.kind === 'sample'
      ? tool.visit.target.preview
      : undefined;
  const [commentPosition, setCommentPosition] =
    useState<
      React.ComponentProps<typeof StoryReviewStage>['commentListPosition']
    >();
  const [fieldReviewRequest, requestFieldReview] = useState(0);
  const [activeField, setActiveField] = useState<string>();
  const [traceHop, setTraceHop] = useState<StoryFieldHop>();
  const { storyLocation } = surfaces;
  const navigatorHandoff = useRef(false);
  const showLocatedStory = () => {
    if (!layout.sidebarOverlay) return;
    navigatorHandoff.current = true;
    layout.closeOverlay();
  };
  const [triageFilter, setTriageFilter] = useState<TriageFilter>('all');
  type ReviewListState = {
    flowId?: string;
    restore?: React.ComponentProps<typeof StoryReviewList>['restore'];
  };
  const [reviewList, setReviewList] = useState<ReviewListState>();
  const reviewAnchor = useRef<ReviewListState>(undefined);
  const [readToolsId, setReadToolsId] = useState<string>();
  const [readStoryId, setReadStoryId] = useState<string>();
  const readStory = state.document.readStories.find(
    (item) => item.id === readStoryId,
  );
  const [supportSource, setSupportSource] = useState<{
    serviceId: string;
    credentialId: string;
  }>();
  const openTriageInbox = () => setReviewList({});
  const [discussionJump, setDiscussionJump] = useState<{
    item: TriageItem;
    afterNonce?: number;
  }>();
  const [reviewReturn, setReviewReturn] = useState<StoryLocation>();
  const [locatedReviewNonce, setLocatedReviewNonce] = useState<number>();
  const scope = review.subject?.target;
  const reviewItem =
    scope && (scope.kind === 'assumption' || scope.kind === 'dispute')
      ? scope
      : storyLocation?.item;
  const reviewIdentity = reviewItem
    ? reviewItem.kind === 'assumption'
      ? { assumptionId: reviewItem.id }
      : { disputeId: reviewItem.id }
    : undefined;
  const {
    contextKinds,
    contextLabels,
    terminalWorkObjectRefs,
    inbox,
    storyTriage,
    filteredInbox,
    history: reviewHistory,
    otherInStory,
    nextInStory,
    nextInInbox,
    nextAssumption,
    pendingAssumptionCount,
    journeys,
    structuralFlows,
  } = useStoryNavigation(
    state.document,
    state.flows,
    selectedFlowId,
    reviewIdentity,
    triageFilter,
  );
  const delivery = useDeliveryHub(
    window.evidenceAPI.projects,
    project.rootPath,
    state.runtimeConnected ? state.persistenceId : undefined,
    state.session,
    projection.baselineDocument,
    ai?.settingsRevision ?? 0,
  );
  const currentAnalysis =
    state.persistence.kind !== 'conflict' &&
    !delivery.stale &&
    delivery.analysis?.revision === liveModel.revision
      ? delivery.analysis
      : null;
  const playback = useEditorPlayback(
    state,
    surfaces,
    contextKinds,
    terminalWorkObjectRefs,
    !storyHandle
      ? { kind: 'unknown' }
      : delivery.error !== null
        ? { kind: 'error', message: delivery.error, retry: delivery.refresh }
        : delivery.loading
          ? { kind: 'pending' }
          : currentAnalysis?.storyAnalysis
            ? { kind: 'ready', flows: currentAnalysis.storyAnalysis }
            : { kind: 'unknown' },
  );
  const { story } = playback;
  const storyScenes = useMemo(() => {
    if (story.stale) return;
    return new Map(story.scenes.map((scene) => [scene.stepIndex, scene]));
  }, [story.stale, story.scenes]);
  const searchRecords = useMemo(
    () => createWorkspaceSearchRecords(state.graph, playback.localFlows),
    [state.graph, playback.localFlows, projection.handle, liveModel.revision],
  );
  const openStep = (
    flowId: string,
    sequence: number | undefined,
    stepId: string | undefined,
    engineering: boolean,
    source: StoryLocationSource = 'diagnostic',
  ) => {
    const flow = playback.localFlows.find((entry) => entry.flowId === flowId);
    const step = flow?.steps.find(
      (entry) =>
        (flow.journey || entry.origin === 'local') &&
        (sequence === undefined || entry.sequence === sequence) &&
        (stepId === undefined || entry.stepId === stepId),
    );
    if ((sequence !== undefined || stepId !== undefined) && !step) return false;
    return playback.locate({ flowId, stepKey: step?.ref, engineering, source });
  };
  const openTriageItem = ({ kind, id, flowId, stepKey }: TriageItem) => {
    setReviewReturn(undefined);
    const located = playback.locate({
      flowId,
      stepKey,
      item: { kind, id },
      source: 'review',
    });
    if (located) showLocatedStory();
    return located;
  };
  const openStepDiscussion = () => {
    const scene = story.scene;
    if (!scene || !selectedFlowId) {
      modeling.focusComposer();
      return;
    }
    const step = { storyId: scene.storyId, stepId: scene.stepId };
    review.open({
      label: '核对本步',
      target: { kind: 'step', ...step },
      flowId: selectedFlowId,
      step,
      sequence: scene.stepIndex,
    });
  };
  const discussTriage = () => {
    const item = filteredInbox[0];
    if (!item) {
      openStepDiscussion();
      return;
    }
    if (openTriageItem(item))
      setDiscussionJump({ item, afterNonce: storyLocation?.nonce });
  };
  useLayoutEffect(() => {
    if (!discussionJump || storyLocation?.nonce === discussionJump.afterNonce)
      return;
    const { item } = discussionJump;
    if (
      storyLocation?.item?.id !== item.id ||
      storyLocation.item.kind !== item.kind
    ) {
      setDiscussionJump(undefined);
      return;
    }
    if (locatedReviewNonce !== storyLocation.nonce) return;
    setDiscussionJump(undefined);
    const step = state.flows
      .find(({ flowId }) => flowId === item.flowId)
      ?.steps.find(({ ref }) => ref === item.stepKey);
    if (!step) return;
    review.open({
      label: item.title,
      target: { kind: item.kind, id: item.id },
      flowId: item.flowId,
      step: { storyId: step.storyId, stepId: step.stepId },
      sequence: item.sequence,
    });
  }, [discussionJump, locatedReviewNonce, storyLocation, state.flows, review]);
  const confirmBatch = async (selected: readonly Assumption[]) => {
    if (modelActionsBlocked || !surfaces.allowModelAction())
      throw Error('当前无法确认审阅。');
    const revision = state.session.revision();
    const live = state.session.getDocument();
    const liveItems = selectedFlowId
      ? buildTriage(live, resolveStoryTraces(live)).byFlow.get(selectedFlowId)
      : undefined;
    const invalid = selected.filter(
      (item) =>
        !liveItems?.some(
          ({ id, kind, processed }) =>
            kind === 'assumption' && id === item.id && !processed,
        ) ||
        item.status !== 'ai_assumed' ||
        review.blockedAssumptions.has(item.id) ||
        !equalJsonData(
          item,
          live.assumptions?.find(({ id }) => id === item.id),
        ),
    );
    if (invalid.length)
      throw Error(
        `请重新核对 · ${invalid.map(({ summary }) => summary).join('、')}`,
      );
    await state.session.requestEdit(
      {
        operator: 'resolve_assumptions',
        input: {
          resolutions: selected.map(({ id }) => ({ id, action: 'confirm' })),
        },
      },
      { expectedRevision: revision },
    );
  };
  const locateReviewSource = (
    source: Pick<ReviewSource, 'storyId' | 'stepId' | 'fieldName'>,
    returnTo?: StoryLocation,
  ) => {
    const flows = playback.localFlows;
    const flow = [
      flows.find(({ flowId }) => flowId === selectedFlowId),
      ...flows,
    ].find((candidate) =>
      candidate?.steps.some(
        (step) =>
          step.storyId === source.storyId &&
          step.stepId === source.stepId &&
          (candidate.journey || step.origin === 'local'),
      ),
    );
    const step = flow?.steps.find(
      (entry) =>
        entry.storyId === source.storyId &&
        entry.stepId === source.stepId &&
        (flow.journey || entry.origin === 'local'),
    );
    if (!flow || !step) return;
    const returnTarget = review.subject?.target;
    const returnStep =
      returnTarget &&
      state.flows
        .find(({ flowId }) => flowId === review.subject?.flowId)
        ?.steps.find(({ sequence }) => sequence === review.subject?.sequence);
    const previous =
      returnTo ??
      (returnStep && review.subject?.flowId
        ? {
            flowId: review.subject.flowId,
            stepKey: returnStep.ref,
            source: 'review' as const,
            item:
              returnTarget?.kind === 'assumption' ||
              returnTarget?.kind === 'dispute'
                ? returnTarget
                : undefined,
          }
        : storyLocation);
    if (
      playback.locate({
        flowId: flow.flowId,
        stepKey: step.ref,
        fieldName: source.fieldName,
        engineering: false,
        source: 'receipt',
      })
    )
      setReviewReturn(previous);
  };
  const navigation = useCanvasNavigation(
    state,
    surfaces,
    playback.simulation,
    playback.localFlows,
    playback.analyzedFlows,
  );
  const entityStoryTargets = useMemo(
    () => indexEntityStoryTargets(searchRecords),
    [searchRecords],
  );
  const locateGraphStory = (
    { flowId, stepKey }: Pick<EntityStoryTarget, 'flowId' | 'stepKey'>,
    viaLabel = '伴随四色图',
    origin: 'graph' | 'glossary' = 'graph',
    fieldName?: string,
  ) => {
    if (
      !playback.locate({
        flowId,
        stepKey,
        fieldName,
        source: 'graph',
        viaLabel,
      })
    )
      return;
    if (layout.companionOverlay || layout.sidebarOverlay) {
      navigatorHandoff.current = true;
      layout.closeOverlay();
    } else if (origin === 'glossary') {
      workspaceRef.current
        ?.querySelector<HTMLElement>(
          '[data-workbench-story-reading]:not([hidden])',
        )
        ?.focus({ preventScroll: true });
    }
    return true;
  };
  const quickMutate = useCanvasQuickMutations(
    state.session,
    !modelActionsBlocked,
  );
  const { revealOnGraph, focusNode, focusIssue, resolveIssueTarget } =
    navigation;
  const {
    sensors,
    diagnosticsComplete,
    diagnostics,
    diagnosticsNotice,
    syncStatus,
    artifacts,
  } = useEditorDiagnostics(
    state,
    liveModel.revision,
    ai?.settingsRevision ?? 0,
  );
  useMcpBridge();
  const { persistence } = state;
  const pendingPersistence = persistence.kind !== 'persisted';
  const externalConflict = persistence.kind === 'conflict';
  const { closeChainDebug, clearStoryLocation } = surfaces;
  useLayoutEffect(() => {
    if (!externalConflict) return;
    closeChainDebug();
    clearStoryLocation();
  }, [externalConflict, closeChainDebug, clearStoryLocation]);
  const engineering = surfaces.canvasLens === 'engineering';
  const reviewRoutes = externalConflict
    ? undefined
    : currentAnalysis?.reviewRoutes;
  const glossarySearchRoutes = useMemo(
    () => indexGlossaryRoutes(reviewRoutes),
    [reviewRoutes, searchRecords],
  );
  const deliveryDebugAnalysis =
    !delivery.loading &&
    !delivery.error &&
    !externalConflict &&
    !pendingPersistence
      ? currentAnalysis
      : null;
  const latestDeliveryDebugAnalysis = useRef(deliveryDebugAnalysis);
  useLayoutEffect(() => {
    latestDeliveryDebugAnalysis.current = deliveryDebugAnalysis;
    return () => {
      latestDeliveryDebugAnalysis.current = null;
    };
  }, [deliveryDebugAnalysis]);
  const [announcement, setAnnouncement] = useState('');
  const domain = surfaces.domainFocus;
  const resetSceneTrial = story.resetSceneTrial;
  useLayoutEffect(() => {
    if (domain) resetSceneTrial();
  }, [domain, resetSceneTrial]);
  const boundary = useMemo(
    () => domain && projectBoundaryIndependence(state.graph, domain.contextRef),
    [state.graph, domain?.contextRef],
  );
  useLayoutEffect(() => {
    if (domain && !isContextEntity(state.graph.getEntity(domain.contextRef))) {
      surfaces.exitDomain();
      setAnnouncement('原边界已删除，已返回来源故事。');
    }
  }, [domain, state.graph, surfaces]);
  const comparison =
    surfaces.stageView.kind === 'variation_compare'
      ? surfaces.stageView
      : undefined;
  const comparisonSource = {
    compare: window.evidenceAPI.story.compare,
    handle: storyHandle,
    rootPath: state.rootPath,
    revision: state.persistenceRevision,
    document: state.document,
  };
  const domainStories = (state.document.domainStories ?? []).filter(
    (item) => item.contextRef === domain?.contextRef,
  );
  const lifecycle =
    domainStories.find((item) => item.id === domain?.domainStoryId) ??
    domainStories[0];
  const activeStory = playback.localFlows.find(
    ({ flowId }) => flowId === selectedFlowId,
  );
  useLayoutEffect(() => {
    if (
      !domain?.domainStoryId ||
      domainStories.some(({ id }) => id === domain.domainStoryId)
    )
      return;
    surfaces.selectDomainStory();
    setAnnouncement('原领域故事已删除，已返回所属边界。');
  }, [domain, domainStories, surfaces]);
  const [chainMode, setChainMode] =
    useState<ChainStepOpenIntent['mode']>('positive');
  const chainOpeningVersion = useRef(0);
  const [chainOpening, setChainOpening] = useState<{
    intent: ChainStepOpenIntent;
    revision: number;
    flowId: string;
    version: number;
  }>();
  const openChain = (
    mode: ChainStepOpenIntent['mode'],
    fallbackSelector?: string,
  ) => {
    if (externalConflict) return;
    modeling.closeCanvasAi(false);
    setChainMode(mode);
    surfaces.openChainDebug(
      mode === 'sample' ? 'sample' : 'execute',
      fallbackSelector,
    );
  };
  const resolveStepDebug = (
    flowId: string,
    selection: Parameters<typeof resolveDeliveryStepDebug>[3],
  ) =>
    deliveryDebugAnalysis
      ? resolveDeliveryStepDebug(
          deliveryDebugAnalysis,
          state.persistenceRevision,
          flowId,
          selection,
          state.document.domainStories,
        )
      : undefined;
  const openStepDebug = (
    flowId: string,
    selection: Parameters<typeof resolveDeliveryStepDebug>[3],
    fallbackSelector?: string,
  ) => {
    if (
      !deliveryDebugAnalysis ||
      latestDeliveryDebugAnalysis.current !== deliveryDebugAnalysis ||
      state.session.revision() !== deliveryDebugAnalysis.revision
    )
      return false;
    const target = resolveStepDebug(flowId, selection);
    if (!target) return false;
    const { intent, domain: destination } = target;
    if (destination) {
      if (domain?.contextRef !== destination.contextRef)
        surfaces.openDomain(destination.contextRef, flowId);
      surfaces.selectDomainStep(flowId, destination.entityRef, intent.stepRef);
    } else if (domain || flowId !== selectedFlowId) {
      if (
        !playback.locate({
          flowId,
          stepKey: intent.stepRef,
          engineering: true,
          source: 'receipt',
        })
      )
        return false;
    } else if (!playback.commitStep(flowId, intent.stepRef, { focus: true })) {
      return false;
    }
    setChainOpening({
      intent,
      flowId,
      revision: deliveryDebugAnalysis.revision,
      version: ++chainOpeningVersion.current,
    });
    openChain(intent.mode, fallbackSelector);
    return true;
  };
  const openChainDebug = () => {
    const fallback = '[data-workbench-trigger="commands"]';
    if (
      !domain &&
      selectedFlowId &&
      playback.activeStepRef &&
      openStepDebug(
        selectedFlowId,
        { mode: 'positive', stepRef: playback.activeStepRef },
        fallback,
      )
    )
      return;
    setChainOpening(undefined);
    openChain('positive', fallback);
  };
  const handoffTool = (
    source: ToolSource,
    target: Parameters<typeof tool.open>[0]['target'],
    navigate: () => boolean,
  ) => {
    tool.open(
      {
        source,
        target,
        reading: source === 'glossary' ? glossary.reading : undefined,
      },
      () => {
        if (navigate()) return true;
        setAnnouncement('目标已变化，请重新选择。');
        if (source === 'glossary') surfaces.restoreGlossary();
        else surfaces.restoreDelivery();
        return false;
      },
    );
  };
  const openDeliveryStepDebug = (
    flowId: string,
    intent: ChainStepOpenIntent,
    source: 'openapi' | 'bruno' | 'check' = 'check',
  ) => {
    if (
      !deliveryDebugAnalysis ||
      state.session.revision() !== deliveryDebugAnalysis.revision
    )
      return;
    handoffTool(
      source,
      { kind: 'debug', flowId, intent },
      () =>
        latestDeliveryDebugAnalysis.current === deliveryDebugAnalysis &&
        openStepDebug(flowId, intent, '[data-workbench-trigger="delivery"]'),
    );
  };
  const chainOwner = JSON.stringify([
    state.persistenceId,
    selectedFlowId,
    lifecycle?.id,
    state.persistenceRevision,
  ]);
  const lastVisibleChainOwner = useRef<string>(undefined);
  const lastExecutionChainOwner = useRef<string>(undefined);
  const chainAvailable =
    (!selectedFlowId || !!activeStory) &&
    (!domain?.domainStoryId || domain.domainStoryId === lifecycle?.id);
  useLayoutEffect(() => {
    if (surfaces.chainDebugOpen && chainAvailable) {
      lastVisibleChainOwner.current = chainOwner;
      if (chainMode !== 'sample') lastExecutionChainOwner.current = chainOwner;
    } else if (
      surfaces.chainSessionOpen &&
      (!chainAvailable || lastVisibleChainOwner.current !== chainOwner)
    ) {
      closeChainDebug();
    }
  }, [
    chainAvailable,
    chainOwner,
    chainMode,
    closeChainDebug,
    surfaces.chainDebugOpen,
    surfaces.chainSessionOpen,
  ]);
  const selectChainLocation = (
    flowId: string,
    stepRef: string,
    expectedEntityId?: string,
  ) => {
    if (domain) {
      if (
        state.session.revision() !== state.persistenceRevision ||
        flowId !== lifecycle?.id
      )
        return false;
      const step = lifecycle.steps.find(
        ({ id }) => canonicalStepRef(flowId, id) === stepRef,
      );
      if (
        !step ||
        (expectedEntityId !== undefined && step.entityRef !== expectedEntityId)
      )
        return false;
      surfaces.selectDomainStep(flowId, step.entityRef, stepRef);
      return true;
    }
    if (flowId !== activeStory?.flowId) return false;
    const step = activeStory.steps.find(({ ref }) => ref === stepRef);
    if (
      !step ||
      (expectedEntityId !== undefined && step.entityId !== expectedEntityId)
    )
      return false;
    if (activeStory.journey || step.origin === 'local') {
      if (!playback.commitStep(flowId, stepRef, { focus: true })) return false;
    } else if (expectedEntityId === undefined) return false;
    focusNode(step.entityId);
    return true;
  };
  const {
    chain,
    chainTarget,
    chainTargets,
    chainReport,
    activeWork,
    domainStepRef,
    flowId: chainFlowId,
    flowProgress,
  } = useDeliveryChain({
    api: window.evidenceAPI.chainDebug,
    workspaceId: state.persistenceId,
    enabled:
      state.runtimeConnected &&
      engineering &&
      surfaces.chainSessionOpen &&
      !externalConflict &&
      chainAvailable &&
      (chainMode !== 'sample' ||
        lastExecutionChainOwner.current === chainOwner) &&
      (surfaces.chainDebugOpen || lastVisibleChainOwner.current === chainOwner),
    analysis: currentAnalysis,
    stale: delivery.stale || pendingPersistence,
    flows: playback.analyzedFlows,
    rootPath: project.rootPath,
    revision: state.persistenceRevision,
    story: activeStory,
    stepRef: playback.activeStepRef,
    domain: domain ? { story: lifecycle, stepRef: domain.stepRef } : undefined,
    navigationVersion: surfaces.stepFocusVersion,
    visible:
      surfaces.chainDebugOpen &&
      !isDeliveryOpen &&
      !glossaryOpen &&
      !glossaryPreview &&
      !tool.leavingGlossary,
    mode: chainMode,
    focusEntity: (flowId, ref, id) => {
      if (surfaces.chainDebugOpen) selectChainLocation(flowId, ref, id);
    },
  });
  const selectChainStep = (flowId: string, stepRef: string) => {
    if (selectChainLocation(flowId, stepRef)) setChainOpening(undefined);
  };
  const deliverySync = currentAnalysis?.savedDelivery ?? syncStatus;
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

  const { findings, findingsByStep, blockers, routeLabels, storyProgress } =
    useDeliveryFindings({
      graph: state.graph,
      validation: state.validation,
      analysis: currentAnalysis,
      sensorIssues: sensors.issues,
      sync: deliverySync,
      acceptance: artifacts?.acceptance,
      flows: playback.localFlows,
    });
  const supportingServices = useMemo(
    () => supportingStorySources(state.graph, playback.localFlows),
    [state.graph, playback.localFlows],
  );
  const supportService = supportingServices.find(
    ({ id }) => id === supportSource?.serviceId,
  );
  const supportCredential = supportService?.credentials.find(
    ({ id }) => id === supportSource?.credentialId,
  );
  useLayoutEffect(() => {
    if (supportSource && !supportCredential) {
      setSupportSource(undefined);
      setAnnouncement('原凭证来源已变化，已返回工作区。');
    }
  }, [supportSource, supportCredential]);
  const storySearchIndex = useMemo(
    () =>
      buildStorySearchIndex({
        records: searchRecords,
        progress: flowProgress,
        analysis: currentAnalysis,
        diagnostics: findingsByStep,
        inbox,
        contexts: contextLabels,
        supporting: state.document.domainStories?.filter(
          ({ contextRef }) => contextKinds.get(contextRef) === 'domain',
        ),
        supportingServices,
      }),
    [
      searchRecords,
      flowProgress,
      currentAnalysis,
      findingsByStep,
      inbox,
      contextLabels,
      contextKinds,
      supportingServices,
      state.document.domainStories,
    ],
  );
  const openReadStory = (id: string, routeId?: string) => {
    setDeliveryTarget({ storyId: id, routeId });
    setDeliveryTab('openapi');
    surfaces.showDeliveryWorkspace();
  };
  const openSearchResult = (
    { destination }: StorySearchResult,
    source: 'search' | 'command',
  ) => {
    if (destination.kind === 'flow') {
      if (playback.locate({ ...destination.location, source }))
        showLocatedStory();
    } else if (destination.kind === 'read') {
      openReadStory(destination.id, destination.routeId);
    } else if (destination.kind === 'support') {
      setSupportSource({
        serviceId: destination.serviceId,
        credentialId: destination.credentialId,
      });
    } else {
      surfaces.openDomain(destination.id, destination.storyId);
      showLocatedStory();
    }
  };
  const checking = sensors.loading || delivery.loading;
  const checkError =
    sensors.error ??
    (sensors.report?.unavailableSensors.length
      ? '部分检查未能完成，请重新检查。'
      : null);
  const checkCurrent =
    diagnosticsComplete &&
    sensors.report?.passed === true &&
    artifacts?.delivery.kind !== 'running' &&
    artifacts?.acceptance.kind !== 'running';
  let receiptCheckStatus = '待检查';
  if (!externalConflict && state.runtimeConnected) {
    if (sensors.loading) receiptCheckStatus = '检查中…';
    else if (sensors.error !== null) receiptCheckStatus = '检查失败';
    else if (sensors.report) {
      const blockingChecks =
        sensors.issues?.reduce(
          (count, issue) => count + Number(issue.severity === 'block'),
          0,
        ) ?? sensors.report.blockCount;
      if (blockingChecks > 0) receiptCheckStatus = `${blockingChecks} 项阻塞`;
      else if (!sensors.report.passed) receiptCheckStatus = '发现阻塞';
      else if (diagnosticsComplete) receiptCheckStatus = '未发现阻塞';
      else receiptCheckStatus = '检查未完成';
    }
  }
  const checkAgain = () => {
    if (checking || !state.runtimeConnected) return;
    void sensors.refresh();
    delivery.refresh?.();
  };
  const searchRef = useRef<HTMLInputElement>(null);
  const closePaneRef = useRef<HTMLButtonElement>(null);
  const [searchRequest, setSearchRequest] = useState(0);
  const activeOverlay = layout.sidebarOverlay
    ? 'navigator'
    : layout.companionOverlay
      ? 'companion'
      : null;
  const previousOverlay = useRef(activeOverlay);
  useLayoutEffect(() => {
    if (activeOverlay) closePaneRef.current?.focus({ preventScroll: true });
    else if (navigatorHandoff.current) {
      if (
        !workspaceRef.current
          ?.querySelector('[data-workbench-story-reading]')
          ?.contains(document.activeElement)
      )
        workspaceRef.current
          ?.querySelector<HTMLElement>(
            '[data-workbench-story-reading]:not([hidden])',
          )
          ?.focus({ preventScroll: true });
      navigatorHandoff.current = false;
    } else if (previousOverlay.current)
      workspaceRef.current
        ?.querySelector<HTMLElement>(
          `[data-workbench-trigger="${previousOverlay.current}"]`,
        )
        ?.focus({ preventScroll: true });
    previousOverlay.current = activeOverlay;
  }, [activeOverlay, workspaceRef]);
  useLayoutEffect(() => {
    if (!searchRequest) return;
    searchRef.current?.focus({ preventScroll: true });
    searchRef.current?.select();
  }, [searchRequest]);
  const closeOverlayButton = (label: string) => (
    <Button
      ref={closePaneRef}
      size="icon"
      variant="ghost"
      aria-label={label}
      onClick={layout.closeOverlay}
    >
      <X aria-hidden="true" />
    </Button>
  );
  const [comparisonState, setComparisonState] =
    useState<
      React.ComponentProps<typeof StoryVariationComparison>['restoreState']
    >();
  const glossary = useGlossaryNavigation({
    state,
    surfaces,
    playback,
    blocked: modelActionsBlocked,
    analysis: deliveryDebugAnalysis,
    tool,
    deliveryTab,
    setDeliveryTab,
    setComparisonState,
    announce: setAnnouncement,
  });
  const glossaryQuestion = useGlossaryQuestion({
    state,
    openConversation: modeling.focusComposer,
    openTerm: glossary.openCitation,
  });
  const glossaryRoute = (item: GlossaryOccurrence) =>
    item.read
      ? (() => {
          if (
            !deliveryDebugAnalysis ||
            (item.snapshot &&
              item.snapshot.modelDigest !== deliveryDebugAnalysis.modelDigest)
          )
            return undefined;
          const matches = deliveryDebugAnalysis.readBindings?.filter(
            ({ ref, storyId, stepId }) =>
              storyId === item.flowId &&
              ref === item.stepKey &&
              ref === canonicalStepRef(storyId, stepId),
          );
          return matches?.length === 1 ? matches[0]?.routeId : undefined;
        })()
      : glossary.binding(item)?.routeId;
  const openGlossaryContract = (
    routeId: string,
    entityId: string,
    attribute?: string,
    item?: GlossaryOccurrence,
  ) => {
    if (!deliveryDebugAnalysis) return;
    handoffTool('glossary', { kind: 'delivery', routeId }, () => {
      if (
        latestDeliveryDebugAnalysis.current !== deliveryDebugAnalysis ||
        !deliveryDebugAnalysis.reviewRoutes.some(
          (route) => route.id === routeId && route.entityRef === entityId,
        )
      )
        return false;
      setDeliveryTarget({
        requestId: ++deliveryRequest.current,
        storyId: item?.flowId,
        stepRef: item?.stepKey,
        sequence:
          item && !item.read ? glossary.binding(item)?.sequence : undefined,
        routeId,
        concept: { entityId, attribute, revision: liveModel.revision },
      });
      setDeliveryTab('openapi');
      surfaces.showDeliveryWorkspace();
      return true;
    });
  };
  const debugGlossaryStep = (
    item: Pick<GlossaryOccurrence, 'flowId' | 'stepKey'>,
  ) => {
    const step = glossary.binding(item);
    const target =
      step &&
      resolveStepDebug(item.flowId, { mode: 'sample', stepRef: item.stepKey });
    if (!target || !step || !deliveryDebugAnalysis) return;
    const { stepRef, sequence, routeId } = target.intent;
    handoffTool(
      'glossary',
      {
        kind: 'sample',
        preview: {
          flowId: item.flowId,
          target: {
            ref: stepRef,
            sequence,
            entityId: step.workObjectRef,
          },
          routeId,
          revision: deliveryDebugAnalysis.revision,
        },
      },
      () => latestDeliveryDebugAnalysis.current === deliveryDebugAnalysis,
    );
  };
  const locateGlossaryStory = (item: GlossaryOccurrence) => {
    const { flowId, stepKey, attribute } = item;
    if (item.read) {
      handoffTool('glossary', { kind: 'read', flowId, stepKey }, () => {
        if (
          !state.document.readStories.some(
            (read) =>
              read.id === flowId &&
              read.steps.some(
                (step) => canonicalStepRef(read.id, step.id) === stepKey,
              ),
          )
        )
          return false;
        setReadStoryId(flowId);
        return true;
      });
      return;
    }
    handoffTool(
      'glossary',
      { kind: 'story', flowId, stepRef: stepKey, fieldName: attribute },
      () => {
        surfaces.suspendChainDebug();
        return !!locateGraphStory(item, '概念词典', 'glossary', attribute);
      },
    );
  };
  const comparisonOrigin = useRef<{
    location: StoryLocation;
    lens: typeof surfaces.canvasLens;
    scroll: number;
  }>(undefined);
  const getStoryScroll = () =>
    workspaceRef.current?.querySelector<HTMLElement>('[data-story-scroll]');
  const inStoryStage = surfaces.stageView.kind === 'story';
  const readingStory = inStoryStage && !!activeStory;
  const openComparison =
    readingStory && !activeOverlay && activeStory.source === 'authored'
      ? () => {
          story.resetSceneTrial();
          tool.clear();
          setComparisonState(undefined);
          comparisonOrigin.current = {
            location: {
              flowId: activeStory.flowId,
              stepKey: activeStory.steps.find(
                ({ sequence }) => sequence === surfaces.activeFlowStep,
              )?.ref,
              fieldName:
                getStoryScroll()?.querySelector<HTMLElement>(
                  '[data-story-field][aria-current="true"]:not([inert] *)',
                )?.dataset.storyField ?? storyLocation?.fieldName,
              source: 'history',
              engineering,
            },
            lens: surfaces.canvasLens,
            scroll: getStoryScroll()?.scrollTop ?? 0,
          };
          surfaces.openVariationComparison(activeStory.flowId);
        }
      : undefined;
  const [comparisonScroll, setComparisonScroll] = useState<{
    flowId: string;
    top: number;
  }>();
  useLayoutEffect(() => {
    if (
      !comparisonScroll ||
      comparison ||
      domain ||
      story.stale ||
      story.loading
    )
      return;
    if (selectedFlowId !== comparisonScroll.flowId) {
      setComparisonScroll(undefined);
      return;
    }
    const scroll = workspaceRef.current?.querySelector<HTMLElement>(
      '[data-story-scroll]',
    );
    if (scroll) scroll.scrollTop = comparisonScroll.top;
    setComparisonScroll(undefined);
  }, [
    comparisonScroll,
    comparison,
    domain,
    selectedFlowId,
    story.stale,
    story.loading,
    workspaceRef,
  ]);
  const closeComparison = (restoreFocus = true) => {
    const origin = comparisonOrigin.current;
    comparisonOrigin.current = undefined;
    tool.clear();
    surfaces.exitStageView();
    if (origin) {
      const hasStep = playback.localFlows
        .find(({ flowId }) => flowId === origin.location.flowId)
        ?.steps.some(({ ref }) => ref === origin.location.stepKey);
      if (
        selectedFlowId !== origin.location.flowId ||
        story.step?.ref !== origin.location.stepKey ||
        storyLocation?.fieldName !== origin.location.fieldName
      ) {
        if (!playback.locate(origin.location, !origin.location.stepKey))
          setAnnouncement('来源故事已删除，已返回可用故事。');
      } else if (origin.location.stepKey && !hasStep) {
        playback.locate(origin.location);
      }
      surfaces.setCanvasLens(origin.lens);
      setComparisonScroll({
        flowId: origin.location.flowId,
        top: origin.scroll,
      });
    }
    if (restoreFocus) surfaces.restoreStageOrigin();
  };
  const selectedContext = primaryNodeIdOf(state.selection);
  const stepContext =
    story.step &&
    zoomableContextForStep(state.graph, story.step.entityId)?.contextRef;
  const structuralSources =
    activeStory?.source === 'structural' && story.step
      ? (playback.entityToStories.get(story.step.entityId) ?? []).filter(
          ({ journey }) => !journey,
        )
      : [];
  const lifecycleContext = stepContext ?? activeStory?.primaryContextRef;
  const availableLifecycleContext =
    readingStory &&
    lifecycleContext &&
    isContextEntity(state.graph.getEntity(lifecycleContext))
      ? lifecycleContext
      : selectedContext &&
          state.document.domainStories?.some(
            ({ contextRef }) => contextRef === selectedContext,
          )
        ? selectedContext
        : undefined;
  const openLifecycle =
    inStoryStage && !activeOverlay && availableLifecycleContext
      ? () => surfaces.openDomain(availableLifecycleContext)
      : undefined;
  const stepRouteId = currentAnalysis?.storyFlows
    .find(({ storyId }) => storyId === selectedFlowId)
    ?.steps.find(({ ref }) => ref === story.step?.ref)?.routeId;
  const graphSteps = navigation.flowHighlight?.orderedSteps ?? [];
  const graphStepIndex = graphSteps.findIndex(
    ({ sequence }) => sequence === surfaces.activeFlowStep,
  );
  const selectGraphStep = (sequence: number | null) => {
    const target = activeStory?.steps.find(
      (step) => step.sequence === sequence,
    );
    if (activeStory && target && !story.blockedScenes.has(target.sequence))
      locateGraphStory({
        flowId: activeStory.flowId,
        stepKey: target.ref,
      });
  };
  const graphFlow = currentAnalysis?.storyFlows.find(
    ({ storyId }) => storyId === selectedFlowId,
  );
  const graphDebugStep =
    graphFlow && playback.activeStepRef
      ? resolveStepDebug(graphFlow.storyId, {
          mode: 'positive',
          stepRef: playback.activeStepRef,
        })?.intent
      : undefined;
  const graphDebugRoute = graphFlow?.steps.find(
    ({ ref }) => ref === playback.activeStepRef,
  )?.routeId;
  const currentGraphRoute = currentAnalysis?.candidateRoutes.find(
    ({ id }) => id === graphDebugRoute,
  );
  const readingRouteLabel = currentGraphRoute
    ? `${currentGraphRoute.method.toUpperCase()} ${currentGraphRoute.path}`
    : undefined;
  const [diagnosticOrigin, setDiagnosticFocus] = useState<{
    request: number;
    flowId: string;
    sequence?: number;
    stepRef?: string;
  }>();
  const diagnosticFocus =
    diagnosticOrigin?.request === surfaces.deliveryCheckRequest
      ? diagnosticOrigin
      : undefined;
  const openStepDiagnostics = () => {
    tool.clear();
    if (selectedFlowId)
      setDiagnosticFocus({
        request: surfaces.deliveryCheckRequest + 1,
        flowId: selectedFlowId,
        sequence: story.step?.sequence,
        stepRef: story.step?.ref,
      });
    showDelivery();
  };
  const focusedDeliveryFlow = currentAnalysis?.storyFlows.find(
    ({ storyId }) => storyId === diagnosticFocus?.flowId,
  );
  const focusedDeliveryProgress =
    diagnosticFocus && flowProgress.get(diagnosticFocus.flowId);
  const firstDeliveryGap = focusedDeliveryProgress?.frontierStepSequence;
  const diagnosticBinding = focusedDeliveryFlow?.steps.find(
    (step) => step.ref === diagnosticFocus?.stepRef,
  );
  const focusedDeliveryStep = diagnosticBinding?.sequence;
  const missingDiagnosticStep = !!(
    diagnosticFocus?.stepRef &&
    currentAnalysis &&
    !diagnosticBinding
  );
  const localProgress =
    diagnosticFocus && storyProgress.get(diagnosticFocus.flowId);
  const diagnosticDebugIntent = (
    target:
      | NonNullable<typeof diagnosticFocus>
      | NonNullable<HealthFinding['story']>
      | undefined,
  ): ChainStepOpenIntent | undefined => {
    if (!target?.stepRef) return;
    return resolveStepDebug(target.flowId, {
      mode: 'positive',
      stepRef: target.stepRef,
      sequence: target.sequence,
    })?.intent;
  };
  const focusedDebugIntent = diagnosticDebugIntent(
    diagnosticFocus && { ...diagnosticFocus, sequence: focusedDeliveryStep },
  );
  const focusedStepFindings =
    (diagnosticFocus && focusedDeliveryStep !== undefined
      ? findingsByStep.get(diagnosticFocus.flowId)?.get(focusedDeliveryStep)
      : undefined) ?? [];
  const focusedDeliveryTitle =
    focusedDeliveryFlow?.title ??
    (diagnosticFocus
      ? playback.localFlows.find(
          ({ flowId }) => flowId === diagnosticFocus.flowId,
        )?.flowTitle
      : undefined);
  const diagnosticRoute = currentAnalysis?.candidateRoutes.find(
    ({ id }) => id === diagnosticBinding?.routeId,
  );
  const readiness = currentAnalysis?.storyReadiness
    ?.find((report) => report.storyId === diagnosticFocus?.flowId)
    ?.steps.find((step) => step.stepSequence === focusedDeliveryStep);
  const frontierBinding = focusedDeliveryFlow?.steps.find(
    (step) => step.sequence === firstDeliveryGap,
  );
  const liveStoryProjection =
    readingStory &&
    !externalConflict &&
    !story.stale &&
    !story.loading &&
    story.projection?.flowId === selectedFlowId
      ? story.projection
      : undefined;
  const openComments =
    !activeOverlay && liveStoryProjection?.source === 'authored'
      ? () => {
          setCommentPosition(undefined);
          setCommentListOpen(true);
        }
      : undefined;
  const openWhatIf =
    liveStoryProjection && story.step && story.scene && !layout.companionOverlay
      ? () => {
          showLocatedStory();
          surfaces.openWhatIf();
        }
      : undefined;
  const storyToolsFlowId =
    readingStory && !activeOverlay ? activeStory.flowId : undefined;
  const openStoryTools = storyToolsFlowId
    ? () => {
        setStoryToolsOwner(storyToolsFlowId);
        interruptRehearsal();
      }
    : undefined;
  const storyToolsOpen =
    !!storyToolsFlowId && storyToolsOwner === storyToolsFlowId;
  useLayoutEffect(() => {
    if (!storyToolsOpen && storyToolsOwner) setStoryToolsOwner(undefined);
  }, [storyToolsOpen, storyToolsOwner]);
  const focusCommandTrigger = () =>
    workspaceRef.current
      ?.querySelector<HTMLElement>('[data-workbench-trigger="commands"]')
      ?.focus({ preventScroll: true });
  const openNextTriage = nextInInbox
    ? () => openTriageItem(nextInInbox)
    : undefined;
  const { showDeliveryWorkspace } = surfaces;
  const openDeliveryArtifact = useCallback(
    (tab: DeliveryTab) => {
      setDeliveryTab(tab);
      setDeliveryTarget({});
      showDeliveryWorkspace();
    },
    [showDeliveryWorkspace],
  );
  const {
    commands,
    commandTargets,
    paletteOpen,
    setPaletteOpen,
    shortcutsOpen,
    setShortcutsOpen,
  } = useWorkspaceCommands(
    session,
    surfaces,
    modeling,
    navigation.requestZoom,
    playback,
    {
      checkAgain,
      checking,
      interruptRehearsal,
      openDeliveryArtifact,
      openGlossary: glossary.openDefault,
      closeGlossary: glossary.close,
      closeDelivery: () => {
        if (tool.visit?.target.kind === 'delivery') returnToTool();
        else closeDelivery();
      },
      openDelivery: () => {
        setDiagnosticFocus(undefined);
        showDelivery();
      },
      actions: {
        'triage.inbox': openTriageInbox,
        'story.comments': openComments,
        'story.what-if': openWhatIf,
        'story.tools': openStoryTools,
        'triage.next': openNextTriage
          ? () => {
              void openNextTriage();
            }
          : undefined,
        'chain.debug': externalConflict
          ? undefined
          : readingStory &&
              story.step &&
              selectedFlowId &&
              stepRouteId &&
              deliveryDebugAnalysis
            ? () => {
                openStepDebug(selectedFlowId, {
                  mode: 'positive',
                  stepRef: story.step!.ref,
                  sequence: story.step!.sequence,
                  routeId: stepRouteId,
                });
              }
            : openChainDebug,
        'view.search-flows': () => {
          layout.openSidebar();
          setSearchRequest((request) => request + 1);
        },
        'view.compare': openComparison,
        'view.lifecycle': openLifecycle,
        'story.review-step': liveStoryProjection
          ? openStepDiscussion
          : undefined,
        'story.review-history': () =>
          setReviewList({ flowId: selectedFlowId ?? undefined }),
        'story.review-fields':
          liveStoryProjection &&
          story.scene &&
          (story.scene.documentCard.submittedFields.length ||
            story.scene.documentCard.systemFields.length ||
            story.scene.timing.rawIso)
            ? () => requestFieldReview((count) => count + 1)
            : undefined,
        'story.diagnostics': openStepDiagnostics,
      },
    },
  );
  const fields = story.scene
    ? [
        ...story.scene.documentCard.submittedFields,
        ...story.scene.documentCard.systemFields,
        ...(story.scene.timing.rawIso
          ? [{ name: 'asOf', label: '演练时点' }]
          : []),
      ]
    : [];
  const selectedProgress = selectedFlowId
    ? storyProgress.get(selectedFlowId)
    : undefined;
  const deliveryProgress =
    story.projection?.prefixProgress?.modelingReadyPrefixLength !== undefined &&
    selectedProgress?.exampleReady !== undefined
      ? selectedProgress.exampleReady + '/' + selectedProgress.total
      : undefined;
  const storyToolGroups = buildStoryToolGroups({
    deliveryProgress,
    source: activeStory?.source,
    hasStep: !!story.scene,
    pendingReviewCount:
      storyTriage?.filter((item) => !item.processed).length ?? 0,
    commentCount: reviewComments.forFlow(selectedFlowId).length,
    hasReviewableFields: fields.length > 0,
    activeFieldLabel: fields.find((field) => field.name === activeField)?.label,
    chainState: externalConflict
      ? 'conflict'
      : delivery.error
        ? 'error'
        : !deliveryDebugAnalysis
          ? 'syncing'
          : !stepRouteId
            ? 'unbound'
            : 'ready',
    commands,
  });
  const contextualCommands = storyToolsFlowId
    ? storyToolGroups.flatMap((group) =>
        group.actions
          .filter((action) =>
            [
              'story.review-step',
              'story.review-history',
              'story.review-fields',
              'story.diagnostics',
            ].includes(action.id),
          )
          .map((action) => ({
            id: action.id,
            title: action.label,
            icon: action.icon,
            category: 'view' as const,
            disabled: !!action.unavailable,
            subtitle: action.unavailable ?? action.hint,
            perform: action.run,
          })),
      )
    : [];
  const returnToTool = () =>
    tool.back(({ source, reading, target }) => {
      if (state.session.isDocumentLocked()) return;
      if (surfaces.chainDebugOpen && target.kind === 'debug')
        surfaces.suspendChainDebug();
      switch (source) {
        case 'glossary':
          if (reading) glossary.restore(reading);
          break;
        case 'review':
          setReviewList(reviewAnchor.current);
          break;
        case 'comments':
          setCommentListOpen(true);
          break;
        case 'fields':
          requestFieldReview((count) => count + 1);
          break;
        case 'domain':
        case 'comparison': {
          const stage = target.kind === 'story' ? target.stage : undefined;
          if (!stage) return;
          if (
            stage.kind === 'variation_compare' &&
            !playback.localFlows.some(
              (flow) => flow.flowId === stage.baseStoryId,
            )
          ) {
            setAnnouncement('主例已删除，请重新选择故事。');
            return;
          }
          if (
            stage.kind === 'domain_zoom' &&
            !isContextEntity(state.graph.getEntity(stage.contextRef))
          ) {
            setAnnouncement('原边界已删除，已返回来源故事。');
            surfaces.exitDomain();
            return;
          }
          surfaces.restoreStage(stage);
          break;
        }
        default:
          surfaces.restoreDelivery();
      }
    });
  const target = tool.visit?.target;
  const currentRef = activeStory?.steps.find(
    (step) => step.sequence === surfaces.activeFlowStep,
  )?.ref;
  const leftDestination =
    target &&
    (target.kind === 'glossary'
      ? !glossaryOpen
      : target.kind === 'delivery'
        ? !isDeliveryOpen
        : target.kind === 'read'
          ? readStory?.id !== target.flowId
          : target.kind === 'conversation' || target.kind === 'sample'
            ? glossaryOpen || isDeliveryOpen
            : glossaryOpen ||
              isDeliveryOpen ||
              !!reviewList ||
              commentListOpen ||
              !!readStory ||
              paletteOpen ||
              storyToolsOpen ||
              (target.kind === 'debug'
                ? !surfaces.chainDebugOpen || chainFlowId !== target.flowId
                : surfaces.chainDebugOpen ||
                  !inStoryStage ||
                  (target.kind === 'entity'
                    ? primaryNodeIdOf(state.selection) !== target.entityId
                    : target.flowId !== selectedFlowId ||
                      (!!target.stepRef && target.stepRef !== currentRef))));
  const clearVisit = tool.clear;
  useLayoutEffect(() => {
    if (leftDestination) clearVisit();
  }, [leftDestination, clearVisit]);
  const toolReturnButton = tool.label && !leftDestination && (
    <Button size="xs" variant="outline" onClick={returnToTool}>
      {tool.label}
    </Button>
  );
  const stageRepair = (items: readonly HealthFinding[], bulk = false) => {
    if (modelActionsBlocked || externalConflict) return;
    const intent = repairIntent(items, bulk);
    if (!intent) return;
    const first = items[0];
    const target = first?.story;
    const range =
      target &&
      selectedFlowId === target.flowId &&
      !story.stale &&
      story.analysis.kind === 'ready'
        ? rehearsalRangeOf(story.projection?.prefixProgress)
        : undefined;
    const rehearsal =
      !bulk && first?.repair === 'example' && target
        ? {
            flowId: target.flowId,
            fromStep:
              range &&
              target.sequence >= range.fromStep &&
              target.sequence <= range.toStep
                ? range.fromStep
                : target.sequence,
            toStep: target.sequence,
          }
        : undefined;
    modeling.stageComposerDraft(
      {
        ...intent,
        ...(rehearsal && {
          rehearsal,
          prompt: `${rehearsalPrefixPrompt(rehearsal.flowId, rehearsal.fromStep, rehearsal.toStep)}
${intent.prompt}`,
        }),
      },
      true,
    );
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
    surfaces.giveUpChainFocus();
    if (flowId) {
      return openStep(
        flowId,
        target?.sequence ?? related?.sequence,
        undefined,
        true,
      );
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
    showDelivery();
  };
  const openCentralContract = () => {
    surfaces.suspendChainDebug();
    if (domain) {
      if (!lifecycle || !chainTarget) return;
      surfaces.selectDomainStep(
        lifecycle.id,
        chainTarget.entityId,
        chainTarget.ref,
      );
      requestAnimationFrame(() => {
        const card = Array.from(
          workspaceRef.current?.querySelectorAll<HTMLElement>(
            '[data-domain-step]',
          ) ?? [],
        ).find(({ dataset }) => dataset.domainStep === chainTarget.ref);
        const contract = card?.querySelector<HTMLElement>(
          '[data-engineering-contract]',
        );
        contract?.focus({ preventScroll: true });
        contract?.scrollIntoView?.({ block: 'nearest' });
      });
    } else if (selectedFlowId && chainTarget) {
      openStep(
        selectedFlowId,
        chainTarget.sequence,
        undefined,
        true,
        'receipt',
      );
    }
  };
  const visitStory = (source: ToolSource, location: StoryLocation) => {
    if (!isDeliveryOpen) {
      playback.locate(location);
      return;
    }
    handoffTool(
      source,
      {
        kind: 'story',
        flowId: location.flowId,
        stepRef: location.stepKey,
        fieldName: location.fieldName,
      },
      () => {
        surfaces.giveUpChainFocus();
        return playback.locate(location);
      },
    );
  };
  const visitEntity = (
    source: ToolSource,
    entityId: string,
    lens?: 'engineering',
    attributeName?: string | null,
  ) => {
    handoffTool(source, { kind: 'entity', entityId }, () => {
      if (!state.graph.getEntity(entityId)) return false;
      surfaces.giveUpChainFocus();
      if (lens) surfaces.showEngineering();
      else showReview();
      revealOnGraph(entityId, attributeName);
      return true;
    });
  };
  const handleHealthAction = (action: HealthAction, item: HealthFinding) => {
    if (externalConflict || state.session.revision() !== liveModel.revision)
      return;
    if (action === 'debug') {
      const intent = diagnosticDebugIntent(item.story);
      if (intent && item.story)
        openDeliveryStepDebug(item.story.flowId, intent);
      return;
    }
    if (action === 'repair' && item.repair !== 'retry' && modelActionsBlocked)
      return;
    if (action === 'restore') {
      if (
        !currentAnalysis ||
        !item.routeIds?.length ||
        delivery.loading ||
        pendingPersistence ||
        externalConflict
      )
        return;
      closeDeliveryForAction();
      modeling.stageComposerDraft(
        {
          focus: item.entityId
            ? { kind: 'entities', nodeIds: [item.entityId] }
            : { kind: 'canvas' },
          prompt: `请复核裁剪断链的交付路由 ${item.routeIds.join('、')}，提出恢复必要路由及前置依赖的修订草稿，供我确认。`,
          sketch: false,
        },
        true,
      );
    } else if (action === 'locate') {
      const assumption =
        item.assumptionId &&
        inbox.find(
          ({ kind, id }) => kind === 'assumption' && id === item.assumptionId,
        );
      if (assumption) {
        visitStory('check', {
          flowId: assumption.flowId,
          stepKey: assumption.stepKey,
          item: { kind: assumption.kind, id: assumption.id },
          source: 'review',
        });
      } else if (item.story) {
        const target = item.story;
        const step = playback.localFlows
          .find((flow) => flow.flowId === target.flowId)
          ?.steps.find(
            (step) =>
              step.sequence === target.sequence &&
              step.stepId === target.stepId &&
              (!target.ownerId || target.ownerId === step.storyId),
          );
        if (step)
          visitStory('check', {
            flowId: target.flowId,
            stepKey: step.ref,
            source: 'diagnostic',
            engineering: true,
          });
      } else {
        const target = item.sensor && resolveIssueTarget(item.sensor);
        const entityId = target?.kind === 'node' ? target.id : item.entityId;
        if (entityId)
          visitEntity(
            'check',
            entityId,
            'engineering',
            target && target.kind !== 'relationship' && target.id === entityId
              ? target.attributeName
              : undefined,
          );
        else if (target && item.sensor) {
          closeDeliveryForAction();
          surfaces.exitStageView();
          surfaces.showEngineering();
          layout.openCompanionGraph();
          focusIssue(item.sensor);
        }
      }
    } else if (item.repair === 'simulate' && item.entityId) {
      closeDeliveryForAction();
      if (story.openAtEntityExample(item.entityId)) surfaces.openWhatIf();
    } else if (item.repair === 'retry') {
      checkAgain();
    } else {
      closeDeliveryForAction();
      stageRepair([item]);
    }
  };

  return (
    <div
      ref={workspaceRef}
      tabIndex={-1}
      className="@container/workspace flex h-full min-w-0 flex-col overflow-hidden bg-background focus:outline-none"
    >
      <WorkbenchTopBar
        state={state}
        surfaces={surfaces}
        healthBlocks={blockers.length}
        deliveryReady={
          !!currentAnalysis &&
          checkCurrent &&
          !pendingPersistence &&
          !externalConflict
        }
        pendingAssumptionCount={pendingAssumptionCount}
        onNextAssumption={
          nextAssumption && (() => openTriageItem(nextAssumption))
        }
        saveStatus={
          <WorkbenchSaveStatus
            persistence={persistence}
            runtimeConnected={state.runtimeConnected}
            reloadError={state.reloadError}
            key={state.persistenceId}
            workspace={state}
            onReload={reloadFromDisk}
            onRetryPersistence={flush}
          />
        }
        deliveryProgress={deliveryProgress}
        checking={checking}
        modelActionsBlocked={modelActionsBlocked}
        commands={commands}
      />
      <div
        data-region="workspace-stage"
        className="relative isolate grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)]"
        style={{
          gridTemplateColumns: `${layout.navigatorPane.track} minmax(0, 1fr) ${layout.companionPane.track}`,
        }}
      >
        <div
          id="flow-navigator"
          data-workbench-pane=""
          data-state={layout.sidebarOpen ? 'open' : 'closed'}
          inert={!layout.sidebarOpen || layout.companionOverlay}
          aria-hidden={
            !layout.sidebarOpen || layout.companionOverlay || undefined
          }
          className={
            layout.sidebarOverlay
              ? 'pointer-events-none absolute inset-y-0 left-0 z-50 w-full'
              : 'col-start-1 row-start-1 min-h-0 min-w-0 overflow-clip'
          }
        >
          <div
            ref={layout.navigatorPane.ref}
            className="pointer-events-auto h-full"
          >
            <FlowNavigatorRail
              searchRef={searchRef}
              focusedReading={layout.focusedReading}
              onExitFocus={layout.toggleFocusedReading}
              closeOverlay={
                layout.sidebarOverlay && closeOverlayButton('关闭临时导航')
              }
              flowProgress={flowProgress}
              terminalWorkObjectRefs={terminalWorkObjectRefs}
              coverage={currentAnalysis?.storyFlows}
              stories={state.document.stories}
              journeys={journeys}
              contextLabels={contextLabels}
              contextKinds={contextKinds}
              domainStories={state.document.domainStories}
              supportingServices={supportingServices}
              onOpenSupportingCredential={(serviceId, credentialId) =>
                setSupportSource({ serviceId, credentialId })
              }
              readStories={state.document.readStories}
              onOpenReadStory={openReadStory}
              renderReadTools={(id, title) => (
                <StoryToolsMenu
                  compact
                  ownerKey={id}
                  flowTitle={title}
                  groups={readStoryTools(() => setReadStoryId(id))}
                  open={readToolsId === id}
                  disabled={false}
                  onOpenChange={(open) => {
                    setReadToolsId(open ? id : undefined);
                    if (open) interruptRehearsal();
                  }}
                  restoreFocus={focusCommandTrigger}
                />
              )}
              onOpenWhatIf={openWhatIf}
              searchIndex={storySearchIndex}
              detailsLoading={delivery.loading || delivery.stale}
              onOpenSearchResult={(result) =>
                openSearchResult(result, 'search')
              }
              onLocate={(location) => {
                const located = playback.locate(location);
                if (located) showLocatedStory();
                return located;
              }}
              favorites={playback.favorites}
              location={storyLocation}
              activeDomainRef={domain?.contextRef}
              activeDomainStoryId={domain?.domainStoryId}
              onOpenDomain={(contextRef, storyId) => {
                story.resetSceneTrial();
                surfaces.openDomain(contextRef, storyId);
                showLocatedStory();
              }}
              structuralFlows={structuralFlows}
              triageItems={inbox}
              activeTriageItem={reviewItem}
              triageControls={{
                filter: triageFilter,
                onFilter: setTriageFilter,
                onList: openTriageInbox,
                onDiscuss: discussTriage,
                onNext: openNextTriage,
              }}
              activeStep={surfaces.activeFlowStep}
              onAskStep={
                activeStory?.source === 'authored'
                  ? openStepDiscussion
                  : undefined
              }
              onSelectTriageItem={openTriageItem}
              selectedStoryId={selectedFlowId}
              onSelectFlow={playback.selectFlow}
              onPreviewStep={surfaces.setPreviewFlowStep}
            />
          </div>
        </div>
        {layout.sidebarDocked && !layout.focusedReading && (
          <WorkbenchSplitter
            side="navigator"
            width={layout.navigatorWidth}
            onResize={layout.setNavigatorWidth}
            onReset={() => layout.setNavigatorWidth(undefined)}
          />
        )}
        <StoryFirstStage
          inert={activeOverlay !== null}
          composer={
            <AgentSessionProvider
              rootPath={state.rootPath}
              running={modeling.agent.running}
            >
              <EditorAiComposer
                glossaryQuestion={glossaryQuestion}
                key={state.rootPath}
                hasContract={!!stepRouteId}
                state={state}
                surfaces={surfaces}
                modeling={modeling}
                review={review}
                triage={storyTriage}
                inbox={inbox}
                receiptStatus={{
                  save: receiptSaveLabels[persistence.kind],
                  check: receiptCheckStatus,
                }}
                onOpenReview={openTriageItem}
                locateReviewSource={locateReviewSource}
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
              title={contextLabels.get(domain.contextRef) ?? domain.contextRef}
              contextRef={domain.contextRef}
              parentTitle={activeStory?.flowTitle}
              onOpenRelated={surfaces.openDomain}
              onGoBack={
                surfaces.canMoveDomainBack
                  ? () => surfaces.moveDomain('past')
                  : undefined
              }
              onGoForward={
                surfaces.canMoveDomainForward
                  ? () => surfaces.moveDomain('future')
                  : undefined
              }
              sources={domainStorySources(
                state.graph,
                playback.localFlows,
                domain.contextRef,
                lifecycle?.steps.find(
                  ({ id }) =>
                    domain.stepRef === canonicalStepRef(lifecycle.id, id),
                )?.entityRef,
              )}
              onOpenSource={({ flowId, stepRef, fieldName }) => {
                if (
                  !playback.locate({
                    flowId,
                    stepKey: stepRef,
                    fieldName,
                    source: 'receipt',
                    viaLabel: '聚合生命周期',
                  })
                )
                  setAnnouncement('来源步骤已变化，请重新选择。');
                else
                  tool.open({
                    source: 'domain',
                    target: {
                      kind: 'story',
                      flowId,
                      stepRef,
                      fieldName,
                      stage: domain,
                    },
                  });
              }}
              boundary={boundary}
              stories={domainStories}
              activeStoryId={domain.domainStoryId}
              onSelectStory={(item) => surfaces.selectDomainStory(item.id)}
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
              engineering={engineering}
              graph={state.graph}
              routes={currentAnalysis?.candidateRoutes}
              exportedRoutes={currentAnalysis?.reviewRoutes}
              revision={currentAnalysis?.revision ?? state.persistenceRevision}
              resolveChainDebug={resolveStepDebug}
              onOpenChainDebug={externalConflict ? undefined : openStepDebug}
            />
          )}
          {comparison && (
            <Dialog
              open
              onOpenChange={(open) => {
                if (!open) closeComparison();
              }}
            >
              <DialogContent
                showClose={false}
                aria-describedby={undefined}
                className="flex h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[940px] flex-col overflow-hidden sm:h-[calc(100dvh-68px)]"
                data-workbench-comparison=""
                onCloseAutoFocus={(event) =>
                  surfaces.restoreSurfaceFocus(event, 'comparison')
                }
              >
                <DialogTitle className="sr-only">双例同屏对照</DialogTitle>
                <StoryVariationComparison
                  onViewConcept={glossary.view}
                  source={comparisonSource}
                  flows={playback.localFlows}
                  baseStoryId={comparison.baseStoryId}
                  variantStoryId={comparison.variantStoryId}
                  originStepRef={comparisonOrigin.current?.location.stepKey}
                  engineering={engineering}
                  analysis={currentAnalysis}
                  busy={modelActionsBlocked || externalConflict}
                  onBack={() => closeComparison()}
                  restoreState={comparisonState}
                  onSelect={(base, variant) => {
                    setComparisonState(undefined);
                    surfaces.openVariationComparison(base, variant);
                  }}
                  onVisit={({
                    flowId,
                    stepRef,
                    variantStoryId,
                    fieldName,
                    restoreState,
                  }) => {
                    const flow = playback.localFlows.find(
                      ({ flowId: id }) => id === flowId,
                    );
                    const step = flow?.steps.find(({ ref }) => ref === stepRef);
                    if (!step || !flow) return false;
                    if (!flow.journey && step.origin !== 'local') {
                      const owner = playback.localFlows.find(
                        ({ flowId }) => flowId === step.storyId,
                      );
                      const source = owner?.steps.find(
                        ({ origin, stepId }) =>
                          origin === 'local' && stepId === step.stepId,
                      );
                      if (!owner || !source) return false;
                      flowId = owner.flowId;
                      stepRef = source.ref;
                    }
                    const located = playback.locate({
                      flowId,
                      stepKey: stepRef,
                      fieldName,
                      engineering,
                      source: 'receipt',
                      viaLabel: '双例同屏对照',
                    });
                    if (located) {
                      setComparisonState(restoreState);
                      tool.open({
                        source: 'comparison',
                        target: {
                          kind: 'story',
                          flowId,
                          stepRef,
                          fieldName,
                          stage: { ...comparison, variantStoryId },
                        },
                      });
                    }
                    return located;
                  }}
                  onDraft={(intent) => {
                    closeComparison(false);
                    review.exit(false);
                    modeling.stageComposerDraft(intent);
                  }}
                />
              </DialogContent>
            </Dialog>
          )}
          <div
            data-workbench-story-reading=""
            tabIndex={-1}
            hidden={!!domain}
            inert={!!comparison || glossaryOpen || isDeliveryOpen}
            aria-hidden={
              !!comparison || glossaryOpen || isDeliveryOpen || undefined
            }
            className="h-full min-h-0"
          >
            <StoryReviewStage
              changeReview={
                storyHandle
                  ? {
                      openingDocument: projection.baselineDocument,
                      checkpoints: modeling.checkpoints.history,
                      review: window.evidenceAPI.story.reviewChanges,
                      counterexamples: (
                        <BusinessRegressionSet
                          api={window.evidenceAPI.story}
                          rootPath={state.rootPath}
                          revision={state.persistenceRevision}
                        />
                      ),
                    }
                  : undefined
              }
              onViewConcept={glossary.view}
              glossaryOpen={
                glossaryOpen ||
                tool.leavingGlossary ||
                tool.visit?.source === 'glossary'
              }
              source={comparisonSource}
              graph={state.graph}
              edits={state.session}
              revision={state.persistenceRevision}
              reviewComments={reviewComments}
              onStageComments={(batch) =>
                batch.focus.flowId === selectedFlowId && !!liveStoryProjection
                  ? modeling.stageStoryComments(batch)
                  : { accepted: false, reason: '故事已变化，请重新核对意见。' }
              }
              commentFlowLabels={
                new Map(
                  state.flows.map(({ flowId, flowTitle }) => [
                    flowId,
                    flowTitle,
                  ]),
                )
              }
              fieldReviewRequest={fieldReviewRequest}
              onActiveFieldChange={setActiveField}
              onTraceHop={setTraceHop}
              onVisitField={(fieldName) => {
                if (selectedFlowId && currentRef)
                  tool.open({
                    source: 'fields',
                    target: {
                      kind: 'story',
                      flowId: selectedFlowId,
                      stepRef: currentRef,
                      fieldName,
                    },
                  });
              }}
              commentListPosition={commentPosition}
              onLocateComment={({ flowId, comment, stepKey }, position) => {
                const flow = state.flows.find((item) => item.flowId === flowId);
                const matches =
                  flow?.steps.filter(
                    ({ storyId, stepId, entityId, origin }) =>
                      (flow.journey || origin === 'local') &&
                      storyId === comment.storyId &&
                      stepId === comment.stepId &&
                      entityId === comment.workObjectRef,
                  ) ?? [];
                const step = stepKey
                  ? matches.find((match) => match.ref === stepKey)
                  : matches.length === 1
                    ? matches[0]
                    : undefined;
                if (!step) return false;
                const located = playback.locate({
                  flowId,
                  stepKey: step.ref,
                  fieldName: comment.fieldName,
                  source: 'receipt',
                });
                if (located) {
                  setCommentPosition(position);
                  tool.open({
                    source: 'comments',
                    target: {
                      kind: 'story',
                      flowId,
                      stepRef: step.ref,
                      fieldName: comment.fieldName,
                    },
                  });
                }
                return located;
              }}
              onQuestion={(scene, fieldName) => {
                if (!selectedFlowId) return;
                const step = { storyId: scene.storyId, stepId: scene.stepId };
                review.open({
                  label: `核对字段 · ${scene.documentCard.submittedFields.find((field) => field.name === fieldName)?.label ?? scene.documentCard.systemFields.find((field) => field.name === fieldName)?.label ?? (fieldName === 'asOf' ? '发生时间' : fieldName)}`,
                  target: { kind: 'step', ...step, fieldName },
                  flowId: selectedFlowId,
                  step,
                  sequence: scene.stepIndex,
                });
              }}
              onDiscussReview={(assumption, scene) =>
                review.open({
                  label: `待确认 · ${assumption.summary}`,
                  target: { kind: 'assumption', id: assumption.id },
                  ...(scene &&
                    selectedFlowId && {
                      flowId: selectedFlowId,
                      step: { storyId: scene.storyId, stepId: scene.stepId },
                      sequence: scene.stepIndex,
                    }),
                })
              }
              onDiscussDispute={(dispute, scene) =>
                review.open({
                  label: `核对举证 · ${dispute.title}`,
                  target: { kind: 'dispute', id: dispute.id },
                  ...(selectedFlowId && {
                    flowId: selectedFlowId,
                    step: { storyId: scene.storyId, stepId: scene.stepId },
                    sequence: scene.stepIndex,
                  }),
                })
              }
              onDisputeSource={(id, scene, source) => {
                if (!selectedFlowId) return;
                const stepKey = state.flows
                  .find(({ flowId }) => flowId === selectedFlowId)
                  ?.steps.find(
                    ({ sequence }) => sequence === scene.stepIndex,
                  )?.ref;
                if (stepKey)
                  locateReviewSource(source, {
                    flowId: selectedFlowId,
                    stepKey,
                    item: { kind: 'dispute', id },
                    source: 'review',
                  });
              }}
              onReviewDispute={review.actOnDispute}
              onSupplementDispute={
                review.aiAvailable
                  ? (id) => void review.actOnDispute(id, 'supplement')
                  : undefined
              }
              disputeFeedback={review.disputeFeedback}
              disputeAiAvailable={review.aiAvailable}
              onLocateDispute={(id, scene) => {
                if (!selectedFlowId) return;
                const stepKey = state.flows
                  .find(({ flowId }) => flowId === selectedFlowId)
                  ?.steps.find(
                    ({ sequence }) => sequence === scene.stepIndex,
                  )?.ref;
                if (stepKey)
                  playback.locate({
                    flowId: selectedFlowId,
                    stepKey,
                    item: { kind: 'dispute', id },
                    source: 'review',
                  });
              }}
              allowModelAction={surfaces.allowModelAction}
              checkpoint={modeling.checkpoints.latest}
              onRevertRename={
                modeling.checkpoints.canRevert
                  ? modeling.checkpoints.revert
                  : undefined
              }
              selectedFlowId={selectedFlowId}
              selectFlowStep={(flowId, stepRef) =>
                playback.commitStep(flowId, stepRef, { focus: true })
              }
              activeFlowStep={surfaces.activeFlowStep}
              stepFocusVersion={surfaces.stepFocusVersion}
              engineering={engineering}
              onOpenEngineering={surfaces.showEngineering}
              onOpenBusiness={surfaces.showReview}
              onStartRehearsal={() => {
                modeling.closeCanvasAi(false);
                closeChainDebug();
              }}
              rehearsalUnavailable={
                !!domain ||
                !!comparison ||
                !!reviewList ||
                !!readStory ||
                !!supportCredential ||
                commentListOpen ||
                !!activeOverlay ||
                isDeliveryOpen ||
                glossaryOpen ||
                paletteOpen ||
                shortcutsOpen
              }
              rehearsalSuspended={
                modeling.threadOpen ||
                surfaces.chainDebugOpen ||
                !!glossaryPreview
              }
              rehearsalInterruption={storyLocation?.nonce}
              interactionInterruption={rehearsalInteraction}
              storyBadge={
                playback.controls.navigation?.flows.find(
                  ({ flowId }) => flowId === selectedFlowId,
                )?.badge ?? (story.projection?.journey ? 'journey' : undefined)
              }
              structuralSources={
                structuralSources.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {structuralSources.map(
                      ({ flowId, title, sequence, stepId, stepNumber }) => (
                        <Button
                          key={JSON.stringify([flowId, sequence])}
                          size="xs"
                          variant="ghost"
                          onClick={() =>
                            openStep(
                              flowId,
                              sequence,
                              stepId,
                              engineering,
                              'receipt',
                            )
                          }
                        >
                          查看作者故事 · {title} · 第 {stepNumber} 步
                        </Button>
                      ),
                    )}
                  </div>
                )
              }
              walkControls={
                navigation.flowHighlight && (
                  <FlowActiveBanner
                    inStory
                    flow={navigation.flowHighlight}
                    activeStep={surfaces.activeFlowStep}
                    previewStep={null}
                    onSelectStep={playback.chooseStep}
                    onClear={surfaces.escapeFlow}
                    shortcuts={false}
                    playback={playback.controls}
                  />
                )
              }
              walkNotice={
                playback.controls.journeyPreview?.rules.some(
                  ({ id, error }) =>
                    error ||
                    playback.controls.journeyPreview?.triggeredRuleIds.includes(
                      id,
                    ),
                ) && (
                  <div className="flex flex-wrap items-center gap-1 border-b border-warning-border bg-warning-subtle px-4 py-1 text-xs">
                    {playback.controls.journeyPreview?.rules.map(
                      ({ id, label, error }) =>
                        error ||
                        playback.controls.journeyPreview?.triggeredRuleIds.includes(
                          id,
                        ) ? (
                          <span key={id} role="status" className="text-warning">
                            {error ? '规则暂无法判定：' : '触发业务规则：'}
                            {label}
                          </span>
                        ) : null,
                    )}
                  </div>
                )
              }
              openDomain={surfaces.openDomain}
              domainOpen={!!domain}
              focusWhatIf={surfaces.focusWhatIf}
              openWhatIf={openWhatIf}
              clearWhatIfFocus={surfaces.clearWhatIfFocus}
              aiConfigured={ai?.aiConfigured}
              onConfigureAi={ai?.openSettings}
              modelActionsBlocked={modelActionsBlocked || externalConflict}
              dispatchIntent={modeling.dispatchIntent}
              gapSlotPrompt={gapSlotPrompt}
              story={story}
              analysis={currentAnalysis}
              quickMutate={quickMutate}
              engineeringReadOnly={externalConflict || delivery.stale}
              engineeringIssues={sensors.issues}
              onFieldDraft={modeling.stageComposerDraft}
              onOpenDiagnostics={openStepDiagnostics}
              onOpenDeliveryRoute={(routeId) => {
                setDeliveryTarget({
                  routeId,
                  storyId: selectedFlowId ?? undefined,
                  stepRef: story.step?.ref,
                });
                setDeliveryTab('openapi');
                showDeliveryWorkspace();
              }}
              exampleProgress={
                selectedFlowId ? storyProgress.get(selectedFlowId) : undefined
              }
              onDiscussWhatIf={(focus) => {
                review.exit(false);
                state.session.clearSelection();
                const evaluation = story.activeEvaluation;
                const effects = [...story.blockedScenes.values()].map(
                  ({ activity }) => activity.workObject.entityLabel,
                );
                const evidence =
                  evaluation?.trigger.expectedItems.map(({ label }) => label) ??
                  [];
                modeling.stageComposerDraft({
                  focus,
                  prompt: [
                    `请围绕申请「${story.step?.entityLabel ?? focus.entityId}」（${focus.storyId}#${focus.stepId}）续写异常分支。`,
                    focus.triggerSummary && `假设：${focus.triggerSummary}`,
                    evidence.length > 0 && `所需凭证：${evidence.join('、')}。`,
                    evaluation &&
                      (effects.length > 0
                        ? `受影响环节：${effects.join('、')}。`
                        : '本次推演未发现受影响的后续步骤。'),
                    '请先核对已有分支，明确责任方、触发条件、处置动作和补救凭证。保留正常履约流程。',
                  ]
                    .filter(Boolean)
                    .join('\n'),
                });
              }}
              resolveChainDebug={resolveStepDebug}
              onOpenChainDebug={externalConflict ? undefined : openStepDebug}
              stageActions={
                <>
                  {openComparison &&
                    story.projection?.flowId === selectedFlowId && (
                      <Button
                        size="xs"
                        variant="ghost"
                        aria-label="对比变化点"
                        onClick={openComparison}
                      >
                        <BookOpen aria-hidden="true" className="size-3.5" />
                        双例对照
                      </Button>
                    )}
                  {reviewReturn && storyLocation?.source === 'receipt' && (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        playback.locate(reviewReturn);
                        setReviewReturn(undefined);
                      }}
                    >
                      返回审阅位置
                    </Button>
                  )}
                  {(target?.kind === 'story' ||
                    target?.kind === 'conversation') &&
                    toolReturnButton}
                  {activeStory && (
                    <StoryToolsMenu
                      flowTitle={activeStory.flowTitle}
                      stepLabel={
                        story.scene &&
                        `第 ${story.scene.localStepIndex ?? story.scene.stepIndex} 步`
                      }
                      evidence={story.scene?.activity.workObject.entityLabel}
                      open={storyToolsOpen}
                      disabled={!openStoryTools}
                      onOpenChange={(open) => {
                        if (open) openStoryTools?.();
                        else setStoryToolsOwner(undefined);
                      }}
                      restoreFocus={focusCommandTrigger}
                      ownerKey={JSON.stringify([
                        selectedFlowId,
                        story.step?.ref,
                      ])}
                      groups={storyToolGroups}
                    />
                  )}
                </>
              }
              reviewJump={externalConflict ? undefined : storyLocation}
              onReviewLocated={setLocatedReviewNonce}
              assumptionStepKeys={
                new Map(
                  storyTriage?.flatMap(({ kind, id, stepKey }) =>
                    kind === 'assumption' ? [[id, stepKey]] : [],
                  ),
                )
              }
              favorite={
                !!selectedFlowId && playback.favorites.has(selectedFlowId)
              }
              onToggleFavorite={
                selectedFlowId && activeStory
                  ? playback.toggleFavorite
                  : undefined
              }
              nextTriage={nextInStory}
              stepBlockLabel={(sequence) => {
                const items =
                  currentAnalysis && selectedFlowId
                    ? findingsByStep.get(selectedFlowId)?.get(sequence)
                    : undefined;
                if (
                  items?.some(
                    ({ blocking, category }) => blocking && category === 'rule',
                  )
                )
                  return '规则校验失败';
                if (
                  items?.some(
                    ({ blocking, category }) =>
                      blocking && category === 'example',
                  )
                )
                  return '示例缺口';
                return undefined;
              }}
              renderDiagnostics={({ stepIndex }, blocking) => {
                const items =
                  currentAnalysis && selectedFlowId
                    ? findingsByStep
                        .get(selectedFlowId)
                        ?.get(stepIndex)
                        ?.filter((item) => item.blocking === blocking)
                    : undefined;
                return items?.length ? (
                  <StepDiagnostics
                    items={stepFindings(items)}
                    inline={blocking}
                    onRepair={(finding) =>
                      handleHealthAction('repair', finding)
                    }
                    busy={modelActionsBlocked}
                    checking={checking}
                  />
                ) : null;
              }}
              triageCount={
                storyTriage?.filter(({ processed }) => !processed).length ?? 0
              }
              reviewedCount={
                storyTriage?.filter(({ processed }) => processed).length ?? 0
              }
              onOpenReviewList={() =>
                setReviewList({ flowId: activeStory?.flowId })
              }
              otherTriageCount={otherInStory}
              commentListOpen={commentListOpen}
              onCommentListClose={() => setCommentListOpen(false)}
              onSelectTriageItem={openTriageItem}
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
        {layout.companionDocked && (
          <WorkbenchSplitter
            side="companion"
            width={layout.companionWidth}
            onResize={layout.setCompanionWidth}
            onReset={() => layout.setCompanionWidth(undefined)}
          />
        )}
        <CompanionGraphPane
          contentRef={layout.companionPane.ref}
          open={layout.companionGraphOpen}
          overlay={layout.companionOverlay}
          blocked={layout.sidebarOverlay}
          closeOverlay={
            layout.companionOverlay && closeOverlayButton('关闭临时伴随图')
          }
          onOpenGlossary={glossary.openDefault}
          onClose={() => {
            layout.toggleCompanionGraph();
            workspaceRef.current
              ?.querySelector<HTMLElement>(
                '[data-workbench-trigger="companion"]',
              )
              ?.focus({ preventScroll: true });
          }}
          range={graphStepIndex < 0 ? 'story' : navigation.storyRange}
          following={surfaces.cameraFollowMode === 'auto'}
          onFollowChange={(follow) => {
            surfaces.setCameraFollowMode(follow ? 'auto' : 'manual');
            if (
              follow &&
              modeling.graphChanges &&
              navigation.storyRange === 'story' &&
              !domain
            ) {
              navigation.locateChanges(modeling.graphChanges.nodeIds);
            }
          }}
          changeLabel={domain ? undefined : modeling.graphChanges?.label}
          onLocateChanges={() => {
            if (modeling.graphChanges)
              navigation.locateChanges(modeling.graphChanges.nodeIds);
          }}
          onRangeChange={
            navigation.flowHighlight && !domain
              ? navigation.changeStoryRange
              : undefined
          }
          stepCount={graphSteps.length}
          stepIndex={graphStepIndex < 0 ? undefined : graphStepIndex + 1}
        >
          {(liveModel.error !== null || sensors.error !== null) && (
            <p
              role="alert"
              className="absolute inset-x-3 top-2 z-20 rounded border border-border bg-surface p-2 text-xs text-destructive"
            >
              {liveModel.error !== null
                ? `实时模型同步失败：${liveModel.error}`
                : `诊断失败：${sensors.error}`}
              {state.runtimeConnected && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  className="ml-2"
                  onClick={() =>
                    liveModel.error !== null
                      ? void refreshProjection()
                      : void sensors.refresh()
                  }
                >
                  重试
                </Button>
              )}
            </p>
          )}
          {sensors.loading &&
            liveModel.error === null &&
            sensors.error === null && (
              <p
                role="status"
                className="pointer-events-none absolute right-2 top-2 z-20 rounded bg-surface px-2 py-1 text-xs text-muted-foreground"
              >
                正在计算诊断…
              </p>
            )}
          <div className="h-full min-h-0">
            <EditorCanvasStage
              onViewConcept={glossary.view}
              chain={{
                enabled: chain.enabled,
                busy: chain.busy,
                snapshot: chain.snapshot,
                network: currentAnalysis?.preview.network,
                focusedStep: chain.focusedStep ?? chainTarget?.ref ?? null,
                activeTarget: chainTarget,
                focusStep: chain.focusStep,
                openStep:
                  deliveryDebugAnalysis && graphFlow
                    ? (step) =>
                        openStepDebug(
                          graphFlow.storyId,
                          {
                            mode: 'positive',
                            stepRef: step.ref,
                            routeId: step.routeId,
                          },
                          '[data-workbench-trigger="companion"]',
                        )
                    : undefined,
              }}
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
              diagnosticsAvailable={sensors.report !== null}
              onRetryLayout={retryLayout}
              onGraphStep={selectGraphStep}
              readingRouteLabel={readingRouteLabel}
              storyScenes={storyScenes}
              activeField={activeField}
              traceHop={traceHop}
              readingScene={
                !story.stale &&
                story.scene?.stepIndex === surfaces.activeFlowStep
                  ? story.scene
                  : undefined
              }
              onOpenStepDebug={
                graphFlow && graphDebugStep
                  ? () =>
                      openStepDebug(
                        graphFlow.storyId,
                        graphDebugStep,
                        '[data-workbench-trigger="companion"]',
                      )
                  : undefined
              }
              onNavigateGraphStory={(flowId, sequence, label) => {
                const step = playback.localFlows
                  .find((flow) => flow.flowId === flowId)
                  ?.steps.find((step) => step.sequence === sequence);
                if (step)
                  locateGraphStory({ flowId, stepKey: step.ref }, label);
              }}
              storyLocationAction={
                tool.visit?.target.kind === 'entity'
                  ? toolReturnButton
                  : state.selection.kind === 'entities' &&
                    state.selection.nodeIds.length === 1 && (
                      <EntityStoryLocation
                        key={state.selection.primaryId}
                        label="定位关联故事"
                        targets={entityStoryTargets.get(
                          state.selection.primaryId,
                        )}
                        onLocate={(target) => locateGraphStory(target)}
                      />
                    )
              }
            />
          </div>
        </CompanionGraphPane>
        {activeOverlay && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="关闭临时侧栏"
            onClick={layout.closeOverlay}
            className="absolute inset-0 z-45 bg-foreground/25"
          />
        )}
      </div>
      <ChainDebugDrawer
        open={
          (!!glossaryPreview ||
            (engineering &&
              surfaces.chainDebugOpen &&
              chainAvailable &&
              !externalConflict)) &&
          !isDeliveryOpen &&
          !glossaryOpen &&
          !tool.leavingGlossary
        }
        onOpenChange={(open) => {
          if (!open && glossaryPreview) returnToTool();
          else if (!open) surfaces.hideChainDebug();
        }}
        onCloseAutoFocus={(event) =>
          surfaces.restoreSurfaceFocus(event, 'chain')
        }
      >
        <ChainStepDrawer
          {...glossary.chain}
          glossaryPreview={glossaryPreview}
          opening={
            chainOpening?.revision === currentAnalysis?.revision &&
            chainOpening?.flowId === chainFlowId
              ? chainOpening?.intent
              : undefined
          }
          openingVersion={chainOpening?.version}
          chain={chain}
          report={chainReport}
          canRetryAcrossRevisions={
            !!deliveryDebugAnalysis &&
            !checking &&
            checkCurrent &&
            !findings.some(({ blocking }) => blocking)
          }
          analysis={glossaryPreview ? deliveryDebugAnalysis : currentAnalysis}
          flowId={chainFlowId}
          target={chainTarget}
          targets={chainTargets}
          selectStep={selectChainStep}
          mode={chainMode}
          revision={state.persistenceRevision}
          onModeChange={(mode) => {
            if (
              chainOpening?.intent.mode === 'negative' &&
              mode !== 'negative'
            ) {
              const { stepRef, sequence, routeId } = chainOpening.intent;
              setChainOpening({
                ...chainOpening,
                intent: { mode: 'positive', stepRef, sequence, routeId },
              });
            }
            openChain(mode);
          }}
          domain={!!domain}
          domainStory={lifecycle}
          stale={glossaryPreview ? !deliveryDebugAnalysis : story.stale}
          projection={
            !story.stale && story.analysis.kind === 'ready'
              ? story.projection
              : undefined
          }
          entityLabel={(id) => state.graph.getEntity(id)?.label ?? id}
          chooseFlow={(id) => {
            setChainOpening(undefined);
            playback.selectFlow(id);
          }}
          onOpenCentralContract={chainTarget ? openCentralContract : undefined}
          returnAction={
            (glossaryPreview || tool.visit?.target.kind === 'debug') &&
            tool.label
              ? { label: tool.label, run: returnToTool }
              : undefined
          }
          onDiagnostics={(ref) => {
            if (!chainFlowId) return;
            const diagnosticStep = chainTargets.find(
              (step) => step.ref === ref,
            );
            surfaces.suspendChainDebug();

            setDiagnosticFocus({
              request: surfaces.deliveryCheckRequest + 1,
              flowId: chainFlowId,
              sequence: diagnosticStep?.sequence,
              stepRef: diagnosticStep?.ref,
            });
            showDelivery();
          }}
          onGenerateScenario={
            modelActionsBlocked
              ? undefined
              : () => generateScenario(selectedFlowId)
          }
          onRehearsalPrefix={
            modelActionsBlocked ||
            story.stale ||
            story.analysis.kind !== 'ready'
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
          deliveryError={
            state.runtimeConnected
              ? delivery.error
              : 'CLI 连接中断。已发送但未收到回执的请求执行结果未知，请先核对后端记录，再重新加载项目。'
          }
        />
      </ChainDebugDrawer>
      <DeliverySheet
        {...glossary.delivery}
        open={isDeliveryOpen}
        returnAction={
          target?.kind === 'delivery' && tool.label
            ? { label: tool.label, run: returnToTool }
            : undefined
        }
        onOpenChange={(open) => {
          if (!open && target?.kind === 'delivery') returnToTool();
          else surfaces.setDeliveryOpen(open);
        }}
        onCloseAutoFocus={(event) =>
          surfaces.restoreSurfaceFocus(event, 'delivery')
        }
        tab={deliveryTab}
        onTabChange={setDeliveryTab}
        hub={
          state.runtimeConnected
            ? delivery
            : { ...delivery, error: state.reloadError }
        }
        onGenerateStory={
          modelActionsBlocked
            ? undefined
            : (entityId, capability) => {
                closeDeliveryForAction();
                void modeling.dispatchIntent({
                  focus: { kind: 'entities', nodeIds: [entityId] },
                  prompt: `请为「${capability}」补充一条可执行的故事。查阅操作请创建独立 read_story，写操作请使用业务或领域故事，复用已有前置步骤并运行 run_sensors。`,
                  sketch: false,
                });
              }
        }
        initialStoryId={selectedFlowId}
        initialStepRef={currentRef}
        preserveSelectionOnOpen={surfaces.returningToDelivery}
        openDocumentation={
          state.runtimeConnected &&
          state.persistenceId &&
          currentAnalysis &&
          !externalConflict
            ? async (target) => {
                if (state.session.revision() !== currentAnalysis.revision)
                  throw Error('接口预览已过期，请重新打开当前接口。');
                const result =
                  await window.evidenceAPI.projects.openDocumentation({
                    ...target,
                    handle: state.persistenceId!,
                    revision: currentAnalysis.revision,
                    modelDigest: currentAnalysis.modelDigest,
                    openApiDigest: digestBytes(
                      prettyCanonicalJson(currentAnalysis.openapi),
                    ),
                  });
                if (!result.success) throw Error(result.error);
              }
            : undefined
        }
        openTarget={deliveryTarget}
        checkRequest={surfaces.deliveryCheckRequest}
        checkCurrent={checkCurrent}
        checkError={checkError}
        checkContext={
          missingDiagnosticStep ? (
            <p role="status">原步骤已移除，已切换到全局检查。</p>
          ) : (
            diagnosticFocus &&
            focusedDeliveryTitle && (
              <DeliveryStepContext
                title={focusedDeliveryTitle}
                binding={diagnosticBinding}
                route={
                  diagnosticRoute &&
                  diagnosticRoute.method.toUpperCase() +
                    ' ' +
                    diagnosticRoute.path
                }
                progress={localProgress}
                hasExample={
                  readiness &&
                  !readiness.ownGaps.some((gap) => gap.category === 'example')
                }
                current={!!currentAnalysis && !checking && diagnosticsComplete}
                pending={
                  inbox.filter(
                    (item) =>
                      item.flowId === diagnosticFocus.flowId &&
                      item.kind === 'assumption',
                  ).length
                }
                findings={stepFindings(focusedStepFindings)}
                frontier={firstDeliveryGap}
                onLocate={
                  frontierBinding && !externalConflict
                    ? () =>
                        visitStory('check', {
                          flowId: diagnosticFocus.flowId,
                          stepKey: frontierBinding.ref,
                          source: 'diagnostic',
                        })
                    : undefined
                }
                onDebug={
                  focusedDebugIntent &&
                  (() =>
                    openDeliveryStepDebug(
                      diagnosticFocus.flowId,
                      focusedDebugIntent,
                    ))
                }
              />
            )
          )
        }
        stories={[...storyProgress.values()].filter(
          ({ id }) =>
            !currentAnalysis?.storyFlows.find(({ storyId }) => storyId === id)
              ?.journey,
        )}
        sync={deliverySync}
        acceptance={artifacts?.acceptance ?? null}
        findings={
          diagnosticFocus && !missingDiagnosticStep
            ? stepFindings([
                ...focusedStepFindings,
                ...(firstDeliveryGap
                  ? (findingsByStep
                      .get(diagnosticFocus.flowId)
                      ?.get(firstDeliveryGap) ?? [])
                  : []),
                ...findings,
              ])
            : findings
        }
        checking={checking}
        onCheck={checkAgain}
        onHealthAction={handleHealthAction}
        canDebug={(finding) => !!diagnosticDebugIntent(finding.story)}
        busy={modelActionsBlocked || externalConflict}
        canLocate={(finding) =>
          !externalConflict &&
          (finding.assumptionId
            ? inbox.some(
                ({ kind, id, stepKey }) =>
                  kind === 'assumption' &&
                  id === finding.assumptionId &&
                  !!stepKey,
              )
            : finding.story
              ? playback.localFlows.some(
                  ({ flowId, steps }) =>
                    flowId === finding.story?.flowId &&
                    steps.some(
                      ({ sequence, stepId }) =>
                        sequence === finding.story?.sequence &&
                        stepId === finding.story.stepId,
                    ),
                )
              : (!!finding.sensor &&
                  resolveIssueTarget(finding.sensor) !== null) ||
                (!!finding.entityId &&
                  state.semantics.nodeById.has(finding.entityId)))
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
                if (modelActionsBlocked || externalConflict) return;
                closeDeliveryForAction();
                stageRepair(blockers, true);
              }
        }
        pendingPersistence={pendingPersistence}
        externalChange={externalConflict}
        onJumpToFrontier={({ storyId, stepId, sequence }) => {
          const binding = currentAnalysis?.storyFlows
            .find((flow) => flow.storyId === storyId)
            ?.steps.find(
              (step) => step.stepId === stepId && step.sequence === sequence,
            );
          if (binding)
            visitStory('bruno', {
              flowId: storyId,
              stepKey: binding.ref,
              source: 'diagnostic',
            });
        }}
        onFocusEntity={(entityRef, lens) =>
          visitEntity(deliveryTab, entityRef, lens)
        }
        onLocateStory={(flowId, stepRef, fieldName) =>
          visitStory(deliveryTab, {
            flowId,
            stepKey: stepRef,
            fieldName,
            source: 'receipt',
            engineering: true,
          })
        }
        acceptanceReceipts={
          deliveryDebugAnalysis &&
          chain.revision === state.persistenceRevision &&
          chain.snapshot?.flowId === chainFlowId
            ? acceptanceReceipts(chain.snapshot, chain.target)
            : null
        }
        onDebugStep={openDeliveryStepDebug}
        renderScenarioAction={(storyId) => (
          <Button
            type="button"
            variant="outline"
            size="xs"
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
      <ConceptGlossaryDialog
        {...glossary.reading}
        workspaceId={projection.handle}
        records={searchRecords}
        open={glossaryOpen}
        onClose={glossary.close}
        onReturn={glossary.close}
        returnLabel={
          target?.kind === 'glossary'
            ? tool.label
            : selectedFlowId
              ? '返回故事'
              : '返回画布'
        }
        onCloseAutoFocus={(event) =>
          surfaces.restoreSurfaceFocus(event, 'glossary')
        }
        projectName={state.project.name}
        diagnostics={sensors.report ? diagnostics : null}
        diagnosticsComplete={diagnosticsComplete}
        diagnosticsNotice={diagnosticsNotice}
        routes={glossarySearchRoutes}
        initiallyTechnical={engineering}
        onAsk={
          modelActionsBlocked
            ? undefined
            : (question) => {
                tool.open(
                  {
                    source: 'glossary',
                    target: { kind: 'conversation' },
                    reading: glossary.reading,
                  },
                  () => {
                    const contextId = glossaryQuestion.open(question);
                    if (contextId) return { kind: 'conversation', contextId };
                    setAnnouncement(
                      '当前无法发起解读，请核对模型版本和 AI 配置。',
                    );
                    surfaces.restoreGlossary();
                    return false;
                  },
                );
              }
        }
        onRevealOnGraph={(id) =>
          handoffTool('glossary', { kind: 'entity', entityId: id }, () => {
            if (!state.graph.getEntity(id)) return false;
            surfaces.suspendChainDebug();
            revealOnGraph(id);
            return true;
          })
        }
        onLocateStory={locateGlossaryStory}
        canDebug={(item) => !item.read && !!glossary.binding(item)?.routeId}
        onDebug={debugGlossaryStep}
        canViewContract={(item) => !!glossaryRoute(item)}
        onViewContract={(item) => {
          const routeId = glossaryRoute(item);
          if (routeId)
            openGlossaryContract(routeId, item.entityId, item.attribute, item);
        }}
        onViewRoute={deliveryDebugAnalysis ? openGlossaryContract : undefined}
        renderStoryAction={(id) => {
          const locations = entityStoryTargets.get(id);
          return (
            <>
              <EntityStoryLocation
                label="查看故事"
                targets={locations}
                onLocate={({ flowId, stepKey }) => {
                  if (stepKey)
                    locateGlossaryStory({ flowId, stepKey, entityId: id });
                }}
              />
              <EntityStoryLocation
                label="链式联调"
                targets={locations?.filter(
                  ({ flowId, stepKey }) =>
                    stepKey && glossary.binding({ flowId, stepKey }),
                )}
                onLocate={({ flowId, stepKey }) => {
                  if (stepKey) debugGlossaryStep({ flowId, stepKey });
                }}
              />
            </>
          );
        }}
      />
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        commands={[
          ...commands.filter(
            ({ category, id, disabled }) =>
              category && (id !== 'ai-settings' || !disabled),
          ),
          ...contextualCommands,
        ]}
        targets={commandTargets}
        storyIndex={storySearchIndex}
        onOpenStory={(result) => openSearchResult(result, 'command')}
        onFocusTarget={(id) => {
          const target = state.semantics.nodeById.get(id);
          if (!target) return;
          revealOnGraph(id);
          setAnnouncement(`已定位「${target.entity.label}」`);
        }}
        restoreFocus={focusCommandTrigger}
      />
      {shortcutsOpen && (
        <WorkbenchShortcutHelp
          commands={commands}
          onClose={() => setShortcutsOpen(false)}
        />
      )}
      <span role="status" className="sr-only">
        {announcement}
      </span>
      <Toaster />
      {supportService && supportCredential && (
        <SupportingSourceDialog
          key={JSON.stringify([supportService.id, supportCredential.id])}
          title={supportService.label + ' · ' + supportCredential.label}
          credential={supportCredential}
          onClose={() => setSupportSource(undefined)}
          onLocate={({ flowId, stepRef, fieldName }) => {
            const located = playback.locate({
              flowId,
              stepKey: stepRef,
              fieldName,
              source: 'receipt',
              viaLabel: supportService.label + ' · ' + supportCredential.label,
            });
            if (located) showLocatedStory();
            return located;
          }}
        />
      )}
      {readStory && (
        <WorkbenchDialog
          size="lg"
          open
          busy={false}
          title="查阅权限"
          description={readStory.title}
          onClose={() => {
            setReadStoryId(undefined);
            if (target?.kind === 'read') returnToTool();
          }}
        >
          {target?.kind === 'read' && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => {
                setReadStoryId(undefined);
                returnToTool();
              }}
            >
              {tool.label}
            </Button>
          )}
          <ReadStoryPermissionsView
            story={readStory}
            selectedStepRef={
              target?.kind === 'read' ? target.stepKey : undefined
            }
            graph={state.graph}
            routes={currentAnalysis?.reviewRoutes}
            readBindings={currentAnalysis?.readBindings}
            onEditPermissions={(target) => {
              setReadStoryId(undefined);
              setDeliveryTarget(target);
              setDeliveryTab('openapi');
              showDeliveryWorkspace();
            }}
          />
        </WorkbenchDialog>
      )}
      {reviewList && (
        <StoryReviewList
          flowId={reviewList.flowId}
          restore={reviewList.restore}
          disputes={state.document.disputes}
          title={reviewList.flowId ? '本故事审阅清单' : '审阅收件箱'}
          items={
            reviewList.flowId
              ? (storyTriage ?? [])
              : [...inbox, ...reviewHistory]
          }
          assumptions={state.document.assumptions ?? []}
          blockedIds={review.blockedAssumptions}
          questions={
            reviewList.flowId
              ? review.questions.filter(
                  ({ flowId }) => flowId === reviewList.flowId,
                )
              : review.questions
          }
          onVerifyQuestion={review.verifyQuestion}
          onLocateQuestion={(item, anchor) => {
            const flow = state.flows.find(
              ({ flowId }) => flowId === item.flowId,
            );
            const step = flow?.steps.find(
              ({ storyId, stepId, sequence }) =>
                storyId === item.storyId &&
                stepId === item.stepId &&
                sequence === item.sequence,
            );
            if (
              !flow ||
              !step ||
              !playback.locate({
                flowId: flow.flowId,
                stepKey: step.ref,
                fieldName: item.fieldName,
                source: 'receipt',
              })
            )
              return false;
            reviewAnchor.current = {
              flowId: reviewList.flowId,
              restore: anchor,
            };
            if (reviewList.flowId)
              tool.open({
                source: 'review',
                target: {
                  kind: 'story',
                  flowId: flow.flowId,
                  stepRef: step.ref,
                  fieldName: item.fieldName,
                },
              });
            setReviewList(undefined);
            return true;
          }}
          busy={modelActionsBlocked}
          onClose={() => setReviewList(undefined)}
          onLocate={(item, anchor) => {
            if (!openTriageItem(item)) return false;
            reviewAnchor.current = {
              flowId: reviewList.flowId,
              restore: anchor,
            };
            if (reviewList.flowId)
              tool.open({
                source: 'review',
                target: {
                  kind: 'story',
                  flowId: item.flowId,
                  stepRef: item.stepKey,
                },
              });
            setReviewList(undefined);
            return true;
          }}
          onConfirm={
            reviewList.flowId === selectedFlowId ? confirmBatch : undefined
          }
        />
      )}
    </div>
  );
};
