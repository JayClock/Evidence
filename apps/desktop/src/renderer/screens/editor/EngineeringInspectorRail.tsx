import { domainContextOf } from '@evidence/canvas-interaction';
import type { FlowStepRouteContext } from '@evidence/api/delivery';
import { useMemo, type ReactNode } from 'react';
import { useLiveChain } from '@evidence/desktop-feature-canvas';
import { ChainStepDrawer } from './ChainStepDrawer';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import type { RehearsalScope } from '@evidence/desktop-contracts/agentIpc';
import { resolveChainRoute } from './resolveChainRoute';
import type { CanvasQuickMutatorActions } from '@evidence/desktop-contracts/canvas';
import { InspectorShell } from '../../components/layout/InspectorShell';
import {
  Button,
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
  type FlowPrefixProgress,
  type SensorReport,
} from '@evidence/model-core';

export const EngineeringInspectorRail = ({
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
  onOpenDeliveryCandidates,
  onGenerateScenario,
  selectionError,
  onPlayStory,
  onNavigateStory,
  entityToStories,
  quickMutate,
  health,
}: {
  health: ReactNode;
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
  activeReadiness?: NonNullable<LiveDeliveryPreview['storyReadiness']>[number];
  onChooseDebugFlow: (id: string) => void;
  onOpenDeliveryCandidates: () => void;
  onGenerateScenario?: () => void;
  selectionError?: string | null;
  onPlayStory: (storyId?: string) => void;
  onNavigateStory?: import('@evidence/desktop-feature-inspector').RightInspectorProps['onNavigateStory'];
  entityToStories?: import('@evidence/desktop-feature-inspector').RightInspectorProps['entityToStories'];
  gateReport: SensorReport | null;
}) => {
  const { selectedFlowId, activeFlowStep } = surfaces;
  const { modelActionsBlocked, dispatchIntent, threadOpen } = modeling;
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
    if (!activeFlow || !activeBinding) return null;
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
  }, [activeBinding, activeFlow, activeFlowStep, playbackStep]);
  const selection =
    state.selection.kind === 'none' && activeWorkObject && !surfaces.domainFocus
      ? {
          kind: 'entities' as const,
          primaryId: activeWorkObject,
          nodeIds: [activeWorkObject],
          attributeName: null,
        }
      : state.selection;
  const chain = useLiveChain();
  const entityId =
    state.selection.kind === 'entities' && state.selection.nodeIds.length === 1
      ? state.selection.primaryId
      : undefined;
  const selectedDomain = domainContextOf(state.graph, entityId);
  const activeEntity = surfaces.domainFocus
    ? undefined
    : (activeWorkObject ??
      activeBinding?.workObjectRef ??
      playbackStep?.entityId);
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
  const step = !atOrBeyondFrontier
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
    if (exitLens) surfaces.showReview();
    if (exitLens && story.ready) story.jumpToStep(sequence);
    else {
      story.pause();
      surfaces.selectFlowStep(sequence);
    }
  };
  const header = resolveInspectorHeaderMeta(selection, state.graph);
  return (
    <Tabs
      value={surfaces.engineeringTab}
      onValueChange={(value) => {
        if (value === 'contract' || value === 'chain' || value === 'health')
          surfaces.setEngineeringTab(value);
      }}
      className="flex h-full min-h-0 flex-col"
    >
      <TabsList
        aria-label="工程检查器"
        variant="pills"
        className="h-10 border-b border-border px-3.5 pr-10"
      >
        <TabsTrigger value="contract">契约 &amp; CEL</TabsTrigger>
        <TabsTrigger value="chain">链式联调</TabsTrigger>
        <TabsTrigger value="health">健康 &amp; 台账</TabsTrigger>
      </TabsList>
      <TabsContent value="chain" className="flex min-h-0 flex-1 flex-col">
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
          onOpenDelivery={onOpenDeliveryCandidates}
        />
      </TabsContent>
      <TabsContent value="contract" className="flex min-h-0 flex-1 flex-col">
        <InspectorShell
          header={header}
          engineeringLens
          moreActions={
            quickMutate &&
            header.deleteLabel && (
              <DropdownMenuItem
                className="text-destructive"
                onSelect={() => quickMutate.deleteSelection(selection)}
              >
                {header.deleteLabel}
              </DropdownMenuItem>
            )
          }
          collapsed={false}
          onReturnToCanvas={() => {
            surfaces.setChainDebugOpen(false);
            surfaces.returnToCanvas();
          }}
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
          <RightInspector
            delivery={{
              engineeringLens: true,
              preview: analysis,
              stale: deliveryStale,
              flowStepRoute,
            }}
            onOpenDelivery={onOpenDeliveryCandidates}
            onPlayStory={onPlayStory}
            onNavigateStory={onNavigateStory}
            entityToStories={entityToStories}
            graph={state.graph}
            selection={selection}
            gateReport={
              gateReport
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
            onSelectNode={(id) => {
              surfaces.setEngineeringTab('contract');
              revealOnGraph(id);
            }}
          />
        </InspectorShell>
      </TabsContent>
      <TabsContent value="health" className="min-h-0 flex-1 overflow-auto">
        {health}
      </TabsContent>
    </Tabs>
  );
};
