import { useMemo } from 'react';
import type { LiveDeliveryPreview } from '@evidence-poc/desktop-contracts/delivery';
import type { CanvasQuickMutatorActions } from '@evidence-poc/desktop-contracts/canvas';
import { InspectorShell } from '../../components/layout/InspectorShell';
import { StoryDrawer } from '@evidence-poc/desktop-feature-story';
import { DropdownMenuItem } from '@evidence-poc/desktop-ui-kit';
import {
  RightInspector,
  resolveInspectorHeaderMeta,
  type FlowStepRouteContext,
} from '@evidence-poc/desktop-feature-inspector';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';
import type { EditorModeling } from './useEditorModeling';
import type { StoryPlaybackController } from '@evidence-poc/desktop-feature-story';
import type { SensorReport } from '@evidence-poc/evidence-agent-sensors/browser';

export const EditorDetailsRail = ({
  state,
  surfaces,
  modeling,
  story,
  rejectionId,
  onOpenRejection,
  onCloseRejection,
  revealOnGraph,
  gateReport,
  analysis,
  deliveryStale,
  selectionError,
  onPlayStory,
  quickMutate,
}: {
  state: EditorSessionState;
  quickMutate?: CanvasQuickMutatorActions;
  surfaces: EditorSurfaces;
  modeling: EditorModeling;
  story: StoryPlaybackController;
  rejectionId: string | undefined;
  onOpenRejection: (id: string) => void;
  onCloseRejection: () => void;
  revealOnGraph: (nodeId: string) => void;
  analysis: LiveDeliveryPreview | null;
  deliveryStale?: boolean;
  selectionError?: string | null;
  onPlayStory: (storyId?: string) => void;
  gateReport: SensorReport | null;
}) => {
  const {
    selectedFlowId,
    activeFlowStep,
    canvasLens,
    ledgerActive,
    rightRailCollapsed,
    returnToCanvas,
  } = surfaces;
  const { ai, modelActionsBlocked, patchReview, dispatchIntent, threadOpen } =
    modeling;
  const engineeringLens = canvasLens === 'engineering';
  const storyFlows = analysis?.storyFlows;
  const playbackStep =
    story.activeFlowId === selectedFlowId ? story.step : undefined;
  const flowStepRoute = useMemo<FlowStepRouteContext | null>(() => {
    if (!engineeringLens || selectedFlowId === null || activeFlowStep === null)
      return null;
    const flow = storyFlows?.find(({ storyId }) => storyId === selectedFlowId);
    if (!flow) return null;
    const activeStep =
      playbackStep?.sequence === activeFlowStep ? playbackStep : undefined;
    const step = activeStep
      ? flow.steps.find(
          ({ storyId, stepId }) =>
            storyId === activeStep.storyId && stepId === activeStep.stepId,
        )
      : flow.steps.filter(({ expectedStatus }) => expectedStatus < 400)[
          activeFlowStep - 1
        ];
    if (!step) return null;
    return {
      storyId: step.storyId,
      stepId: step.stepId,
      causeRefs: activeStep?.basedOn ?? [],
      precedingSteps: flow.steps.filter(
        ({ sequence }) => sequence < step.sequence,
      ),
      entityRef: step.workObjectRef,
      routeId: step.routeId,
      expectedStatus: step.expectedStatus,
      domainSeedEntityRefs: flow.domainSeedEntityRefs ?? [],
    };
  }, [
    activeFlowStep,
    engineeringLens,
    playbackStep,
    selectedFlowId,
    storyFlows,
  ]);
  if (ledgerActive) return null;
  const showInspector =
    selectedFlowId === null ||
    engineeringLens ||
    state.selection.kind !== 'none';
  if (!showInspector || rejectionId) {
    return (
      <StoryDrawer
        aiConfigured={ai?.aiConfigured}
        onConfigureAi={ai?.openSettings}
        flowTitle={
          state.document.stories.find((story) => story.id === selectedFlowId)
            ?.title
        }
        focusWhatIf={surfaces.focusWhatIf}
        onWhatIfFocused={surfaces.clearWhatIfFocus}
        collapsed={rightRailCollapsed}
        rejectionId={rejectionId}
        onOpenRejection={onOpenRejection}
        onCloseRejection={onCloseRejection}
        onOpenBranchEntity={revealOnGraph}
        onDiscussWhatIf={
          modelActionsBlocked
            ? undefined
            : (focus) => {
                void dispatchIntent({ focus });
              }
        }
        playback={story}
        reviewPending={patchReview.review !== null}
        pendingPersistence={state.persistence.kind !== 'persisted'}
        externalConflict={state.persistence.kind === 'conflict'}
      />
    );
  }
  const header = resolveInspectorHeaderMeta(state.selection, state.graph);
  return (
    <InspectorShell
      title={header.title}
      moreActions={
        quickMutate &&
        header.deleteLabel && (
          <DropdownMenuItem
            className="text-destructive"
            onSelect={() => quickMutate.deleteSelection(state.selection)}
          >
            {header.deleteLabel}
          </DropdownMenuItem>
        )
      }
      collapsed={rightRailCollapsed}
      onReturnToCanvas={returnToCanvas}
      returnOnEscape={
        selectedFlowId === null && patchReview.review === null && !threadOpen
      }
    >
      {selectionError && (
        <p role="alert" className="p-2 text-xs text-destructive">
          {selectionError}
        </p>
      )}
      <RightInspector
        delivery={{
          engineeringLens,
          preview: analysis,
          stale: deliveryStale,
          flowStepRoute,
        }}
        onOpenDelivery={surfaces.layout.openDelivery}
        onPlayStory={onPlayStory}
        graph={state.graph}
        selection={state.selection}
        gateReport={
          gateReport && {
            ...gateReport,
            breakingChangeCount:
              analysis?.apiSummary.breakingChangeCount ??
              gateReport.apiSummary?.breakingChangeCount,
          }
        }
        quickMutate={quickMutate}
        onDispatchIntent={
          modelActionsBlocked
            ? undefined
            : (intent) => {
                story.pause();
                return dispatchIntent(intent);
              }
        }
        onSelectNode={revealOnGraph}
      />
    </InspectorShell>
  );
};
