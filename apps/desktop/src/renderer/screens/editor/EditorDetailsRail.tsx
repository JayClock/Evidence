import { DevModeDialogSlot } from '../../state/DevModeContext';
import type { LiveDeliveryPreview } from '@evidence-poc/desktop-contracts/delivery';
import type { CanvasQuickMutatorActions } from '@evidence-poc/desktop-contracts/canvas';
import {
  CanvasSelectionActions,
  useDevOverlay,
} from '@evidence-poc/desktop-feature-canvas';
import { InspectorShell } from '../../components/layout/InspectorShell';
import { StoryDrawer } from '@evidence-poc/desktop-feature-story';
import { RightInspector } from '@evidence-poc/desktop-feature-inspector';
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
  onPlayStory: () => void;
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
  const {
    ai,
    modelActionsBlocked,
    patchReview,
    openAnchored,
    canvasAiSession,
  } = modeling;
  const { snapshot } = useDevOverlay();
  if (ledgerActive) return null;
  const inspector = (
    <RightInspector
      ledgerHeaderAction={<DevModeDialogSlot />}
      devMode={surfaces.devMode}
      routes={analysis?.reviewRoutes}
      exposedCouplingCount={snapshot?.summary.exposedCouplingCount}
      onOpenDelivery={surfaces.layout.openDelivery}
      onPlayStory={onPlayStory}
      graph={state.graph}
      selection={state.selection}
      showHeading={false}
      active={
        !rightRailCollapsed && (!selectedFlowId || storyTab === 'inspector')
      }
      gateReport={gateReport}
      quickMutate={quickMutate}
      onSelectNode={revealOnGraph}
      selectionActions={
        <CanvasSelectionActions
          devMode={surfaces.devMode}
          graph={state.graph}
          selection={state.selection}
          onQuickMutate={quickMutate}
        />
      }
    />
  );
  return selectedFlowId !== null ? (
    <StoryDrawer
      devMode={surfaces.devMode}
      deliveryStep={analysis?.storyFlows
        .find((flow) => flow.storyId === selectedFlowId)
        ?.steps.find((item) => item.sequence === story.step?.sequence)}
      aiConfigured={ai?.aiConfigured}
      flowTitle={
        state.document.stories.find((story) => story.id === selectedFlowId)
          ?.title
      }
      view={storyTab}
      onViewChange={setStoryTab}
      inspectorContent={inspector}
      collapsed={rightRailCollapsed}
      onReturnToCanvas={returnToCanvas}
      onOpenBranchEntity={revealOnGraph}
      onClarifyGap={
        modelActionsBlocked
          ? undefined
          : (nodeId, gap) => {
              revealOnGraph(nodeId);
              openAnchored({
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
      title="对象详情"
      badge={quickMutate && state.selection.kind !== 'none' ? '' : '只读'}
      collapsed={rightRailCollapsed}
      onReturnToCanvas={returnToCanvas}
      returnOnEscape={
        patchReview.review === null && canvasAiSession.kind === 'idle'
      }
    >
      {inspector}
    </InspectorShell>
  );
};
