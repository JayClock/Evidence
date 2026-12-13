import { useCallback, type ReactNode } from 'react';
import type { CanvasQuickMutatorActions } from '@evidence/desktop-contracts/canvas';
import { CanvasFloatingHud } from '../../components/canvas/CanvasFloatingHud';
import { CanvasViewport } from '@evidence/desktop-feature-canvas';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';
import type { EditorModeling } from './useEditorModeling';
import type { CanvasNavigation } from './useCanvasNavigation';
import type { DiagnosticIndex } from '@evidence/model-core';
import type { EditorPlayback } from './useEditorPlayback';

export const EditorCanvasStage = ({
  state,
  surfaces,
  navigation,
  modeling,
  playback,
  diagnostics,
  quickMutate,
  domainFocus,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  navigation: CanvasNavigation;
  modeling: EditorModeling;
  playback: EditorPlayback;
  diagnostics: DiagnosticIndex;
  quickMutate?: CanvasQuickMutatorActions;
  domainFocus?: ReactNode;
}) => {
  const {
    layout,
    canvasStageRef,
    canvasMemory,
    viewMode,
    canvasLens,
    toggleCanvasLens,
  } = surfaces;
  const {
    changeScope,
    scope,
    focusIssue,
    focusRequest,
    zoomCommand,
    foldContext,
    focusedContractId,
  } = navigation;
  const {
    dock,
    clearFrame,
    dispatchIntent,
    modelActionsBlocked,
    dismissedWhatIfFocus,
    dismissWhatIfFocus,
  } = modeling;
  const { pause, activeWhatIfFocus } = playback.story;
  const whatIfFocus =
    state.selection.kind === 'none' &&
    activeWhatIfFocus !== dismissedWhatIfFocus
      ? activeWhatIfFocus
      : null;
  const ask = useCallback(
    (intent: Parameters<typeof dispatchIntent>[0]) => {
      pause();
      return dispatchIntent(intent);
    },
    [dispatchIntent, pause],
  );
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
          graph={state.graph}
          layout={state.canvas.layout}
          projection={state.canvas.projection}
          focusedContractId={focusedContractId}
          domainFocus={domainFocus}
          onOpenDomain={surfaces.openDomain}
          onFoldContext={foldContext}
          onQuickMutate={quickMutate}
          onDispatchIntent={modelActionsBlocked ? undefined : ask}
          onViewLedger={surfaces.openLedger}
          onInspect={
            canvasLens === 'engineering'
              ? () => surfaces.inspectEngineering('contract')
              : undefined
          }
          document={state.document}
          viewMode={viewMode}
          suspendFlowShortcuts={
            modeling.threadOpen || surfaces.ledgerOpen || surfaces.deliveryOpen
          }
          selection={state.selection}
          playback={playback.controls}
          activeWhatIfFocus={whatIfFocus}
          onDismissWhatIfFocus={dismissWhatIfFocus}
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
          hud={(controls) => (
            <CanvasFloatingHud
              {...controls}
              canvasLens={canvasLens}
              onToggleCanvasLens={toggleCanvasLens}
              hasSelection={state.selection.kind !== 'none'}
              onClearSelection={() => state.session.clearSelection()}
            />
          )}
          diagnostics={canvasLens === 'engineering' ? diagnostics : undefined}
          onOpenIssues={(issues) => {
            if (issues[0] === undefined) return;
            surfaces.inspectEngineering('health');
            layout.openProblemsWithIssue(issues[0].issueId);
            focusIssue(issues[0]);
          }}
          scope={scope}
          scopeGroups={state.layout.contextGroups}
          onScopeChange={changeScope}
          onSelectNode={(id, additive) => {
            if (additive) state.session.toggleSelectNode(id);
            else state.session.select(id);
            if (canvasLens === 'engineering' && !additive)
              surfaces.inspectEngineering('contract');
          }}
          onSelectEdge={(id) => {
            state.session.selectEdge(id);
            if (canvasLens === 'engineering')
              surfaces.inspectEngineering('contract');
          }}
          onClearSelection={() => state.session.clearSelection()}
        />
      </div>
    </div>
  );
};
