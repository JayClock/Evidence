import { Button } from '@evidence/desktop-ui-kit';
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
import type {
  DiagnosticIndex,
  SensorIssue,
  StoryScene,
} from '@evidence/model-core';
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
  onViewConcept,
  quickMutate,
  domainFocus,
  routeLabels,
  storyLocationAction,
  onGraphStep,
  readingScene,
  readingRouteLabel,
  onNavigateGraphStory,
  diagnosticsAvailable,
  onOpenStepDebug,
  onRetryLayout,
}: {
  chain?: CanvasChainPresentation;
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  navigation: CanvasNavigation;
  modeling: EditorModeling;
  playback: EditorPlayback;
  diagnostics: DiagnosticIndex;
  onOpenIssues: (issues: readonly SensorIssue[]) => void;
  onViewConcept: (entityId?: string) => void;
  quickMutate?: CanvasQuickMutatorActions;
  domainFocus?: ReactNode;
  routeLabels?: ReadonlyMap<string, string>;
  storyLocationAction?: ReactNode;
  readingScene?: StoryScene;
  readingRouteLabel?: string;
  onGraphStep: (sequence: number | null) => void;
  onNavigateGraphStory: (
    flowId: string,
    sequence?: number,
    label?: string,
  ) => void;
  diagnosticsAvailable: boolean;
  onOpenStepDebug?: () => void;
  onRetryLayout: () => void;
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
  const { graphChanges, dispatchIntent, modelActionsBlocked } = modeling;
  const receipt = readingScene?.documentCard;
  const submitted = receipt?.submittedFields.filter(
    (field) =>
      field.emphasis === 'number' ||
      (field.unit && typeof field.rawValue === 'number'),
  );
  const derived = receipt?.systemFields.find(
    (field) => field.origin === 'derived',
  );
  const fallback = receipt?.submittedFields.find(
    (field) => field.value && !field.isReference,
  );
  const readingSummary = [
    submitted?.[0]?.value ?? (!derived ? fallback?.value : undefined),
    derived?.value ?? submitted?.[1]?.value,
  ]
    .filter(Boolean)
    .join(' · ');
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
      {!domainFocus && state.canvas.layoutError !== null ? (
        <div
          role="alert"
          className="absolute top-24 left-5 z-40 rounded bg-surface px-3 py-2 text-sm shadow"
        >
          画布布局失败：{state.canvas.layoutError}
          <Button
            size="xs"
            variant="outline"
            className="ml-2"
            onClick={onRetryLayout}
          >
            重试布局
          </Button>
        </div>
      ) : !domainFocus &&
        state.canvas.layout.nodes.length === 0 &&
        state.canvas.layout.contextGroups.length === 0 ? (
        <p
          role="status"
          className="pointer-events-none absolute inset-x-3 top-24 z-20 text-center text-xs text-muted-foreground"
        >
          当前暂无可绘制的对象，可从建模入口添加对象。
        </p>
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
          onViewConcept={onViewConcept}
          onFoldContext={foldContext}
          onQuickMutate={quickMutate}
          onDispatchIntent={modelActionsBlocked ? undefined : dispatchIntent}
          document={state.document}
          viewMode="simplified"
          suspendFlowShortcuts
          companionFlowControls
          selection={state.selection}
          visible={surfaces.layout.companionGraphOpen}
          playback={{
            ...playback.controls,
            onNavigateStory: onNavigateGraphStory,
            onSelectFork: (fork) =>
              onNavigateGraphStory(fork.flowId, fork.step, fork.title),
          }}
          flowHighlight={domainFocus ? null : navigation.flowHighlight}
          activeFlowStep={surfaces.activeFlowStep}
          previewFlowStep={surfaces.previewFlowStep}
          storyRange={navigation.storyRange}
          readingSummary={readingSummary || undefined}
          readingRouteLabel={engineering ? readingRouteLabel : undefined}
          onSelectFlowStep={onGraphStep}
          onPreviewFlowStep={surfaces.setPreviewFlowStep}
          onClearFlow={surfaces.escapeFlow}
          onEscapeFlow={surfaces.escapeFlow}
          focusRequest={focusRequest}
          zoomCommand={zoomCommand}
          viewportMemory={canvasMemory}
          overlay={
            !domainFocus && navigation.storyRange === 'story' && !scope
              ? graphChanges?.overlay
              : undefined
          }
          frameRequest={graphChanges}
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
                onViewConcept={onViewConcept}
                storyAction={storyLocationAction}
              />
              {onOpenStepDebug && (
                <Button
                  size="xs"
                  variant="outline"
                  className="pointer-events-auto bg-surface/90 text-muted-foreground"
                  onClick={onOpenStepDebug}
                >
                  查看当前步联调
                </Button>
              )}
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
          diagnostics={diagnosticsAvailable ? diagnostics : undefined}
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
