import { isContextEntity } from '@evidence-poc/evidence-schema';
import { expandContextRoleOperator } from '@evidence-poc/evidence-model-core';
import { CanvasFloatingHud } from '../../components/canvas/CanvasFloatingHud';
import type { ReactNode } from 'react';
import {
  EvidenceAgentThread,
  InlinePatchCard,
} from '@evidence-poc/desktop-feature-agent';
import { CanvasViewport } from '@evidence-poc/desktop-feature-canvas';
import { toast } from '@evidence-poc/desktop-ui-kit';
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
  problemsPanel,
  onOpenScenarios,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  navigation: CanvasNavigation;
  modeling: EditorModeling;
  playback: EditorPlayback;
  diagnostics: DiagnosticIndex;
  problemsPanel: ReactNode;
  onOpenScenarios: () => void;
}) => {
  const {
    layout,
    canvasStageRef,
    canvasMemory,
    viewMode,
    selectedScope,
    setDensity,
    setDetailContext,
  } = surfaces;
  const {
    changeScope,
    scope,
    focusIssue,
    focusRequest,
    zoomCommand,
    focusContext,
    foldContext,
    focusedContractId,
    revealOnGraph,
  } = navigation;
  const {
    ai,
    agent,
    patchReview,
    stormingOpen,
    stormingFocus,
    stormingBusy,
    stormingError,
    stormingFrame,
    clearStormingFrame,
    submitStorming,
    closeStorming,
    closeInquiry,
    openInquiry,
    inquiryTarget,
  } = modeling;
  const { accept: acceptPatch, revert: revertPatch } = patchReview;
  const canMutateCanvas =
    inquiryTarget === null &&
    !stormingOpen &&
    !agent.running &&
    patchReview.review === null;
  const createContextForRole = (contextRoleId: string) => {
    const role = state.graph.getEntity(contextRoleId);
    if (!role || !canMutateCanvas) return;
    const newContextId = `context.${crypto.randomUUID()}`;
    try {
      state.session.mutate(
        (draft) =>
          expandContextRoleOperator(draft, {
            contextRoleId,
            newContextId,
            contractLabel: role.label,
          }),
        `创建合约上下文 · ${role.label}`,
      );
      focusContext(newContextId);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : '创建合约上下文失败',
      );
    }
  };
  return (
    <div
      ref={canvasStageRef}
      data-region="canvas-stage"
      tabIndex={-1}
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
          onCreateContext={
            canMutateCanvas && !state.session.isDocumentLocked()
              ? createContextForRole
              : undefined
          }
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
          frameRequest={stormingFrame}
          onFrameComplete={clearStormingFrame}
          hud={(controls) => (
            <CanvasFloatingHud
              {...controls}
              density={viewMode}
              apiOverlay={surfaces.apiOverlay}
              onToggleApiOverlay={() =>
                surfaces.setApiOverlay((active) => !active)
              }
              onOpenScenarios={onOpenScenarios}
              onDensityChange={(mode) => {
                setDetailContext(null);
                setDensity(mode);
              }}
              hasSelection={state.selection.nodeId !== null}
              onClearSelection={() => state.session.clearSelection()}
            />
          )}
          diagnostics={diagnostics}
          storming={{
            open: stormingOpen,
            focusToken: stormingFocus,
            busy: stormingBusy,
            blocked:
              patchReview.review !== null || (agent.running && !stormingBusy),
            error: stormingError,
            aiConfigured: ai?.aiConfigured,
            onConfigureAi: ai?.openSettings,
            onClose: closeStorming,
            onStorm: submitStorming,
            onStop: () => void agent.stop(),
          }}
          clarification={{
            nodeId: inquiryTarget,
            busy: agent.running || patchReview.review !== null,
            onOpen: openInquiry,
            onClose: closeInquiry,
            content:
              inquiryTarget === null ? null : (
                <EvidenceAgentThread
                  key={inquiryTarget}
                  nodeId={inquiryTarget}
                  canExploreVariation={
                    state.graph.getEntity(inquiryTarget)?.kind ===
                    'fulfillment_confirmation'
                  }
                  conversation={agent}
                  reviewPending={patchReview.review !== null}
                  aiConfigured={ai?.aiConfigured}
                  onConfigureAi={ai?.openSettings}
                />
              ),
          }}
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
            if (!isContextEntity(context) || context.kind !== 'domain') return;
            if (zoom > 0.85) setDetailContext(selectedScope);
            else if (zoom < 0.8) setDetailContext(null);
          }}
          onSelect={(nodeId) => state.session.select(nodeId)}
          onClearSelection={() => state.session.clearSelection()}
        />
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
            busy={agent.running}
            focusOnMount={patchReview.review.source === 'story'}
            onAccept={acceptPatch}
            onRevert={revertPatch}
            onFocusEntity={revealOnGraph}
          />
        </div>
      )}
    </div>
  );
};
