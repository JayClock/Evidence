import type { CanvasQuickMutatorActions } from '@evidence-poc/desktop-contracts/canvas';
import type { InquiryFocus } from '@evidence-poc/desktop-contracts/agentIpc';
import { AgentSwitch } from '../../components/settings/AgentSwitch';
import { CanvasFloatingHud } from '../../components/canvas/CanvasFloatingHud';
import type { ReactNode } from 'react';
import {
  EvidenceAgentThread,
  InlinePatchCard,
} from '@evidence-poc/desktop-feature-agent';
import {
  CanvasViewport,
  canvasFocusLabel,
  type CanvasAiControls,
} from '@evidence-poc/desktop-feature-canvas';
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
  quickMutate,
  problemsPanel,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  navigation: CanvasNavigation;
  modeling: EditorModeling;
  playback: EditorPlayback;
  diagnostics: DiagnosticIndex;
  quickMutate?: CanvasQuickMutatorActions;
  problemsPanel: ReactNode;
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
    focusEdge,
    focusInquiry,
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
    pendingPatchMessageId,
    changedTargetsByMessageId,
    dock,
    threadOpen,
    modelActionsBlocked,
    clearFrame,
    dispatchIntent,
    openCanvasAi,
    closeCanvasAi,
    dismissedWhatIfFocus,
    dismissWhatIfFocus,
  } = modeling;
  const whatIfFocus = playback.story.activeWhatIfFocus;
  const { review, accept: acceptPatch, revert: revertPatch } = patchReview;
  const isAgentPatch = review?.transactions[0].source === 'agent';
  const focusForMessage = (messageId: string): InquiryFocus | undefined => {
    const targets = changedTargetsByMessageId.get(messageId);
    if (!targets) return;
    const nodeIds = targets.nodeIds.filter((id) => state.graph.getEntity(id));
    if (nodeIds.length > 0) return { kind: 'entities', nodeIds };
    const edgeId = targets.edgeIds.find((id) =>
      state.graph.getRelationship(id),
    );
    return edgeId ? { kind: 'relationship', edgeId } : undefined;
  };
  const reviewCard = review ? (
    <InlinePatchCard
      review={review}
      busy={agent.running || state.session.isDocumentLocked()}
      placement={isAgentPatch ? 'thread' : 'bar'}
      focusOnMount={review.transactions[0].source === 'ui'}
      onAccept={acceptPatch}
      onSyncStoryDrift={
        ai?.aiConfigured === false
          ? undefined
          : (drifts) => {
              playback.story.pause();
              const details = drifts.map(
                ({ storyId, storyTitle, stepId, summary }) =>
                  `- ${storyTitle}（${stepId ? `${storyId}#${stepId}` : storyId}）：${summary}`,
              );
              void dispatchIntent({
                focus: { kind: 'canvas' },
                sketch: false,
                prompt: `请根据刚才保留的模型修改，同步以下受影响的领域故事。按故事和步骤 ID 核对 steps、fixtures 与 narration，只更新有事实依据的内容。缺少业务取值时先追问。完成后运行 run_sensors。\n${details.join('\n')}`,
              });
            }
      }
      onRevert={revertPatch}
      onFocusEntity={revealOnGraph}
      onFocusEdge={focusEdge}
    />
  ) : null;
  const aiSession: CanvasAiControls = {
    open: threadOpen,
    hasMessages: agent.messages.length > 0,
    hasPendingPatch: isAgentPatch,
    onOpen: openCanvasAi,
    onClose: closeCanvasAi,
    onClear: agent.reset,
    onOpenSettings: ai?.openSettings,
    content: (
      <EvidenceAgentThread
        conversation={agent}
        pendingPatch={isAgentPatch ? reviewCard : null}
        pendingPatchMessageId={pendingPatchMessageId}
        canLocateMessage={(messageId) =>
          focusForMessage(messageId) !== undefined
        }
        onLocateMessage={(messageId) => {
          const focus = focusForMessage(messageId);
          if (focus) focusInquiry(focus);
        }}
        resolveFocusLabel={(focus) => canvasFocusLabel(state.graph, focus)}
        onSelectFocus={(focus) => {
          if (focus.kind === 'what_if')
            focusInquiry({ kind: 'entities', nodeIds: [focus.entityId] });
          else if (focus.kind !== 'canvas') focusInquiry(focus);
        }}
        aiConfigured={ai?.aiConfigured}
        onConfigureAi={ai?.openBuiltinSettings}
        onConfigureExternal={ai?.openExternalSettings}
      />
    ),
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
        <CanvasViewport
          graph={state.graph}
          layout={state.canvas.layout}
          projection={state.canvas.projection}
          focusedContractId={focusedContractId}
          onFoldContext={foldContext}
          onQuickMutate={quickMutate}
          onDispatchIntent={(intent) => {
            playback.story.pause();
            return dispatchIntent(intent);
          }}
          onViewLedger={() => surfaces.workspaceView.setSurface('ledger')}
          onInspect={() => {
            surfaces.expandRightRail();
            surfaces.setStoryTab('inspector');
          }}
          document={state.document}
          viewMode={viewMode}
          selection={state.selection}
          playback={playback.controls}
          activeWhatIfFocus={
            whatIfFocus === dismissedWhatIfFocus ? null : whatIfFocus
          }
          onDismissWhatIfFocus={dismissWhatIfFocus}
          flowHighlight={navigation.flowHighlight}
          activeFlowStep={surfaces.activeFlowStep}
          previewFlowStep={surfaces.previewFlowStep}
          onSelectFlowStep={playback.chooseStep}
          onPreviewFlowStep={surfaces.setPreviewFlowStep}
          onClearFlow={surfaces.clearFlow}
          focusRequest={focusRequest}
          zoomCommand={zoomCommand}
          viewportMemory={canvasMemory}
          frameRequest={review ? dock.frameAddedIds : null}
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
          composer={{
            busy: agent.running,
            blocked: modelActionsBlocked,
            draft: {
              value: modeling.composerDraft,
              set: modeling.setComposerDraft,
            },
            error: dock.error || (!threadOpen ? agent.stopError : null),
            engineControl: ai ? <AgentSwitch /> : undefined,
            onStop: () => void agent.stop(),
            onFocus: playback.story.pause,
          }}
          aiSession={aiSession}
          onOpenIssues={(issues) => {
            if (issues[0] === undefined) return;
            layout.openProblemsWithIssue(issues[0].issueId);
            focusIssue(issues[0]);
          }}
          overlay={review?.overlay ?? null}
          hideComposer={review !== null && !isAgentPatch}
          scope={scope}
          scopeGroups={state.layout.contextGroups}
          onScopeChange={changeScope}
          onSelectNode={(id, additive) =>
            additive
              ? state.session.toggleSelectNode(id)
              : state.session.select(id)
          }
          onSelectEdge={state.session.selectEdge}
          onFocusArchitectureEdge={focusEdge}
          onClearSelection={() => state.session.clearSelection()}
        />

        {problemsPanel}
      </div>
      {reviewCard && !isAgentPatch && (
        <div
          data-canvas-control=""
          data-evidence-capture-hide=""
          data-region="patch-review-bar"
          className="flex max-h-[40%] shrink-0 justify-center overflow-y-auto border-t border-border bg-background px-3 py-2"
        >
          {reviewCard}
        </div>
      )}
    </div>
  );
};
