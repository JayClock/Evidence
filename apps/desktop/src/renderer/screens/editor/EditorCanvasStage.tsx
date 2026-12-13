import { createPortal } from 'react-dom';
import { useCallback, type ReactNode } from 'react';
import type { CanvasQuickMutatorActions } from '@evidence/desktop-contracts/canvas';
import { FloatingCanvasDock } from './FloatingCanvasDock';
import { AgentSessionProvider } from '../../state/AgentSessionState';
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
  routeLabels,
  dockHost,
  initialPrompt,
  startAiDraft,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  navigation: CanvasNavigation;
  modeling: EditorModeling;
  playback: EditorPlayback;
  diagnostics: DiagnosticIndex;
  quickMutate?: CanvasQuickMutatorActions;
  domainFocus?: ReactNode;
  routeLabels?: ReadonlyMap<string, string>;
  dockHost: HTMLDivElement | null;
  initialPrompt?: string;
  startAiDraft?: boolean;
}) => {
  const { layout, canvasStageRef, canvasMemory, canvasLens } = surfaces;
  const {
    changeScope,
    scope,
    focusIssue,
    focusRequest,
    zoomCommand,
    foldContext,
    focusedContractId,
  } = navigation;
  const { dock, clearFrame, dispatchIntent, modelActionsBlocked } = modeling;
  const { pause } = playback.story;
  const ask = useCallback(
    (intent: Parameters<typeof dispatchIntent>[0]) => {
      pause();
      return dispatchIntent(intent);
    },
    [dispatchIntent, pause],
  );
  const inspectSelection = (explicit?: true) => {
    if (
      explicit &&
      canvasLens === 'engineering' &&
      (!surfaces.chainDebugOpen || surfaces.engineeringTab !== 'chain')
    )
      surfaces.inspectEngineering('contract');
  };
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
          onInspect={
            canvasLens === 'engineering' ? inspectSelection : undefined
          }
          onDispatchIntent={modelActionsBlocked ? undefined : ask}
          document={state.document}
          viewMode="simplified"
          suspendFlowShortcuts={
            modeling.threadOpen || surfaces.ledgerOpen || surfaces.deliveryOpen
          }
          selection={state.selection}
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
          hud={(controls) =>
            dockHost &&
            createPortal(
              <AgentSessionProvider
                rootPath={state.rootPath}
                running={modeling.agent.running}
              >
                <FloatingCanvasDock
                  controls={controls}
                  state={state}
                  surfaces={surfaces}
                  navigation={navigation}
                  modeling={modeling}
                  playback={playback}
                  quickMutate={quickMutate}
                  initialPrompt={initialPrompt}
                  startAiDraft={startAiDraft}
                />
              </AgentSessionProvider>,
              dockHost,
            )
          }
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
          }}
          onSelectEdge={(id) => {
            state.session.selectEdge(id);
            inspectSelection(true);
          }}
          onClearSelection={() => state.session.clearSelection()}
        />
      </div>
    </div>
  );
};
