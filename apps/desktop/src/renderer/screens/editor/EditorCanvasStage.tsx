import { Button } from '@evidence/desktop-ui-kit';
import { useMemo, type ReactNode } from 'react';
import type { CanvasQuickMutatorActions } from '@evidence/desktop-contracts/canvas';
import { computeReceiptEvidencePath } from '@evidence/canvas-interaction';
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
import {
  summarizeStoryReceipt,
  type DiagnosticIndex,
  type DocumentCardField,
  type SensorIssue,
  type StoryScene,
  type StoryFieldHop,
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
  storyScenes,
  activeField,
  traceHop,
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
  storyScenes?: ReadonlyMap<number, StoryScene>;
  activeField?: string;
  traceHop?: StoryFieldHop;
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
  const storySummaries = useMemo(() => {
    const summaries = new Map<number, readonly DocumentCardField[]>();
    const summarize = (scene: StoryScene, sequence: number) => {
      const { highlights } = summarizeStoryReceipt(scene);
      const { entityId } = scene.activity.workObject;
      const fields = highlights.length
        ? highlights
        : [
            ...scene.documentCard.submittedFields,
            ...scene.documentCard.systemFields,
          ].filter(
            (field) =>
              !field.internalIdentifier &&
              state.graph.attribute(entityId, field.name)?.keyData,
          );
      summaries.set(sequence, fields.slice(0, 2));
    };
    storyScenes?.forEach(summarize);
    if (
      readingScene &&
      storyScenes?.get(readingScene.stepIndex) !== readingScene
    )
      summarize(readingScene, readingScene.stepIndex);
    return summaries;
  }, [readingScene, storyScenes, state.graph]);
  const { activeFlowId, stale, step } = playback.story;
  const { selectedFlowId, activeFlowStep } = surfaces;
  const selectedTrail = useMemo(() => {
    if (!activeField || !readingScene || canvasLens === 'engineering') return;
    const { submittedFields, systemFields } = readingScene.documentCard;
    return (
      submittedFields.find(({ name }) => name === activeField) ??
      systemFields.find(({ name }) => name === activeField)
    )?.trail;
  }, [activeField, readingScene, canvasLens]);
  const receiptEvidencePath = useMemo(() => {
    if (
      stale ||
      !activeField ||
      !step ||
      activeFlowId !== selectedFlowId ||
      step.sequence !== activeFlowStep
    )
      return null;
    const trace = playback.localFlows.find(
      ({ flowId }) => flowId === activeFlowId,
    );
    if (!trace) return null;
    return computeReceiptEvidencePath({
      graph: state.graph,
      ...state.canvas,
      trace,
      step,
      field: activeField,
      trail: selectedTrail,
    });
  }, [
    activeField,
    selectedTrail,
    activeFlowId,
    activeFlowStep,
    playback.localFlows,
    selectedFlowId,
    stale,
    step,
    state.canvas,
    state.graph,
  ]);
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
          selectStoryOnActivate={
            !engineering && navigation.flowHighlight?.source !== 'structural'
          }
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
          storySummaries={storySummaries}
          storyScenes={
            !engineering && !stale && activeFlowId === selectedFlowId
              ? storyScenes
              : undefined
          }
          receiptEvidencePath={receiptEvidencePath}
          traceHop={
            traceHop &&
            selectedTrail?.find(
              (source) =>
                source.entityId === traceHop.entityId &&
                source.fieldName === traceHop.fieldName &&
                source.stepIndex === traceHop.stepIndex &&
                source.depth === traceHop.depth &&
                source.value === traceHop.value,
            )
          }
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
          selectedScope={navigation.selectedScope}
          scopeGroups={state.semantics.contextGroups}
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
