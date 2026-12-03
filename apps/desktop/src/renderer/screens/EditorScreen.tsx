import { DevOverlayProvider } from '@evidence-poc/desktop-feature-canvas';
import { DevModeDialogSlot, DevModeProvider } from '../state/DevModeContext';
import { useLayoutEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  createModelSession,
  primaryNodeIdOf,
} from '@evidence-poc/evidence-model-core';
import { useCanvasQuickMutations } from './editor/useCanvasQuickMutations';
import { type DomainModelDocument } from '@evidence-poc/evidence-schema';
import type { EvidenceProjectSummary } from '@evidence-poc/desktop-contracts/projects';
import { BottomStatusBar } from '../components/BottomStatusBar';
import { ProblemsPanel } from '@evidence-poc/desktop-feature-diagnostics';
import { CommandPalette } from '../components/command/CommandPalette';
import {
  DomainLedgerTable,
  useEntityLedger,
} from '@evidence-poc/desktop-feature-ledger';
import { ActivityRail } from '../components/layout/ActivityRail';
import { EntityDrawer } from '../components/layout/EntityDrawer';
import { FlowDrawer } from '../components/layout/FlowDrawer';
import {
  DeliveryHub,
  useDeliveryHub,
} from '@evidence-poc/desktop-feature-delivery';
import {
  Button,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  Toaster,
} from '@evidence-poc/desktop-ui-kit';
import { useMcpBridge } from '../state/useMcpBridge';
import { useEditorSession } from '../state/useEditorSession';
import { EditorCanvasStage } from './editor/EditorCanvasStage';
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
      <DevModeProvider>
        <EditorWorkspace
          project={project}
          initialDocument={document}
          persistenceId={persistenceId}
          initialPrompt={initialPrompt}
        />
      </DevModeProvider>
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
  const surfaces = useEditorSurfaces(model);
  const {
    ledgerActive,
    selectedFlowId,
    workspaceView,
    rightRail,
    setRightRailCollapsed,
    workspaceRef,
    layout,
    directoryVisible,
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
  const modeling = useEditorModeling(
    state,
    initialDocument,
    surfaces,
    initialPrompt,
  );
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
    project,
    session: state.session,
    report: sensors.report,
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
  );
  const deliverySync =
    !delivery.stale && delivery.analysis?.savedDelivery
      ? delivery.analysis.savedDelivery
      : syncStatus;
  const entityLedger = useEntityLedger(
    state.document,
    diagnosticsStale ? null : diagnostics,
    ledgerActive,
    delivery.analysis?.reviewRoutes,
    surfaces.devMode,
  );
  const generateScenario = (storyId: string | null) => {
    const story = state.document.stories.find(({ id }) => id === storyId);
    const prompt = story
      ? `请以所选验收场景「${story.title}」（故事 ID ${story.id}）为依据，核对异常处置和负向边界。为已确认的边界补充可验证的请求输入、预期 HTTP 状态与因果步骤。用 create_story 提交 kind 为 negative 的场景，或用 copy_scenario 复用步骤后修订副本。`
      : '请根据当前模型的核心合同与履约对，核对端到端主流程所需的当事人、请求、确认与因果步骤。为已确认的业务流程用 create_scenario 提交可投影为 HTTP / Bruno 用例的验收场景。';
    playback.story.pause();
    layout.closeDelivery();
    workspaceView.returnToGraph();
    void modeling.dispatchIntent({
      focus: { kind: 'canvas' },
      prompt,
      sketch: false,
    });
  };

  const problemsPanel =
    surfaces.devMode && layout.isProblemsPanelOpen ? (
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
        onRerun={() => void sensors.refresh()}
        onClose={layout.closeProblemsPanel}
      />
    ) : null;

  return (
    <DevOverlayProvider
      graph={state.graph}
      enabled={surfaces.devMode}
      suspended={
        navigation.flowHighlight !== null || patchReview.review !== null
      }
      stale={delivery.stale}
      topology={delivery.analysis?.preview}
      routes={delivery.analysis?.reviewRoutes}
    >
      <div
        ref={workspaceRef}
        data-dev-mode={surfaces.devMode}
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

        {liveModel.error === null ? null : (
          <p role="alert">实时诊断同步失败：{liveModel.error}</p>
        )}

        <div className="relative flex min-h-0 flex-1">
          <ActivityRail
            devMode={surfaces.devMode}
            pressed={{
              diagnostics: layout.isProblemsPanelOpen,
              flows: flowsVisible,
              directory: directoryVisible,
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

          {directoryVisible ? (
            <EntityDrawer
              devMode={surfaces.devMode}
              diagnostics={diagnosticsStale ? undefined : diagnostics}
              graph={state.graph}
              selectedNodeId={primaryNodeIdOf(state.selection)}
              onReveal={revealOnGraph}
            />
          ) : null}

          {flowsVisible && (
            <FlowDrawer
              devMode={surfaces.devMode}
              coverage={delivery.analysis?.storyFlows}
              stories={state.document.stories}
              flow={navigation.flowHighlight}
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
                  devMode={surfaces.devMode}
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
                  {!ledgerActive ? (
                    <EditorCanvasStage
                      state={state}
                      surfaces={surfaces}
                      navigation={navigation}
                      modeling={modeling}
                      playback={playback}
                      diagnostics={diagnostics}
                      quickMutate={quickMutate}
                      problemsPanel={problemsPanel}
                    />
                  ) : null}
                </div>
              </ResizablePanel>

              <ResizableHandle withHandle />

              <ResizablePanel
                id="right-rail"
                order={2}
                defaultSize={30}
                minSize={18}
                maxSize={selectedFlowId ? 45 : 40}
                collapsible
                collapsedSize={0}
                onCollapse={() => setRightRailCollapsed(true)}
                onExpand={() => setRightRailCollapsed(false)}
                ref={rightRail}
              >
                <EditorDetailsRail
                  analysis={delivery.analysis}
                  selectionError={delivery.error}
                  onToggleRoute={
                    pendingPersistence || delivery.loading || delivery.stale
                      ? undefined
                      : (id, checked) => {
                          const ids = new Set(
                            delivery.analysis?.candidateRoutes
                              .filter(
                                (route) => route.selected && !route.locked,
                              )
                              .map((route) => route.id),
                          );
                          if (checked) ids.add(id);
                          else ids.delete(id);
                          delivery.updateSelection([...ids]);
                        }
                  }
                  onPlayStory={(storyId) =>
                    storyId
                      ? playback.openStory(storyId)
                      : playback.playCoreStory()
                  }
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

        {surfaces.devMode && layout.isDeliveryOpen && !reviewPending ? (
          <DeliveryHub
            headerAction={<DevModeDialogSlot />}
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
            onFocusEntity={(entityRef) => {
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
          devMode={surfaces.devMode}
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
    </DevOverlayProvider>
  );
};
