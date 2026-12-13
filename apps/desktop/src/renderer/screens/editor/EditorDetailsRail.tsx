import { domainContextOf } from '@evidence/canvas-interaction';
import type { FlowStepRouteContext } from '@evidence/api/delivery';
import { useCallback, useMemo } from 'react';
import { gapSlotPrompt, useLiveChain } from '@evidence/desktop-feature-canvas';
import { ChainStepDrawer } from './ChainStepDrawer';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import type {
  AssumptionResolution,
  StoryReviewRequest,
} from '@evidence/schema';
import { IncrementalHardeningBadge } from '@evidence/desktop-feature-agent';
import type { RehearsalScope } from '@evidence/desktop-contracts/agentIpc';
import { resolveChainRoute } from './resolveChainRoute';
import type { CanvasQuickMutatorActions } from '@evidence/desktop-contracts/canvas';
import { InspectorShell } from '../../components/layout/InspectorShell';
import {
  StoryDrawer,
  useStoryDrawerViewState,
} from '@evidence/desktop-feature-story';
import {
  Button,
  DropdownMenuItem,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  toast,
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
  computeStoryProjectionDiff,
  projectModelStories,
  rehearsalPrefixPrompt,
  rehearsalRangeOf,
  type FlowPrefixProgress,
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
  activeReadiness,
  onChooseDebugFlow,
  onGenerateScenario,
  selectionError,
  onPlayStory,
  onNavigateStory,
  onOpenPrerequisite,
  entityToStories,
  quickMutate,
  reviewJump,
}: {
  state: EditorSessionState;
  reviewJump?: {
    target: 'assumption' | 'variation';
    nonce: number;
    flowId: string;
  };
  quickMutate?: CanvasQuickMutatorActions;
  surfaces: EditorSurfaces;
  modeling: EditorModeling;
  story: StoryPlaybackController;
  activeWorkObject?: string;
  revealOnGraph: (nodeId: string) => void;
  analysis: LiveDeliveryPreview | null;
  deliveryStale?: boolean;
  debugFlowId?: string;
  activeReadiness?: NonNullable<LiveDeliveryPreview['storyReadiness']>[number];
  onChooseDebugFlow: (id: string) => void;
  onGenerateScenario?: () => void;
  selectionError?: string | null;
  onPlayStory: (storyId?: string) => void;
  onNavigateStory?: import('@evidence/desktop-feature-inspector').RightInspectorProps['onNavigateStory'];
  onOpenPrerequisite?: (storyId: string, stepId: string) => void;
  entityToStories?: import('@evidence/desktop-feature-inspector').RightInspectorProps['entityToStories'];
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
  const {
    ai,
    modelActionsBlocked,
    dispatchIntent,
    threadOpen,
    checkpoints,
    hardening,
  } = modeling;
  const { selectFlowStep } = surfaces;
  const onReviewStep = useCallback(
    (sequence: number) => selectFlowStep(sequence),
    [selectFlowStep],
  );
  const checkpoint = checkpoints.latest;
  const storyDiff = useMemo(() => {
    if (
      !checkpoint ||
      !selectedFlowId ||
      (checkpoint.afterDocument !== state.document &&
        checkpoint.changes.assumptionDelta.length === 0)
    )
      return;
    const options = { targetFlowId: selectedFlowId };
    const after = projectModelStories(checkpoint.afterDocument, options)
      .selected?.projection;
    if (!after || after.source === 'structural') return;
    const before = projectModelStories(checkpoint.beforeDocument, options)
      .selected?.projection;
    return computeStoryProjectionDiff(before, after);
  }, [checkpoint, selectedFlowId, state.document]);
  const storyView = useStoryDrawerViewState();
  const engineeringLens = canvasLens === 'engineering';
  const activeFlow = analysis?.storyFlows.find(
    ({ storyId }) => storyId === debugFlowId,
  );
  const playbackStep =
    story.activeFlowId === selectedFlowId ? story.step : undefined;
  const activeBinding = activeFlow?.steps.find(
    ({ storyId, stepId, sequence }) =>
      playbackStep?.sequence === activeFlowStep
        ? storyId === playbackStep.storyId && stepId === playbackStep.stepId
        : sequence === activeFlowStep,
  );
  const flowStepRoute = useMemo<FlowStepRouteContext | null>(() => {
    if (!engineeringLens || !activeFlow || !activeBinding) return null;
    return {
      storyId: activeBinding.storyId,
      stepId: activeBinding.stepId,
      causeRefs:
        playbackStep?.sequence === activeFlowStep ? playbackStep.basedOn : [],
      precedingSteps: activeFlow.steps.filter(
        ({ sequence }) => sequence < activeBinding.sequence,
      ),
      entityRef: activeBinding.workObjectRef,
      routeId: activeBinding.routeId,
      expectedStatus: activeBinding.expectedStatus,
      domainSeedEntityRefs: activeFlow.domainSeedEntityRefs ?? [],
    };
  }, [
    activeBinding,
    activeFlow,
    activeFlowStep,
    engineeringLens,
    playbackStep,
  ]);
  const chain = useLiveChain();
  const entityId =
    state.selection.kind === 'entities' && state.selection.nodeIds.length === 1
      ? state.selection.primaryId
      : undefined;
  const showChain =
    engineeringLens &&
    (state.selection.kind === 'none' ||
      (state.selection.kind === 'entities' &&
        state.selection.nodeIds.length === 1 &&
        state.selection.attributeName === null));
  if (ledgerActive) return null;
  const selectedDomain = domainContextOf(state.graph, entityId);
  const activeEntity = surfaces.domainFocus
    ? undefined
    : (activeWorkObject ??
      activeBinding?.workObjectRef ??
      playbackStep?.entityId);
  const properties =
    selectedFlowId === null ||
    (state.selection.kind !== 'none' &&
      (surfaces.showStepProperties ||
        entityId === undefined ||
        entityId !== activeEntity ||
        (state.selection.kind === 'entities' &&
          state.selection.attributeName !== null)));
  const onRehearsalPrefix = modelActionsBlocked
    ? undefined
    : (scope: RehearsalScope) => {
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
      };
  const currentProjection =
    debugFlowId && !story.stale && story.projection?.flowId === debugFlowId
      ? story.projection
      : undefined;
  const projectedProgress = currentProjection?.prefixProgress;
  const progress: FlowPrefixProgress | undefined =
    activeReadiness &&
    !(
      activeReadiness.compiledPrefixLength === 0 &&
      projectedProgress?.compiledCount === 0 &&
      projectedProgress.frontierCategory !== undefined
    )
      ? {
          compiledCount: activeReadiness.compiledPrefixLength,
          totalCount: activeReadiness.totalSteps,
          frontierStepSequence: activeReadiness.frontierStepSequence,
          frontierCategory: activeReadiness.frontierCategory,
          modelingReadyPrefixLength: activeReadiness.modelingReadyPrefixLength,
          rehearsalRange: projectedProgress?.rehearsalRange,
        }
      : projectedProgress;
  const targetEntityId = entityId ?? activeEntity;
  const targetBinding =
    activeBinding?.workObjectRef === targetEntityId
      ? activeBinding
      : activeFlow?.steps.find(
          ({ workObjectRef }) => workObjectRef === targetEntityId,
        );
  const targetReadiness =
    targetBinding &&
    activeReadiness?.steps.find(
      ({ stepId, stepSequence }) =>
        stepId === targetBinding.stepId &&
        stepSequence === targetBinding.sequence,
    );
  const atOrBeyondFrontier =
    targetReadiness !== undefined && targetReadiness.status !== 'compiled';
  // An earlier call to the same object must not stand in for a pinned suffix step.
  const step =
    showChain && !atOrBeyondFrontier
      ? targetEntityId
        ? chain.stepOf(
            targetEntityId,
            surfaces.domainFocus?.stepRef ?? targetBinding?.ref,
          )
        : chain.snapshot?.steps[0]
      : undefined;
  const resolved = resolveChainRoute({
    analysis,
    step,
    flowStepRoute: targetBinding,
    targetEntityId,
    flowId: debugFlowId,
    readiness:
      activeReadiness ??
      (analysis?.storyReadiness && { compiledPrefixLength: 0 }),
  });
  const frontier = progress?.frontierStepSequence;
  const jumpToStep = (sequence: number, exitLens = false) => {
    if (exitLens) surfaces.applyCanvasLens('business');
    if (exitLens && story.ready) story.jumpToStep(sequence);
    else {
      story.pause();
      surfaces.selectFlowStep(sequence);
    }
  };
  const onReviewRequest = (reviewRequest: StoryReviewRequest) => {
    const prompt =
      reviewRequest.kind === 'assumption'
        ? '按我选定的业务口径修订关联单据与演练，完成后记录我的决议。'
        : reviewRequest.kind === 'dispute'
          ? '请核对这条争议的缺失凭证，有可靠依据时补齐并更新举证链。'
          : '请按我选定的变化点补写第二个例子。';
    story.pause();
    void dispatchIntent({
      focus: { kind: 'canvas', reviewRequest },
      prompt,
      sketch: false,
    });
  };
  const receipt = (
    <StoryDrawer
      viewState={storyView}
      mode={surfaces.storyViewMode}
      onModeChange={surfaces.setStoryViewMode}
      onReviewStep={onReviewStep}
      diff={storyDiff}
      busy={modelActionsBlocked}
      reviewJump={reviewJump}
      onResolveAssumption={(resolution: AssumptionResolution) => {
        if (
          resolution.action === 'select_alternative' ||
          resolution.action === 'override'
        ) {
          onReviewRequest({ kind: 'assumption', resolution });
          return;
        }
        try {
          state.session.dispatch({
            operator: 'resolve_assumptions',
            input: { resolutions: [resolution] },
          });
        } catch (error) {
          toast.error(
            error instanceof Error ? error.message : '未能保存业务拍板。',
          );
        }
      }}
      onReviewRequest={
        modelActionsBlocked || ai?.aiConfigured === false
          ? undefined
          : onReviewRequest
      }
      onReviewDispute={(id, status) => {
        try {
          state.session.dispatch({
            operator: 'review_dispute',
            input: { id, status },
          });
        } catch (error) {
          toast.error(
            error instanceof Error ? error.message : '未能保存争议核对结果。',
          );
        }
      }}
      onOpenVariation={surfaces.enterStoryReview}
      renderHardening={(scenes) => {
        const active =
          hardening.active &&
          scenes.some(
            ({ storyId, stepId }) =>
              storyId === hardening.active?.storyId &&
              stepId === hardening.active.stepId,
          );
        const statuses = scenes.map(({ hardeningStatus }) => hardeningStatus);
        const status = active
          ? 'working'
          : (statuses.find((value) => value === 'awaiting_decision') ??
            statuses.find(
              (value) => value === 'stale' || value === 'pending',
            ) ??
            statuses.find((value) => value === 'ready'));
        return status && <IncrementalHardeningBadge status={status} />;
      }}
      checkpointControl={
        checkpoint &&
        (checkpoint.changes.assumptionDelta.length > 0 ||
          checkpoint.transactions.some(
            ({ operator }) =>
              operator === 'review_dispute' ||
              operator === 'upsert_dispute_playbacks' ||
              operator === 'spawn_variation_story',
          )) && (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span
              className="min-w-0 truncate text-muted-foreground"
              title={checkpoint.summary}
            >
              {checkpoint.summary}
            </span>
            <Button
              size="xs"
              variant="outline"
              disabled={modelActionsBlocked || !checkpoints.canRevert}
              onClick={() => state.session.restoreCheckpoint(checkpoint.turnId)}
            >
              撤回审阅修改
            </Button>
          </div>
        )
      }
      onReview={
        ai?.aiConfigured === false
          ? undefined
          : (storyReviewFocus) => {
              story.pause();
              return dispatchIntent({
                focus: { kind: 'canvas', storyReviewFocus },
                prompt: `请一次性修订故事审阅中的 ${storyReviewFocus.comments.length} 条修改意见。`,
                sketch: false,
              });
            }
      }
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
      onOpenPrerequisite={onOpenPrerequisite}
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
      onRehearsalPrefix={onRehearsalPrefix}
      onDiscussWhatIf={
        modelActionsBlocked
          ? undefined
          : (focus) => {
              void dispatchIntent({ focus });
            }
      }
      playback={story}
      pendingPersistence={state.persistence.kind !== 'persisted'}
      externalConflict={state.persistence.kind === 'conflict'}
    />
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
      returnOnEscape={selectedFlowId === null && !threadOpen}
    >
      {selectedDomain && !surfaces.domainFocus && (
        <Button
          variant="outline"
          size="xs"
          className="m-2"
          onClick={() => surfaces.openDomain(selectedDomain.id)}
        >
          查看所属聚合
        </Button>
      )}
      {selectionError && (
        <p role="alert" className="p-2 text-xs text-destructive">
          {selectionError}
        </p>
      )}
      {showChain ? (
        <ChainStepDrawer
          analysis={
            surfaces.domainFocus && analysis
              ? { ...analysis, storyFlows: [] }
              : analysis
          }
          flowId={debugFlowId}
          chooseFlow={onChooseDebugFlow}
          step={step}
          targetKey={targetBinding?.ref ?? targetEntityId}
          resolved={resolved}
          entityLabel={(id) => state.graph.getEntity(id)?.label ?? id}
          guidance={{
            progress,
            atOrBeyondFrontier,
            frontierGaps: [
              ...(currentProjection?.gapSlots
                .filter(
                  ({ stepSequence, category }) =>
                    stepSequence === frontier && category === 'modeling',
                )
                .map(({ label }) => label) ?? []),
              ...(activeReadiness?.steps
                .find(({ stepSequence }) => stepSequence === frontier)
                ?.ownGaps.filter(({ category }) => category === 'modeling')
                .map(({ message }) => message) ?? []),
            ],
            previousReadyStep: activeReadiness?.steps.findLast(
              ({ status }) => status === 'compiled',
            )?.stepSequence,
            onJumpToStep: jumpToStep,
            onRehearsalPrefix,
            onGenerateScenario,
          }}
          onOpenDelivery={surfaces.layout.openDelivery}
        />
      ) : (
        <RightInspector
          delivery={{
            engineeringLens,
            preview: analysis,
            stale: deliveryStale,
            flowStepRoute,
          }}
          onOpenDelivery={surfaces.layout.openDelivery}
          onPlayStory={onPlayStory}
          onNavigateStory={onNavigateStory}
          entityToStories={entityToStories}
          graph={state.graph}
          selection={state.selection}
          gateReport={
            engineeringLens && gateReport
              ? {
                  ...gateReport,
                  breakingChangeCount:
                    analysis?.apiSummary.breakingChangeCount ??
                    gateReport.apiSummary?.breakingChangeCount,
                }
              : null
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
  if (surfaces.domainFocus || !selectedFlowId || engineeringLens)
    return inspector;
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
        <TabsTrigger value="receipt">业务审阅</TabsTrigger>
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
