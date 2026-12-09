import { LiveChainProvider } from '@evidence/desktop-feature-canvas';
import { useLayoutEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { createModelSession, primaryNodeIdOf } from '@evidence/model-session';
import type { SensorIssue } from '@evidence/model-core';
import { useCanvasQuickMutations } from './editor/useCanvasQuickMutations';
import { type DomainModelDocument } from '@evidence/schema';
import type { EvidenceProjectSummary } from '@evidence/desktop-contracts/projects';
import { BottomStatusBar } from '../components/BottomStatusBar';
import { ProblemsPanel } from '@evidence/desktop-feature-diagnostics';
import { CommandPalette } from '../components/command/CommandPalette';
import {
  DomainLedgerTable,
  useEntityLedger,
} from '@evidence/desktop-feature-ledger';
import { ActivityRail } from '../components/layout/ActivityRail';
import { FlowDrawer } from '../components/layout/FlowDrawer';
import {
  DeliveryHub,
  useDeliveryHub,
} from '@evidence/desktop-feature-delivery';
import {
  Button,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  Toaster,
} from '@evidence/desktop-ui-kit';
import { useMcpBridge } from '../state/useMcpBridge';
import { useAiConfiguration } from '../state/AiConfiguration';
import { AgentSessionProvider } from '../state/AgentSessionState';
import { useEditorSession } from '../state/useEditorSession';
import { EditorCanvasStage } from './editor/EditorCanvasStage';
import { EngineeringChainToolbar } from './editor/EngineeringChainToolbar';
import type { ChainSnapshot } from '@evidence/desktop-contracts/chainDebug';
import { EditorDetailsRail } from './editor/EditorDetailsRail';
import { EditorHeader } from './editor/EditorHeader';
import { ProjectLoader } from './editor/ProjectLoader';
import { useCanvasNavigation } from './editor/useCanvasNavigation';
import { useEditorSurfaces } from './editor/useEditorSurfaces';
import { useEditorModeling } from './editor/useEditorModeling';
import { useEditorPlayback } from './editor/useEditorPlayback';
import { useEditorDiagnostics } from './editor/useEditorDiagnostics';
import { useWorkspaceCommands } from './editor/useWorkspaceCommands';

export const EditorScreen = ({ rootPath }: { rootPath: string }) => (
  <ProjectLoader key={rootPath} rootPath={rootPath}>
    {({ project, document, persistenceId, initialPrompt }) => (
      <EditorWorkspace
        project={project}
        initialDocument={document}
        persistenceId={persistenceId}
        initialPrompt={initialPrompt}
      />
    )}
  </ProjectLoader>
);

interface EditorWorkspaceProps {
  project: EvidenceProjectSummary;
  initialDocument: DomainModelDocument;
  persistenceId?: string;
  initialPrompt?: string;
}

const EditorWorkspace = ({
  project,
  initialDocument,
  persistenceId,
  initialPrompt,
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
    workspaceView,
    rightRail,
    setRightRailCollapsed,
    workspaceRef,
    layout,
    flowsVisible,
  } = surfaces;
  const session = useEditorSession(
    project,
    model,
    surfaces.viewMode,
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
  const { liveModel, modelActionsBlocked, patchReview } = modeling;
  const reviewPending = patchReview.review !== null;
  const { closeDelivery, isDeliveryOpen } = layout;
  const { returnToGraph } = workspaceView;
  useLayoutEffect(() => {
    if (!reviewPending) return;
    // An external write can stage a review while another surface is already open.
    if (isDeliveryOpen) closeDelivery();
    if (ledgerActive) returnToGraph();
  }, [
    reviewPending,
    isDeliveryOpen,
    closeDelivery,
    ledgerActive,
    returnToGraph,
  ]);
  const playback = useEditorPlayback(state, surfaces);
  const { story } = playback;

  const navigation = useCanvasNavigation(state, surfaces, playback.simulation);
  const quickMutate = useCanvasQuickMutations(
    state.session,
    !modelActionsBlocked && !selectedFlowId,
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
  const [formatRevision, setFormatRevision] = useState(0);
  const [savingFormat, setSavingFormat] = useState(false);
  const [waitingForFormat, setWaitingForFormat] =
    useState<ChainSnapshot['format']>();
  const [formatError, setFormatError] = useState<string>();
  const delivery = useDeliveryHub(
    window.evidenceAPI.projects,
    project.rootPath,
    state.session,
    initialDocument,
    (ai?.settingsRevision ?? 0) + formatRevision,
  );
  const engineering = surfaces.canvasLens === 'engineering';
  const [debugFlow, setDebugFlow] = useState<string>();
  const storyFlows = delivery.analysis?.storyFlows;
  const flowId = (
    storyFlows?.find(
      ({ storyId }) => storyId === (debugFlow ?? selectedFlowId),
    ) ??
    storyFlows?.find(({ kind }) => kind === 'primary') ??
    storyFlows?.[0]
  )?.storyId;
  const chainFormat = delivery.analysis?.hypermediaFormat;
  if (waitingForFormat !== undefined && waitingForFormat === chainFormat)
    setWaitingForFormat(undefined);
  const changingFormat =
    savingFormat ||
    (!delivery.error &&
      waitingForFormat !== undefined &&
      waitingForFormat !== chainFormat);
  const changeFormat = async (format: ChainSnapshot['format']) => {
    if (format === chainFormat || changingFormat) return;
    setSavingFormat(true);
    setFormatError(undefined);
    const settings = window.evidenceAPI.settings;
    try {
      const before = await settings.getWorkspace(project.rootPath);
      if (!before.success) throw new Error(before.error);
      const result = await settings.updateWorkspace({
        rootPath: project.rootPath,
        expectedRevision: before.data.revision,
        config: {
          ...before.data.config,
          delivery: {
            ...before.data.config.delivery,
            hypermediaFormat: format,
          },
        },
      });
      if (!result.success) throw new Error(result.error);
      setWaitingForFormat(format);
      setFormatRevision((revision) => revision + 1);
    } catch (error) {
      setFormatError(error instanceof Error ? error.message : String(error));
    } finally {
      setSavingFormat(false);
    }
  };
  const chainEnabled =
    engineering &&
    !reviewPending &&
    !delivery.stale &&
    !ledgerActive &&
    !isDeliveryOpen &&
    !changingFormat;
  const chainRequest = useMemo(
    () =>
      delivery.analysis && chainFormat && flowId
        ? {
            rootPath: project.rootPath,
            document: state.document,
            flowId,
            format: chainFormat,
          }
        : undefined,
    [project.rootPath, state.document, flowId, chainFormat, delivery.analysis],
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
    layout.closeDelivery();
    workspaceView.returnToGraph();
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
    workspaceView.returnToGraph();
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
      docked={ledgerActive}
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
      focusEntity={focusNode}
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
          navigation={navigation}
          story={story}
          entityLedger={entityLedger}
          openCommands={() => setPaletteOpen(true)}
        />

        {engineering && !ledgerActive && (
          <EngineeringChainToolbar
            format={chainFormat}
            changing={changingFormat || delivery.stale || reviewPending}
            onFormat={(format) => void changeFormat(format)}
          />
        )}
        {formatError && (
          <p role="alert" className="px-3 text-xs text-destructive">
            {formatError}
          </p>
        )}
        {liveModel.error === null ? null : (
          <p role="alert">实时诊断同步失败：{liveModel.error}</p>
        )}

        <div className="relative flex min-h-0 flex-1">
          <ActivityRail
            pressed={{
              diagnostics: layout.isProblemsPanelOpen,
              flows: flowsVisible,
            }}
            onSelect={layout.toggleRailTab}
            badges={{
              flows: { count: playback.flowCount },
              ...(sensors.report === null || diagnosticsStale
                ? {}
                : {
                    diagnostics: {
                      count:
                        sensors.report.blockCount + sensors.report.warnCount,
                      tone:
                        sensors.report.blockCount > 0
                          ? ('error' as const)
                          : sensors.report.warnCount > 0
                            ? ('warning' as const)
                            : ('default' as const),
                    },
                  }),
            }}
          />

          {flowsVisible && (
            <FlowDrawer
              terminalWorkObjectRefs={terminalWorkObjectRefs}
              coverage={delivery.analysis?.storyFlows}
              stories={state.document.stories}
              flow={navigation.flowHighlight}
              selectedStoryId={selectedFlowId}
              activeStep={surfaces.activeFlowStep}
              onSelectFlow={playback.selectFlow}
              canPlay={playback.controls.canPlay && !story.isPlaying}
              onPlay={story.togglePlaying}
              onSelectStep={playback.chooseStep}
              onPreviewStep={surfaces.setPreviewFlowStep}
            />
          )}

          <div
            data-region="workspace-stage"
            className="isolate flex min-h-0 min-w-0 flex-1"
          >
            {ledgerActive ? (
              <div className="relative h-full min-h-0 w-full min-w-0">
                <DomainLedgerTable
                  ledger={entityLedger}
                  selectedNodeId={primaryNodeIdOf(state.selection)}
                  onRevealOnGraph={revealOnGraph}
                />
                {problemsPanel}
              </div>
            ) : null}
            {/* Keep the panel sizes and collapse state when the ledger takes over. */}
            <ResizablePanelGroup
              direction="horizontal"
              autoSaveId="evidence-studio-horizontal-v2"
              style={ledgerActive ? { display: 'none' } : undefined}
            >
              <ResizablePanel id="center-stage" order={1} minSize={35}>
                <div className="relative h-full min-h-0">
                  <AgentSessionProvider
                    rootPath={project.rootPath}
                    running={modeling.agent.running}
                  >
                    <EditorCanvasStage
                      initialPrompt={initialPrompt}
                      state={state}
                      surfaces={surfaces}
                      navigation={navigation}
                      modeling={modeling}
                      playback={playback}
                      diagnostics={diagnostics}
                      quickMutate={quickMutate}
                      problemsPanel={problemsPanel}
                    />
                  </AgentSessionProvider>
                </div>
              </ResizablePanel>

              <ResizableHandle withHandle />

              <ResizablePanel
                id="right-rail"
                order={2}
                defaultSize={30}
                minSize={18}
                maxSize={selectedFlowId ? 45 : 40}
                collapsible={!engineering}
                collapsedSize={0}
                onCollapse={() => setRightRailCollapsed(true)}
                onExpand={() => setRightRailCollapsed(false)}
                ref={rightRail}
              >
                <EditorDetailsRail
                  analysis={delivery.analysis}
                  deliveryStale={delivery.stale}
                  debugFlowId={flowId}
                  onChooseDebugFlow={setDebugFlow}
                  selectionError={delivery.error}
                  onPlayStory={(storyId) => {
                    setDebugFlow(undefined);
                    if (storyId) playback.openStory(storyId);
                    else playback.playCoreStory();
                  }}
                  state={state}
                  surfaces={surfaces}
                  modeling={modeling}
                  story={story}
                  quickMutate={quickMutate}
                  revealOnGraph={revealOnGraph}
                  gateReport={diagnosticsStale ? null : sensors.report}
                />
              </ResizablePanel>
            </ResizablePanelGroup>
          </div>
        </div>

        {layout.isDeliveryOpen && !reviewPending ? (
          <DeliveryHub
            hub={delivery}
            initialStoryId={selectedFlowId}
            sync={deliverySync}
            acceptance={artifacts?.acceptance ?? null}
            projectName={state.project.name}
            pendingPersistence={pendingPersistence}
            externalChange={externalConflict}
            onClose={layout.closeDelivery}
            onRestoreFocus={() =>
              workspaceRef.current?.focus({ preventScroll: true })
            }
            onFocusEntity={(entityRef, lens) => {
              if (lens) surfaces.applyCanvasLens(lens);
              layout.closeDelivery();
              workspaceView.returnToGraph();
              focusNode(entityRef);
            }}
            onDebugFlow={(id, entityRef) => {
              playback.story.pause();
              setDebugFlow(id);
              surfaces.applyCanvasLens('engineering');
              layout.closeDelivery();
              workspaceView.returnToGraph();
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
        ) : null}

        <BottomStatusBar
          layout={state.layout}
          validation={state.validation}
          report={sensors.report}
          reportStale={diagnosticsStale}
          sensorLoading={sensors.loading}
          sensorError={sensors.error}
          diagnosticsOpen={layout.isProblemsPanelOpen}
          onToggleDiagnostics={layout.toggleProblemsPanel}
          onRerunSensors={() => void sensors.refresh()}
          deliverySync={deliverySync}
          acceptanceSync={artifacts?.acceptance ?? null}
          onOpenDelivery={layout.openDelivery}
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
          onFocusTarget={focusNode}
        />
        <Toaster />
      </div>
    </LiveChainProvider>
  );
};
