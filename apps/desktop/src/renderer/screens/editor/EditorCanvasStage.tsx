import type { ReactNode } from 'react';
import type { CanvasQuickMutatorActions } from '@evidence/desktop-contracts/canvas';
import { FloatingCanvasDock } from './FloatingCanvasDock';
import {
  CanvasSelectionActions,
  CanvasViewport,
  type CanvasChainPresentation,
} from '@evidence/desktop-feature-canvas';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';
import type { EditorModeling } from './useEditorModeling';
import type { CanvasNavigation } from './useCanvasNavigation';
import type { DiagnosticIndex, SensorIssue } from '@evidence/model-core';
import type { EditorPlayback } from './useEditorPlayback';

export const EditorCanvasStage = ({
  chain,
  state,
  surfaces,
  navigation,
  modeling,
  playback,
  diagnostics,
  onOpenIssues,
  quickMutate,
  domainFocus,
  routeLabels,
}: {
  chain?: CanvasChainPresentation;
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  navigation: CanvasNavigation;
  modeling: EditorModeling;
  playback: EditorPlayback;
  diagnostics: DiagnosticIndex;
  onOpenIssues: (issues: readonly SensorIssue[]) => void;
  quickMutate?: CanvasQuickMutatorActions;
  domainFocus?: ReactNode;
  routeLabels?: ReadonlyMap<string, string>;
}) => {
  const { canvasStageRef, canvasMemory, canvasLens } = surfaces;
  const {
    changeScope,
    scope,
    focusRequest,
    zoomCommand,
    foldContext,
    focusedContractId,
  } = navigation;
  const { dock, clearFrame, dispatchIntent, modelActionsBlocked } = modeling;
  const engineering = canvasLens === 'engineering';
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
            'input, textarea, select, [contenteditable], [role="dialog"], [role="menu"], [data-canvas-control]',
          )
        )
          return;
        const selection = state.session.getSelection();
        if (selection.kind === 'relationship' && quickMutate) {
          event.preventDefault();
          quickMutate.deleteSelection(selection);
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
        <CanvasViewport
          chain={chain}
          graph={state.graph}
          layout={state.canvas.layout}
          projection={state.canvas.projection}
          focusedContractId={focusedContractId}
          domainFocus={domainFocus}
          onOpenDomain={surfaces.openDomain}
          onFoldContext={foldContext}
          onQuickMutate={quickMutate}
          onDispatchIntent={modelActionsBlocked ? undefined : dispatchIntent}
          document={state.document}
          viewMode="simplified"
          suspendFlowShortcuts={
            modeling.threadOpen || surfaces.ledgerOpen || surfaces.deliveryOpen
          }
          selection={state.selection}
          visible={surfaces.layout.companionGraphOpen}
          playback={playback.controls}
          flowHighlight={domainFocus ? null : navigation.flowHighlight}
          activeFlowStep={surfaces.activeFlowStep}
          previewFlowStep={surfaces.previewFlowStep}
          onSelectFlowStep={playback.chooseStep}
          onPreviewFlowStep={surfaces.setPreviewFlowStep}
          onClearFlow={surfaces.escapeFlow}
          onEscapeFlow={surfaces.escapeFlow}
          focusRequest={focusRequest}
          zoomCommand={zoomCommand}
          viewportMemory={canvasMemory}
          frameRequest={dock.frameAddedIds}
          onFrameComplete={clearFrame}
          routeLabels={canvasLens === 'engineering' ? routeLabels : undefined}
          hud={(controls) => (
            <div className="flex min-w-0 flex-col items-center gap-2">
              <CanvasSelectionActions
                graph={state.graph}
                selection={state.selection}
                engineeringLens={engineering}
                onQuickMutate={quickMutate}
                onDispatchIntent={
                  modelActionsBlocked || modeling.ai?.aiConfigured === false
                    ? undefined
                    : dispatchIntent
                }
                onViewLedger={surfaces.openLedger}
                onOpenDomain={domainFocus ? undefined : surfaces.openDomain}
                onNavigateStory={(id, sequence, label) => {
                  playback.navigateStory(id, sequence, label);
                  surfaces.showEngineering();
                }}
                entityToStories={playback.entityToStories}
              />
              <FloatingCanvasDock
                controls={controls}
                onClearWhatIf={
                  playback.story.activeEvaluation
                    ? playback.story.resetSceneTrial
                    : undefined
                }
              />
            </div>
          )}
          diagnostics={canvasLens === 'engineering' ? diagnostics : undefined}
          onOpenIssues={onOpenIssues}
          scope={scope}
          scopeGroups={state.layout.contextGroups}
          onScopeChange={changeScope}
          onSelectNode={(id, additive) => {
            if (additive) state.session.toggleSelectNode(id);
            else state.session.select(id);
          }}
          onSelectEdge={state.session.selectEdge}
          onClearSelection={() => state.session.clearSelection()}
        />
      </div>
    </div>
  );
};
