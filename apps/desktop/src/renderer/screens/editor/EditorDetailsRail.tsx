import { DevModeDialogSlot } from '../../state/DevModeContext';
import type { LiveDeliveryPreview } from '@evidence-poc/desktop-contracts/delivery';
import type { CanvasQuickMutatorActions } from '@evidence-poc/desktop-contracts/canvas';
import { useDevOverlay } from '@evidence-poc/desktop-feature-canvas';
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
  onToggleRoute,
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
  onToggleRoute?: (id: string, checked: boolean) => void;
  selectionError?: string | null;
  onPlayStory: (storyId?: string) => void;
  gateReport: SensorReport | null;
}) => {
  const {
    selectedFlowId,
    storyTab,
    setStoryTab,
    ledgerActive,
    rightRailCollapsed,
    returnToCanvas,
  } = surfaces;
  const { ai, modelActionsBlocked, patchReview, dispatchIntent, threadOpen } =
    modeling;
  const { snapshot } = useDevOverlay();
  if (ledgerActive) return null;
  const header = resolveInspectorHeaderMeta(
    state.selection,
    surfaces.devMode,
    state.graph,
  );
  const inspector = (
    <>
      {surfaces.devMode && selectionError && (
        <p role="alert" className="p-2 text-xs text-destructive">
          {selectionError}
        </p>
      )}
      <RightInspector
        ledgerHeaderAction={<DevModeDialogSlot />}
        devMode={surfaces.devMode}
        routes={analysis?.candidateRoutes}
        onToggleRoute={onToggleRoute}
        exposedCouplingCount={snapshot?.summary.exposedCouplingCount}
        onOpenDelivery={surfaces.layout.openDelivery}
        onPlayStory={onPlayStory}
        graph={state.graph}
        selection={state.selection}
        active={
          !rightRailCollapsed && (!selectedFlowId || storyTab === 'inspector')
        }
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
    </>
  );
  return selectedFlowId !== null ? (
    <StoryDrawer
      devMode={surfaces.devMode}
      deliveryStep={analysis?.storyFlows
        .find((flow) => flow.storyId === selectedFlowId)
        ?.steps.find((item) => item.sequence === story.step?.sequence)}
      aiConfigured={ai?.aiConfigured}
      onConfigureAi={ai?.openSettings}
      flowTitle={
        state.document.stories.find((story) => story.id === selectedFlowId)
          ?.title
      }
      view={storyTab}
      onViewChange={setStoryTab}
      focusWhatIf={surfaces.focusWhatIf}
      onWhatIfFocused={surfaces.clearWhatIfFocus}
      inspectorContent={inspector}
      collapsed={rightRailCollapsed}
      onReturnToCanvas={returnToCanvas}
      onOpenBranchEntity={revealOnGraph}
      onDiscussWhatIf={
        modelActionsBlocked
          ? undefined
          : (focus) => {
              void dispatchIntent({ focus });
            }
      }
      onClarifyGap={
        modelActionsBlocked
          ? undefined
          : (nodeId, gap) => {
              revealOnGraph(nodeId);
              void dispatchIntent({
                focus: { kind: 'entities', nodeIds: [nodeId] },
                prompt: {
                  contract:
                    '请读取这张凭证，和我核对它属于哪份合同，确认后再补齐合同归属。',
                  completion:
                    '请读取这项履约请求，和我核对哪些交付事实能证明完成，确认后再补齐完成规则。',
                  request:
                    '请读取这张凭证，和我核对它回应的履约请求及其示例依据。',
                }[gap],
              });
            }
      }
      playback={story}
      reviewPending={patchReview.review !== null}
      pendingPersistence={state.persistence.kind !== 'persisted'}
      externalConflict={state.persistence.kind === 'conflict'}
    />
  ) : (
    <InspectorShell
      title={header.title}
      modeBadge={header.modeBadge}
      devMode={surfaces.devMode}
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
      returnOnEscape={patchReview.review === null && !threadOpen}
    >
      {inspector}
    </InspectorShell>
  );
};
