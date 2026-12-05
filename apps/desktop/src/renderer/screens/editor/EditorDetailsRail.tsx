import type { LiveDeliveryPreview } from '@evidence-poc/desktop-contracts/delivery';
import type { CanvasQuickMutatorActions } from '@evidence-poc/desktop-contracts/canvas';
import { InspectorShell } from '../../components/layout/InspectorShell';
import { StoryDrawer } from '@evidence-poc/desktop-feature-story';
import { DropdownMenuItem } from '@evidence-poc/desktop-ui-kit';
import {
  RightInspector,
  resolveInspectorHeaderMeta,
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
  revealOnGraph,
  gateReport,
  analysis,
  selectionError,
  onPlayStory,
  quickMutate,
}: {
  state: EditorSessionState;
  quickMutate?: CanvasQuickMutatorActions;
  surfaces: EditorSurfaces;
  modeling: EditorModeling;
  story: StoryPlaybackController;
  revealOnGraph: (nodeId: string) => void;
  analysis: LiveDeliveryPreview | null;
  selectionError?: string | null;
  onPlayStory: (storyId?: string) => void;
  gateReport: SensorReport | null;
}) => {
  const {
    selectedFlowId,
    canvasLens,
    ledgerActive,
    rightRailCollapsed,
    returnToCanvas,
  } = surfaces;
  const { ai, modelActionsBlocked, patchReview, dispatchIntent, threadOpen } =
    modeling;
  if (ledgerActive) return null;
  const showInspector =
    selectedFlowId === null ||
    canvasLens === 'engineering' ||
    state.selection.kind !== 'none';
  if (!showInspector) {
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
        onInspectWorkObject={(nodeId) => {
          state.session.select(nodeId);
          surfaces.expandRightRail();
        }}
        collapsed={rightRailCollapsed}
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
        routes={analysis?.candidateRoutes}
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
