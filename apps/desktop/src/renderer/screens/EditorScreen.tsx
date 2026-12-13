import { DomainStoryDrawer } from './editor/DomainStoryDrawer';
import {
  DomainFocusCanvas,
  LiveChainProvider,
} from '@evidence/desktop-feature-canvas';
import { useLayoutEffect, useMemo, useState } from 'react';
import { PanelLeftOpen, Sparkles } from 'lucide-react';
import { createModelSession, primaryNodeIdOf } from '@evidence/model-session';
import type { FlowPrefixProgress, SensorIssue } from '@evidence/model-core';
import { useCanvasQuickMutations } from './editor/useCanvasQuickMutations';
import {
  isContextEntity,
  type Assumption,
  type DomainModelDocument,
} from '@evidence/schema';
import type { EvidenceProjectSummary } from '@evidence/desktop-contracts/projects';
import { BottomStatusBar } from '../components/BottomStatusBar';
import { ProblemsPanel } from '@evidence/desktop-feature-diagnostics';
import { CommandPalette } from '../components/command/CommandPalette';
import {
  DomainLedgerTable,
  useEntityLedger,
} from '@evidence/desktop-feature-ledger';
import { ReviewSidebar } from '../components/layout/ReviewSidebar';
import { ReviewInboxSection } from '../components/layout/ReviewInboxSection';
import type { StoryReviewJump } from '@evidence/desktop-feature-story';
import {
  DeliveryHub,
  useDeliveryHub,
} from '@evidence/desktop-feature-delivery';
import { Button, Toaster } from '@evidence/desktop-ui-kit';
import { useMcpBridge } from '../state/useMcpBridge';
import { useAiConfiguration } from '../state/AiConfiguration';
import { AgentSessionProvider } from '../state/AgentSessionState';
import { useEditorSession } from '../state/useEditorSession';
import { EditorCanvasStage } from './editor/EditorCanvasStage';
import { EngineeringInspectorRail } from './editor/EngineeringInspectorRail';
import { StoryReviewStage } from './editor/StoryReviewStage';
import { InlineAiCommandBar } from './editor/InlineAiCommandBar';
import { EditorHeader, EngineeringToolbar } from './editor/EditorHeader';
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
    ledgerActive,
    selectedFlowId,
    workbenchMode,
    showReview,
    showEngineering,
    showDelivery,
    companionCanvasOpen,
    toggleCompanionCanvas,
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
  const isDeliveryOpen = workbenchMode === 'delivery';
  const [openDeliveryCandidates, setOpenDeliveryCandidates] = useState(false);
  useLayoutEffect(() => {
    if (!isDeliveryOpen) setOpenDeliveryCandidates(false);
  }, [isDeliveryOpen]);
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
    target: StoryReviewJump['target'],
    flowId: string,
    stepId?: string,
    assumptionId?: string,
    sequenceHint?: number,
  ) => {
    const sequence =
      sequenceHint ??
      (stepId === undefined
        ? undefined
        : playback.localFlows
            .find((flow) => flow.flowId === flowId)
            ?.steps.find(
              (step) => step.storyId === flowId && step.stepId === stepId,
            )?.sequence);
    story.pause();
    if (sequence !== undefined) surfaces.openCompanionCanvas();
    surfaces.enterStoryReview(flowId, sequence);
    setReviewJump((current) => ({
      target,
      flowId,
      sequence,
      assumptionId,
      nonce: (current?.nonce ?? 0) + 1,
    }));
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
      openReview('assumption', target.storyId, target.stepId, assumption.id);
  };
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
  const engineering = surfaces.canvasLens === 'engineering';
  const storyFlows = delivery.analysis?.storyFlows;
  const domain = surfaces.domainFocus;
  const domainStories = (state.document.domainStories ?? []).filter(
    (item) => item.contextRef === domain?.contextRef,
  );
  const lifecycle =
    domainStories.find((item) => item.id === domain?.storyId) ??
    domainStories[0];
  useLayoutEffect(() => {
    if (domain || isDeliveryOpen || ledgerActive) story.pause();
  }, [domain, isDeliveryOpen, ledgerActive, story.pause]);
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
  const chainEnabled = engineering && !delivery.stale;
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
    ledgerActive,
    delivery.analysis?.reviewRoutes,
  );
  const generateScenario = (storyId: string | null) => {
    const story = state.document.stories.find(({ id }) => id === storyId);
    const prompt = story
      ? `请以所选验收场景「${story.title}」（故事 ID ${story.id}）为依据，核对异常处置和负向边界。业务违约用 fork_story 续写完整补偿；纯技术拒收由验收层派生，CEL 门槛反例用 update_rule 写入 counterexamples 并引用故事步骤，不要写进领域故事。`
      : '请根据当前模型的核心合同与履约对，核对端到端主流程所需的当事人、请求、确认与因果步骤。为已确认的业务流程用 create_story 提交完整故事，填写唯一 id、title、type: "story"、kind: "primary"、合同 primaryContextRef 和 steps，使其可投影为 HTTP / Bruno 验收用例。';
    playback.story.pause();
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

  const problemsPanel =
    engineering && layout.isProblemsPanelOpen ? (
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
      enabled={engineering}
      request={chainEnabled ? chainRequest : undefined}
      network={delivery.analysis?.preview.network}
      activeFlowStep={surfaces.activeFlowStep}
      focusEntity={(id) => {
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
        <EditorHeader
          state={state}
          surfaces={surfaces}
          modeling={modeling}
          story={story}
          openCommands={() => setPaletteOpen(true)}
          onReviewAssumptions={(flowId) => openReview('assumption', flowId)}
        />

        {liveModel.error === null ? null : (
          <p role="alert">实时诊断同步失败：{liveModel.error}</p>
        )}

        <div className="relative flex min-h-0 flex-1">
          <div className="w-[236px] shrink-0" hidden={!layout.sidebarOpen}>
            <ReviewSidebar
              inbox={
                <ReviewInboxSection
                  pending={pendingAssumptions}
                  stories={state.document.stories}
                  onOpen={openAssumption}
                />
              }
              onCollapse={layout.toggleSidebar}
              flowProgress={flowProgress}
              terminalWorkObjectRefs={terminalWorkObjectRefs}
              coverage={storyFlows}
              frontierFlowIds={frontierFlowIds}
              stories={state.document.stories}
              journeys={journeys}
              contextLabels={contextLabels}
              contextKinds={contextKinds}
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
              onVariation={
                selectedFlowId && story.projection?.source === 'authored'
                  ? () => openReview('variation', selectedFlowId)
                  : undefined
              }
              flow={navigation.flowHighlight}
              selectedStoryId={selectedFlowId}
              activeStep={surfaces.activeFlowStep}
              onSelectFlow={(id) => {
                if (isDeliveryOpen) showReview();
                playback.selectFlow(id);
              }}
              canPlay={playback.controls.canPlay && !story.isPlaying}
              onPlay={playback.togglePlayback}
              onSelectStep={(sequence) => {
                if (isDeliveryOpen) showReview();
                playback.chooseStep(sequence);
              }}
              onPreviewStep={surfaces.setPreviewFlowStep}
            />
          </div>
          {!layout.sidebarOpen && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="m-1 shrink-0"
              aria-label="展开审阅侧栏"
              onClick={layout.toggleSidebar}
            >
              <PanelLeftOpen aria-hidden="true" />
            </Button>
          )}

          {isDeliveryOpen && (
            <DeliveryHub
              hub={delivery}
              initialView={openDeliveryCandidates ? 'candidates' : 'openapi'}
              initialStoryId={selectedFlowId}
              sync={deliverySync}
              acceptance={artifacts?.acceptance ?? null}
              pendingPersistence={pendingPersistence}
              externalChange={externalConflict}
              onJumpToAssumption={({
                storyId,
                stepId,
                sequence,
                assumptionId,
              }) => {
                const assumption = pendingAssumptions.find(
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
                    assumption ? 'assumption' : 'step',
                    storyId,
                    stepId,
                    assumptionId,
                    sequence,
                  );
              }}
              onFocusEntity={(entityRef, lens) => {
                if (lens === 'engineering') showEngineering();
                else showReview();
                focusNode(entityRef);
              }}
              onDebugFlow={(id, entityRef, sequence) => {
                story.pause();
                playback.selectFlow(id, sequence);
                showEngineering();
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
            />
          )}
          <div
            data-region="workspace-stage"
            className="isolate min-h-0 min-w-0 flex-1 flex-col"
            style={{ display: isDeliveryOpen ? 'none' : 'flex' }}
          >
            {engineering && (
              <EngineeringToolbar
                state={state}
                surfaces={surfaces}
                modeling={modeling}
                navigation={navigation}
                story={story}
                entityLedger={entityLedger}
              />
            )}
            <div
              className={
                engineering
                  ? 'grid min-h-0 flex-1 grid-cols-[minmax(0,62fr)_minmax(0,38fr)] grid-rows-[minmax(0,1fr)_auto]'
                  : `grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] ${companionCanvasOpen ? 'grid-cols-[minmax(0,56fr)_minmax(0,44fr)]' : 'grid-cols-1'}`
              }
            >
              <div
                className="col-start-1 row-start-1 min-h-0 min-w-0"
                hidden={engineering}
              >
                <StoryReviewStage
                  state={state}
                  surfaces={surfaces}
                  modeling={modeling}
                  story={story}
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
                      playback.navigateStory(
                        storyId,
                        step.sequence,
                        '前置事实',
                      );
                  }}
                  headerAction={
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={toggleCompanionCanvas}
                      aria-controls="workbench-canvas"
                      aria-expanded={companionCanvasOpen}
                    >
                      {companionCanvasOpen ? '隐藏伴随画布' : '显示伴随画布'}
                    </Button>
                  }
                />
              </div>
              <div
                id="workbench-canvas"
                className={
                  engineering
                    ? 'col-start-1 row-start-1 min-h-0 min-w-0'
                    : 'col-start-2 row-span-2 row-start-1 min-h-0 min-w-0 border-l border-border'
                }
                hidden={ledgerActive || (!engineering && !companionCanvasOpen)}
              >
                <div className="flex h-full min-h-0 flex-col">
                  {!engineering && (
                    <div className="shrink-0 border-b border-border bg-surface px-3 py-2 text-xs font-medium">
                      业务脊梁伴随图
                    </div>
                  )}
                  <div className="min-h-0 flex-1">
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
                    />
                  </div>
                  {domain && (
                    <div className="max-h-[35%] shrink-0 overflow-auto border-t border-border">
                      <DomainStoryDrawer
                        stories={domainStories}
                        activeId={lifecycle?.id}
                        select={(storyId, entityId, stepRef) => {
                          surfaces.setDomainFocus({
                            ...domain,
                            storyId,
                            stepRef,
                          });
                          state.session.select(entityId);
                        }}
                        label={(id) => state.graph.getEntity(id)?.label ?? id}
                      />
                    </div>
                  )}
                </div>
              </div>
              {ledgerActive && (
                <div className="col-start-1 row-start-1 min-h-0 min-w-0">
                  <DomainLedgerTable
                    ledger={entityLedger}
                    selectedNodeId={primaryNodeIdOf(state.selection)}
                    onRevealOnGraph={revealOnGraph}
                  />
                </div>
              )}
              {engineering && (
                <div className="col-start-2 row-span-2 row-start-1 min-h-0 min-w-0 border-l border-border">
                  <EngineeringInspectorRail
                    analysis={delivery.analysis}
                    deliveryStale={delivery.stale}
                    debugFlowId={flowId}
                    activeReadiness={activeReadiness}
                    onOpenDeliveryCandidates={() => {
                      setOpenDeliveryCandidates(true);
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
                          ({ sequence }) =>
                            sequence === surfaces.activeFlowStep,
                        )?.entityId
                    }
                    quickMutate={quickMutate}
                    revealOnGraph={revealOnGraph}
                    gateReport={diagnosticsStale ? null : sensors.report}
                  />
                </div>
              )}
              <div className="col-start-1 row-start-2 min-w-0">
                <AgentSessionProvider
                  rootPath={project.rootPath}
                  running={modeling.agent.running}
                >
                  <InlineAiCommandBar
                    state={state}
                    surfaces={surfaces}
                    navigation={navigation}
                    modeling={modeling}
                    playback={playback}
                    quickMutate={quickMutate}
                    initialPrompt={initialPrompt}
                    startAiDraft={startAiDraft}
                  />
                </AgentSessionProvider>
              </div>
            </div>
            {engineering && (
              <div className="flex shrink-0 items-center gap-2 border-t border-border bg-surface px-3 text-xs">
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  aria-expanded={layout.isProblemsPanelOpen}
                  onClick={layout.toggleProblemsPanel}
                >
                  模型合规检查
                  {!diagnosticsStale && sensors.report
                    ? ` · ${sensors.report.blockCount + sensors.report.warnCount} 项需关注`
                    : ''}
                </Button>
                <span
                  className={
                    state.validation.valid
                      ? 'text-muted-foreground'
                      : 'text-destructive'
                  }
                >
                  {state.validation.valid
                    ? '基础检查通过'
                    : `基础检查发现 ${state.validation.issues.length} 项问题`}
                </span>
              </div>
            )}
            {problemsPanel}
          </div>
        </div>

        <BottomStatusBar
          hardeningActive={!!modeling.hardening.active}
          persistence={persistence}
          reloadError={state.reloadError}
          onReload={() => void reloadFromDisk()}
          onRetryPersistence={() => void flush()}
        />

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
