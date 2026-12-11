import type { FlowStepRouteContext } from '@evidence/api/delivery';
import { useMemo } from 'react';
import { gapSlotPrompt, useLiveChain } from '@evidence/desktop-feature-canvas';
import { ChainStepDrawer } from './ChainStepDrawer';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import type { CanvasQuickMutatorActions } from '@evidence/desktop-contracts/canvas';
import { InspectorShell } from '../../components/layout/InspectorShell';
import { StoryDrawer } from '@evidence/desktop-feature-story';
import {
  DropdownMenuItem,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@evidence/desktop-ui-kit';
import {
  RightInspector,
  resolveInspectorHeaderMeta,
} from '@evidence/desktop-feature-inspector';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';
import type { EditorModeling } from './useEditorModeling';
import type { StoryPlaybackController } from '@evidence/desktop-feature-story';
import {
  rehearsalPrefixPrompt,
  rehearsalRangeOf,
  type SensorReport,
} from '@evidence/model-core';

export const EditorDetailsRail = ({
  state,
  surfaces,
  modeling,
  story,
  activeWorkObject,
  revealOnGraph,
  gateReport,
  analysis,
  deliveryStale,
  debugFlowId,
  onChooseDebugFlow,
  selectionError,
  onPlayStory,
  quickMutate,
}: {
  state: EditorSessionState;
  quickMutate?: CanvasQuickMutatorActions;
  surfaces: EditorSurfaces;
  modeling: EditorModeling;
  story: StoryPlaybackController;
  activeWorkObject?: string;
  revealOnGraph: (nodeId: string) => void;
  analysis: LiveDeliveryPreview | null;
  deliveryStale?: boolean;
  debugFlowId?: string;
  onChooseDebugFlow: (id: string) => void;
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
      : flow.steps[activeFlowStep - 1];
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
  const chain = useLiveChain();
  const entityId =
    state.selection.kind === 'entities' && state.selection.nodeIds.length === 1
      ? state.selection.primaryId
      : undefined;
  const preferredRef = flowStepRoute
    ? `${flowStepRoute.storyId}#${flowStepRoute.stepId}`
    : undefined;
  const step = entityId
    ? chain.stepOf(entityId, preferredRef)
    : state.selection.kind === 'none'
      ? ((activeWorkObject
          ? chain.stepOf(activeWorkObject, preferredRef)
          : undefined) ?? chain.snapshot?.steps[0])
      : undefined;
  const showChain =
    engineeringLens &&
    (state.selection.kind === 'none' ||
      (state.selection.kind === 'entities' &&
        state.selection.nodeIds.length === 1 &&
        !state.selection.attributeName));
  if (ledgerActive) return null;
  const activeEntity = activeWorkObject ?? story.step?.entityId;
  const properties =
    selectedFlowId === null ||
    (state.selection.kind !== 'none' &&
      (surfaces.showStepProperties ||
        entityId === undefined ||
        entityId !== activeEntity ||
        (state.selection.kind === 'entities' &&
          state.selection.attributeName !== null)));
  const chainPanel = showChain ? (
    <ChainStepDrawer
      analysis={analysis}
      flowId={debugFlowId}
      chooseFlow={onChooseDebugFlow}
      step={step}
      route={
        step && analysis?.reviewRoutes.find(({ id }) => id === step.routeId)
      }
      entityLabel={(id) => state.graph.getEntity(id)?.label ?? id}
    />
  ) : null;
  const receipt = (
    <div className="flex h-full min-h-0 flex-col">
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
        onOpenBranchEntity={revealOnGraph}
        onGapSlot={
          modelActionsBlocked
            ? undefined
            : (slot) => {
                if (
                  !selectedFlowId ||
                  story.projection?.flowId !== selectedFlowId
                )
                  return;
                const range = rehearsalRangeOf(story.projection.prefixProgress);
                const isExample = slot.category === 'example';
                if (
                  isExample &&
                  (!range ||
                    slot.stepSequence < range.fromStep ||
                    slot.stepSequence > range.toStep)
                )
                  return;
                story.pause();
                void dispatchIntent({
                  focus: { kind: 'entities', nodeIds: [slot.entityId] },
                  prompt:
                    isExample && range && range.fromStep < slot.stepSequence
                      ? rehearsalPrefixPrompt(
                          selectedFlowId,
                          range.fromStep,
                          slot.stepSequence,
                        )
                      : gapSlotPrompt(selectedFlowId, slot),
                  readOnly: !isExample,
                  rehearsal:
                    isExample && range
                      ? {
                          flowId: selectedFlowId,
                          fromStep: range.fromStep,
                          toStep: slot.stepSequence,
                        }
                      : undefined,
                  sketch: false,
                });
              }
        }
        onRehearsalPrefix={
          modelActionsBlocked
            ? undefined
            : (scope) => {
                story.pause();
                void dispatchIntent({
                  focus: { kind: 'canvas' },
                  prompt: rehearsalPrefixPrompt(
                    scope.flowId,
                    scope.fromStep,
                    scope.toStep,
                  ),
                  rehearsal: scope,
                  sketch: false,
                });
              }
        }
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
      {chainPanel}
    </div>
  );
  const header = resolveInspectorHeaderMeta(state.selection, state.graph);
  const inspector = (
    <InspectorShell
      header={header}
      engineeringLens={engineeringLens}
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
      {chainPanel}
      {(!showChain || !step) && (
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
      )}
    </InspectorShell>
  );
  if (!selectedFlowId) return inspector;
  return (
    <Tabs
      value={properties ? 'properties' : 'receipt'}
      onValueChange={(value) => {
        if (value === 'receipt') surfaces.restoreStepReceipt();
        else if (activeEntity) {
          surfaces.setShowStepProperties(true);
          state.session.select(activeEntity);
        }
      }}
      className="flex h-full min-h-0 flex-col"
    >
      <TabsList
        aria-label="业务步骤详情"
        variant="underline"
        className="shrink-0"
      >
        <TabsTrigger value="receipt">单据与推演</TabsTrigger>
        <TabsTrigger
          value="properties"
          disabled={!activeEntity && state.selection.kind === 'none'}
        >
          对象属性
        </TabsTrigger>
      </TabsList>
      <TabsContent value="receipt" className="min-h-0 flex-1">
        {receipt}
      </TabsContent>
      <TabsContent value="properties" className="min-h-0 flex-1">
        {inspector}
      </TabsContent>
    </Tabs>
  );
};
