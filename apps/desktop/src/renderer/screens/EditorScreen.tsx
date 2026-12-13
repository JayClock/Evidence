import {
  DomainFocusCanvas,
  LiveChainProvider,
} from '@evidence/desktop-feature-canvas';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, GitBranch, Sparkles } from 'lucide-react';
import { createModelSession, primaryNodeIdOf } from '@evidence/model-session';
import {
  projectBoundaryIndependence,
  alignStoryVariations,
  projectModelStories,
  variationExamples,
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
import { ProblemsPanel } from '@evidence/desktop-feature-diagnostics';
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
  type StoryReviewJump,
} from '@evidence/desktop-feature-story';
import {
  DeliverySheet,
  useDeliveryHub,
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
import { EngineeringInspectorRail } from './editor/EngineeringInspectorRail';
import { StoryReviewStage } from './editor/StoryReviewStage';
import { WorkbenchTopBar } from './editor/WorkbenchTopBar';
import { EngineeringHealthPanel } from './editor/EngineeringHealthPanel';
import { StoryFirstStage } from './editor/StoryFirstStage';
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
  const [model] = useState(() =>
    createModelSession({ document: initialDocument }),
  );
  const ai = useAiConfiguration();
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
    showEngineering,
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
  const [deliveryTab, setDeliveryTab] = useState<'openapi' | 'bruno'>(
    'openapi',
  );
  const deliveryHandoff = useRef(false);
  const [dockHost, setDockHost] = useState<HTMLDivElement | null>(null);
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
  const { pause } = story;
  const [reviewJump, setReviewJump] = useState<StoryReviewJump>();
  const openReview = (
    jump: Omit<StoryReviewJump, 'nonce'>,
    stepId?: string,
  ) => {
    const { flowId } = jump;
    const sequence =
      jump.sequence ??
      (stepId === undefined
        ? undefined
        : playback.localFlows
            .find((flow) => flow.flowId === flowId)
            ?.steps.find(
              (step) => step.storyId === flowId && step.stepId === stepId,
            )?.sequence);
    story.pause();
    surfaces.enterStoryReview(flowId, sequence);
    if (sequence !== undefined) {
      const step = playback.localFlows
        .find((flow) => flow.flowId === flowId)
        ?.steps.find((item) => item.sequence === sequence);
      if (step) navigation.focusNode(step.entityId);
    }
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
  const pendingAssumptions = useMemo(
    () =>
      (state.document.assumptions ?? []).filter(
        ({ status, impact }) => status === 'ai_assumed' && impact === 'high',
      ),
    [state.document.assumptions],
  );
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
  const unresolvedDisputes = useMemo(
    () =>
      (state.document.disputes ?? []).filter(
        ({ status }) => status !== 'accepted',
      ),
    [state.document.disputes],
  );
  const pendingCount = pendingAssumptions.length + unresolvedDisputes.length;
  const [lastReviewedAssumption, setLastReviewedAssumption] =
    useState<string>();
  const [lastReviewedDispute, setLastReviewedDispute] = useState<string>();
  const reviewPending = () => {
    const targets = pendingAssumptions.filter(
      ({ targetRefs }) => targetRefs.length > 0,
    );
    const previous = targets.findIndex(
      ({ id }) => id === lastReviewedAssumption,
    );
    const next = targets[(previous + 1) % targets.length];
    if (next) {
      setLastReviewedAssumption(next.id);
      openAssumption(next);
      return;
    }
    const previousDispute = unresolvedDisputes.findIndex(
      ({ id }) => id === lastReviewedDispute,
    );
    const dispute =
      unresolvedDisputes[(previousDispute + 1) % unresolvedDisputes.length];
    if (!dispute) return;
    const flows = playback.localFlows.filter(({ steps }) =>
      steps.some((step) =>
        dispute.evidenceChain.some(
          ({ stepRef }) =>
            step.storyId === stepRef.storyId && step.stepId === stepRef.stepId,
        ),
      ),
    );
    const flow =
      flows.find(({ flowId }) => flowId === selectedFlowId) ??
      flows.find(
        ({ flowId }) => flowId === dispute.evidenceChain[0]?.stepRef.storyId,
      ) ??
      flows[0];
    setLastReviewedDispute(dispute.id);
    if (flow)
      openReview({
        target: 'dispute',
        flowId: flow.flowId,
        disputeId: dispute.id,
        sequence: flow.steps.find(
          ({ storyId, stepId }) =>
            storyId === dispute.fieldTarget?.targetStepRef.storyId &&
            stepId === dispute.fieldTarget.targetStepRef.stepId,
        )?.sequence,
      });
  };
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
  const { commands, commandTargets, paletteOpen, setPaletteOpen } =
    useWorkspaceCommands(
      session,
      surfaces,
      modeling,
      playback,
      navigation.requestZoom,
      sensors,
      pendingCount > 0 ? reviewPending : undefined,
    );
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
    <div className="flex shrink-0 flex-wrap gap-1">
      <Button
        size="xs"
        variant="outline"
        onClick={() => surfaces.inspectEngineering('chain')}
      >
        <GitBranch aria-hidden="true" className="size-3.5" /> 链式联调
      </Button>
      <Button
        size="xs"
        variant="ghost"
        onClick={() => surfaces.inspectEngineering('contract')}
      >
        工程检查
      </Button>
    </div>
  );
  const domainStories = (state.document.domainStories ?? []).filter(
    (item) => item.contextRef === domain?.contextRef,
  );
  const lifecycle =
    domainStories.find((item) => item.id === domain?.domainStoryId) ??
    domainStories[0];
  useLayoutEffect(() => {
    if (domain || isDeliveryOpen || ledgerOpen) pause();
  }, [domain, isDeliveryOpen, ledgerOpen, pause]);
  const flowId = domain
    ? lifecycle?.id
    : storyFlows?.find(({ storyId }) => storyId === selectedFlowId)?.storyId;
  const storyReadiness = delivery.analysis?.storyReadiness;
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
    engineering &&
    surfaces.chainDebugOpen &&
    surfaces.engineeringTab === 'chain' &&
    !delivery.stale;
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
      ? `请以所选验收场景「${story.title}」（故事 ID ${story.id}）为依据，核对异常处置和负向边界。业务违约用 fork_story 续写完整补偿；纯技术拒收由验收层派生，CEL 门槛反例用 update_rule 写入 counterexamples 并引用故事步骤，不要写进领域故事。`
      : '请根据当前模型的核心合同与履约对，核对端到端主流程所需的当事人、请求、确认与因果步骤。为已确认的业务流程用 create_story 提交完整故事，填写唯一 id、title、type: "story"、kind: "primary"、合同 primaryContextRef 和 steps，使其可投影为 HTTP / Bruno 验收用例。';
    playback.story.pause();
    closeDelivery();
    showReview();
    void modeling.dispatchIntent({
      focus: { kind: 'canvas' },
      prompt,
      sketch: false,
    });
  };

  const resolveNegativeCoverage = (issue: SensorIssue) => {
    const target =
      issue.targetNodeId && state.graph.getEntity(issue.targetNodeId);
    if (!target) return;
    story.pause();
    layout.closeProblemsPanel();
    showEngineering();
    const ruleRef = issue.negativeCoverage?.ruleRef;
    void modeling.dispatchIntent({
      focus: { kind: 'entities', nodeIds: [target.id] },
      prompt: `请为「${target.label}」起草一条 CEL 规则反例。${ruleRef ? `相关规则 ${ruleRef}。` : ''}${issue.message} 请引用正向故事步骤，并核对触发条件和拒收结果。`,
      sketch: false,
    });
  };

  const problemsPanel = layout.isProblemsPanelOpen ? (
    <ProblemsPanel
      report={sensors.report}
      reportStale={diagnosticsStale}
      reportLoading={sensors.loading}
      reportError={sensors.error}
      activeIssueId={layout.activeIssueId}
      docked
      canFocusIssue={(issue) => resolveIssueTarget(issue) !== null}
      onFocusIssue={(issue) => {
        layout.openProblemsWithIssue(issue.issueId);
        focusIssue(issue);
        surfaces.inspectEngineering('contract');
      }}
      onResolveNegativeCoverage={
        modelActionsBlocked ? undefined : resolveNegativeCoverage
      }
      onRerun={() => void sensors.refresh()}
      onClose={layout.closeProblemsPanel}
    />
  ) : null;

  return (
    <LiveChainProvider
      api={window.evidenceAPI.chainDebug}
      graph={state.graph}
      enabled={chainEnabled}
      request={chainEnabled ? chainRequest : undefined}
      network={delivery.analysis?.preview.network}
      activeFlowStep={surfaces.activeFlowStep}
      focusEntity={(id) => {
        surfaces.inspectEngineering('chain');
        if (domain) {
          state.session.select(id);
          return;
        }
        const step = playback.localFlows
          .find((trace) => trace.flowId === selectedFlowId)
          ?.steps.find(
            ({ entityId, origin }) => entityId === id && origin === 'local',
          );
        if (step) playback.chooseStep(step.sequence);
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
          pendingAssumptionCount={pendingAssumptions.length}
          unresolvedDisputeCount={unresolvedDisputes.length}
          reviewPending={reviewPending}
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
          checking={!!modeling.hardening.active || delivery.loading}
          onRetryCheck={
            !modeling.hardening.active &&
            story.projection?.prefixProgress?.frontierCategory === 'hardening'
              ? modeling.hardening.retry
              : undefined
          }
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
            className="col-start-1 row-start-1 min-h-0 min-w-0"
            hidden={!layout.sidebarOpen}
          >
            <FlowNavigatorRail
              pendingCount={pendingCount}
              onReviewPending={reviewPending}
              flowProgress={flowProgress}
              terminalWorkObjectRefs={terminalWorkObjectRefs}
              coverage={storyFlows}
              frontierFlowIds={frontierFlowIds}
              stories={state.document.stories}
              journeys={journeys}
              contextLabels={contextLabels}
              contextKinds={contextKinds}
              domainStories={state.document.domainStories}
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
              flow={navigation.flowHighlight}
              selectedStoryId={selectedFlowId}
              activeStep={surfaces.activeFlowStep}
              onSelectFlow={(id) => {
                surfaces.setStoryViewMode('script');
                playback.selectFlow(id);
              }}
              canPlay={playback.controls.canPlay && !story.isPlaying}
              onPlay={playback.togglePlayback}
              onSelectStep={(sequence) => {
                playback.chooseStep(sequence);
              }}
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
          <StoryFirstStage>
            {domain && boundary && (
              <DomainBoundaryZoomView
                title={
                  contextLabels.get(domain.contextRef) ?? domain.contextRef
                }
                parentTitle={story.projection?.storyTitle}
                boundary={boundary}
                stories={domainStories}
                activeRef={domain.stepRef}
                label={(id) => state.graph.getEntity(id)?.label ?? id}
                onBack={surfaces.exitDomain}
                onSelectStep={(item, step) =>
                  surfaces.selectDomainStep(
                    item.id,
                    step.entityRef,
                    `${item.id}#${step.id}`,
                  )
                }
                engineeringRoute={
                  engineering
                    ? (step) => {
                        const method = {
                          create: 'POST',
                          read: 'GET',
                          update: 'PATCH',
                          replace: 'PUT',
                          delete: 'DELETE',
                        }[step.operation];
                        const route = delivery.analysis?.candidateRoutes.find(
                          (route) =>
                            route.entityRef === step.entityRef &&
                            route.selected &&
                            route.method.toUpperCase() === method &&
                            (step.operation !== 'read' ||
                              route.responseShape === 'item'),
                        );
                        return route ? `${method} ${route.path}` : undefined;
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
                stageActions={
                  <>
                    {selectedFlowId &&
                      story.projection?.source === 'authored' && (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            pause();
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
            <div
              className="pointer-events-none absolute inset-x-2 bottom-3 z-20 flex justify-center"
              ref={setDockHost}
            />
          </StoryFirstStage>
          {layout.companionGraphOpen && (
            <WorkbenchSplitter
              side="companion"
              width={layout.companionWidth}
              onResize={layout.setCompanionWidth}
            />
          )}
          <CompanionGraphPane open={layout.companionGraphOpen}>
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
                quickMutate={quickMutate}
                routeLabels={routeLabels}
                dockHost={dockHost}
                initialPrompt={initialPrompt}
                startAiDraft={startAiDraft}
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
          onEscape={() => {
            if (selectedFlowId && surfaces.engineeringTab === 'contract')
              surfaces.restoreStepReceipt();
          }}
        >
          <EngineeringInspectorRail
            analysis={delivery.analysis}
            deliveryStale={delivery.stale}
            debugFlowId={flowId}
            activeReadiness={activeReadiness}
            onOpenDeliveryCandidates={() => {
              setDeliveryTab('openapi');
              showDelivery();
            }}
            onChooseDebugFlow={playback.selectFlow}
            onNavigateStory={playback.navigateStory}
            entityToStories={playback.entityToStories}
            onGenerateScenario={
              modelActionsBlocked
                ? undefined
                : () => generateScenario(selectedFlowId)
            }
            selectionError={delivery.error}
            onPlayStory={(storyId) => {
              if (storyId) playback.openStory(storyId);
              else playback.playCoreStory();
            }}
            state={state}
            surfaces={surfaces}
            modeling={modeling}
            story={story}
            activeWorkObject={
              playback.localFlows
                .find(({ flowId }) => flowId === selectedFlowId)
                ?.steps.find(
                  ({ sequence }) => sequence === surfaces.activeFlowStep,
                )?.entityId
            }
            quickMutate={quickMutate}
            revealOnGraph={revealOnGraph}
            gateReport={diagnosticsStale ? null : sensors.report}
            health={
              <EngineeringHealthPanel
                state={state}
                surfaces={surfaces}
                modeling={modeling}
                story={story}
                revealOnGraph={revealOnGraph}
                problems={problemsPanel}
                problemCount={
                  !diagnosticsStale && sensors.report
                    ? sensors.report.blockCount + sensors.report.warnCount
                    : undefined
                }
              />
            }
          />
        </ChainDebugDrawer>
        <DeliverySheet
          open={isDeliveryOpen}
          onOpenChange={surfaces.setDeliveryOpen}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (!deliveryHandoff.current) restoreCanvasFocus(event);
            deliveryHandoff.current = false;
          }}
          tab={deliveryTab}
          onTabChange={setDeliveryTab}
          hub={delivery}
          initialStoryId={selectedFlowId}
          sync={deliverySync}
          acceptance={artifacts?.acceptance ?? null}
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
            if (lens === 'engineering') surfaces.inspectEngineering('contract');
            else showReview();
            focusNode(entityRef);
          }}
          onDebugFlow={(id, entityRef, sequence) => {
            closeDelivery();
            story.pause();
            playback.selectFlow(id, sequence);
            surfaces.inspectEngineering('chain');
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
