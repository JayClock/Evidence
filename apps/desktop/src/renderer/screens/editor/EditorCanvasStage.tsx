import { isContextEntity } from '@evidence-poc/evidence-schema';
import type { CanvasQuickMutatorActions } from '@evidence-poc/desktop-contracts/canvas';
import { CanvasFloatingHud } from '../../components/canvas/CanvasFloatingHud';
import type { ReactNode } from 'react';
import {
  EvidenceAgentThread,
  InlinePatchCard,
} from '@evidence-poc/desktop-feature-agent';
import {
  ArchitectureOverlayProvider,
  CanvasViewport,
  type CanvasAiControls,
} from '@evidence-poc/desktop-feature-canvas';
import type { DeliveryHubController } from '@evidence-poc/desktop-feature-delivery';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';
import type { EditorModeling } from './useEditorModeling';
import type { CanvasNavigation } from './useCanvasNavigation';
import type { DiagnosticIndex } from '@evidence-poc/desktop-feature-canvas';
import type { EditorPlayback } from './useEditorPlayback';

export const EditorCanvasStage = ({
  state,
  surfaces,
  navigation,
  modeling,
  playback,
  diagnostics,
  delivery,
  quickMutate,
  problemsPanel,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  navigation: CanvasNavigation;
  modeling: EditorModeling;
  playback: EditorPlayback;
  diagnostics: DiagnosticIndex;
  delivery: Pick<DeliveryHubController, 'analysis' | 'stale'>;
  quickMutate?: CanvasQuickMutatorActions;
  problemsPanel: ReactNode;
}) => {
  const {
    layout,
    canvasStageRef,
    canvasMemory,
    viewMode,
    architectureOverlay,
    setArchitectureOverlay,
    selectedScope,
    setDensity,
    setDetailContext,
  } = surfaces;
  const {
    changeScope,
    scope,
    focusIssue,
    focusEdge,
    focusRequest,
    zoomCommand,
    foldContext,
    focusedContractId,
    revealOnGraph,
  } = navigation;
  const {
    ai,
    agent,
    patchReview,
    canvasAiSession,
    modelActionsBlocked,
    clearFrame,
    submitGlobal,
    submitCanvasAi,
    closeCanvasAi,
    openAnchored,
  } = modeling;
  const { accept: acceptPatch, revert: revertPatch } = patchReview;
  const activeGlobal =
    canvasAiSession.kind === 'global' ? canvasAiSession : null;
  const empty = state.document.entities.length === 0;
  const thread = (focus: Parameters<typeof submitCanvasAi>[1]) => (
    <EvidenceAgentThread
      focus={focus}
      conversation={agent}
      sendDisabled={modelActionsBlocked}
      onSubmit={submitCanvasAi}
      aiConfigured={ai?.aiConfigured}
      onConfigureAi={ai?.openSettings}
    />
  );
  let aiSession: CanvasAiControls | undefined;
  if (canvasAiSession.kind === 'anchored') {
    aiSession = {
      kind: 'anchored',
      focus: canvasAiSession.focus,
      onClose: closeCanvasAi,
      content: thread(canvasAiSession.focus),
    };
  } else if (activeGlobal || empty) {
    const reviewingAi = patchReview.review?.transactions[0].source === 'agent';
    const hasReply = agent.messages.some(
      (message) => message.role === 'assistant' && message.content.length > 0,
    );
    aiSession = {
      kind: 'global',
      empty: activeGlobal?.empty ?? empty,
      focusToken: activeGlobal?.focusToken,
      busy: activeGlobal !== null && agent.running,
      blocked: modelActionsBlocked,
      error: activeGlobal?.error ?? agent.stopError,
      aiConfigured: ai?.aiConfigured,
      onConfigureAi: ai?.openSettings,
      onClose: closeCanvasAi,
      onSubmit: submitGlobal,
      onStop: () => void agent.stop(),
      content:
        activeGlobal &&
        (activeGlobal.showThread ||
          reviewingAi ||
          (hasReply && !activeGlobal.error))
          ? thread({ kind: 'canvas' })
          : undefined,
    };
  }
  return (
    <div
      ref={canvasStageRef}
      data-region="canvas-stage"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (
          event.defaultPrevented ||
          event.nativeEvent.isComposing ||
          event.nativeEvent.keyCode === 229 ||
          event.metaKey ||
          event.ctrlKey ||
          event.altKey ||
          event.shiftKey ||
          event.repeat
        )
          return;
        if (event.key !== 'Delete' && event.key !== 'Backspace') return;
        const target = event.target;
        if (
          !(target instanceof Element) ||
          !event.currentTarget.contains(target) ||
          target.closest(
            'input, textarea, select, [contenteditable], [role="dialog"], [role="menu"], [data-canvas-control], [data-patch-review]',
          )
        )
          return;
        if (state.selection.kind !== 'none' && quickMutate) {
          event.preventDefault();
          quickMutate.deleteSelection(state.session.getSelection());
        }
      }}
      className="relative flex h-full min-h-0 flex-1 flex-col"
    >
      {state.canvas.layoutError !== null ? (
        <div
          role="alert"
          className="absolute top-24 left-5 z-40 rounded bg-surface px-3 py-2 text-sm shadow"
        >
          画布布局失败：{state.canvas.layoutError}
        </div>
      ) : null}
      <div className="relative min-h-0 flex-1">
        <ArchitectureOverlayProvider
          graph={state.graph}
          mode={architectureOverlay}
          suspended={
            navigation.flowHighlight !== null || patchReview.review !== null
          }
          stale={delivery.stale}
          topology={delivery.analysis?.preview}
          routes={delivery.analysis?.reviewRoutes}
        >
          <CanvasViewport
            graph={state.graph}
            layout={state.canvas.layout}
            projection={state.canvas.projection}
            focusedContractId={focusedContractId}
            onFoldContext={foldContext}
            onQuickMutate={quickMutate}
            onDispatchIntent={modelActionsBlocked ? undefined : openAnchored}
            onViewLedger={() => surfaces.workspaceView.setSurface('ledger')}
            onInspect={() => {
              surfaces.expandRightRail();
              surfaces.setStoryTab('inspector');
            }}
            document={state.document}
            viewMode={viewMode}
            selection={state.selection}
            playback={playback.controls}
            flowHighlight={navigation.flowHighlight}
            activeFlowStep={surfaces.activeFlowStep}
            previewFlowStep={surfaces.previewFlowStep}
            onSelectFlowStep={playback.chooseStep}
            onPreviewFlowStep={surfaces.setPreviewFlowStep}
            onClearFlow={surfaces.clearFlow}
            focusRequest={focusRequest}
            zoomCommand={zoomCommand}
            viewportMemory={canvasMemory}
            frameRequest={
              patchReview.review ? activeGlobal?.frameAddedIds : null
            }
            onFrameComplete={clearFrame}
            hud={(controls) => (
              <CanvasFloatingHud
                {...controls}
                density={viewMode}
                architectureOverlay={architectureOverlay}
                onArchitectureOverlayChange={setArchitectureOverlay}
                onDensityChange={(mode) => {
                  setDetailContext(null);
                  setDensity(mode);
                }}
                hasSelection={state.selection.kind !== 'none'}
                onClearSelection={() => state.session.clearSelection()}
              />
            )}
            diagnostics={diagnostics}
            aiSession={aiSession}
            onOpenIssues={(issues) => {
              if (issues[0] === undefined) return;
              layout.openProblemsWithIssue(issues[0].issueId);
              focusIssue(issues[0]);
            }}
            overlay={patchReview.review?.overlay ?? null}
            scope={scope}
            scopeGroups={state.layout.contextGroups}
            onScopeChange={changeScope}
            onUserZoom={(zoom) => {
              if (selectedScope === null) return;
              const context = state.graph.getEntity(selectedScope);
              if (!isContextEntity(context) || context.kind !== 'domain')
                return;
              if (zoom > 0.85) setDetailContext(selectedScope);
              else if (zoom < 0.8) setDetailContext(null);
            }}
            onSelectNode={(id, additive) =>
              additive
                ? state.session.toggleSelectNode(id)
                : state.session.select(id)
            }
            onSelectEdge={state.session.selectEdge}
            onFocusArchitectureEdge={focusEdge}
            onClearSelection={() => state.session.clearSelection()}
          />
        </ArchitectureOverlayProvider>
        {problemsPanel}
      </div>
      {patchReview.review && (
        <div
          data-canvas-control=""
          data-evidence-capture-hide=""
          data-region="patch-review-bar"
          className="flex max-h-[40%] shrink-0 justify-center overflow-y-auto border-t border-border bg-background px-3 py-2"
        >
          <InlinePatchCard
            review={patchReview.review}
            busy={agent.running || state.session.isDocumentLocked()}
            focusOnMount={patchReview.review.transactions[0].source === 'ui'}
            onAccept={acceptPatch}
            onRevert={revertPatch}
            onFocusEntity={revealOnGraph}
            onFocusEdge={focusEdge}
          />
        </div>
      )}
    </div>
  );
};
