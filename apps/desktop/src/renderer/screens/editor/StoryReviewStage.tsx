import { useMemo, type ReactNode } from 'react';
import type {
  DeliveryReviewRoute,
  LiveDeliveryPreview,
} from '@evidence/desktop-contracts/delivery';
import type { CanvasQuickMutatorActions } from '@evidence/desktop-contracts/canvas';
import { gapSlotPrompt } from '@evidence/desktop-feature-canvas';
import { IncrementalHardeningBadge } from '@evidence/desktop-feature-agent';
import {
  StoryDrawer,
  StepEngineeringXRay,
  type RenameSemanticTerm,
  type StoryPlaybackController,
  type StoryReviewJump,
} from '@evidence/desktop-feature-story';
import { ArrowDown } from 'lucide-react';
import { Button, toast } from '@evidence/desktop-ui-kit';
import type { TriageItem } from './triageItems';
import type { HealthFinding } from './modelHealthFindings';
import { StepDiagnostics } from './StepDiagnostics';
import type {
  AssumptionResolution,
  StoryReviewRequest,
} from '@evidence/schema';
import type { RehearsalScope } from '@evidence/desktop-contracts/agentIpc';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';
import type { EditorModeling } from './useEditorModeling';
import {
  computeStoryProjectionDiff,
  projectModelStories,
  rehearsalPrefixPrompt,
  rehearsalRangeOf,
} from '@evidence/model-core';

type RouteBinding = { route: DeliveryReviewRoute; selectedForExport: boolean };

export const StoryReviewStage = ({
  state,
  surfaces,
  modeling,
  story,
  revealOnGraph,
  onOpenPrerequisite,
  reviewJump,
  nextTriage,
  stepFindings,
  onRepairFinding,
  checking,
  triageCount,
  onSelectTriageItem,
  onAssumptionConfirmed,
  analysis,
  stageActions,
  quickMutate,
  onOpenChainDebug,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  modeling: EditorModeling;
  story: StoryPlaybackController;
  revealOnGraph: (id: string) => void;
  onOpenPrerequisite: (storyId: string, stepId: string) => void;
  reviewJump?: StoryReviewJump;
  nextTriage?: TriageItem;
  stepFindings?: ReadonlyMap<number, readonly HealthFinding[]>;
  onRepairFinding: (finding: HealthFinding) => void;
  checking: boolean;
  triageCount: number;
  onSelectTriageItem: (item: TriageItem) => void;
  onAssumptionConfirmed: () => void;
  analysis: LiveDeliveryPreview | null;
  stageActions?: ReactNode;
  quickMutate?: CanvasQuickMutatorActions;
  onOpenChainDebug: (sequence: number) => void;
}) => {
  const { selectedFlowId, selectFlowStep } = surfaces;
  const routesByStep = useMemo(() => {
    const candidates = new Map<string, RouteBinding>(
      analysis?.candidateRoutes.map((route) => [
        route.id,
        { route, selectedForExport: route.activatedByStories.length > 0 },
      ]),
    );
    for (const route of analysis?.reviewRoutes ?? []) {
      candidates.set(route.id, { route, selectedForExport: true });
    }
    const steps =
      analysis?.storyFlows.find(({ storyId }) => storyId === selectedFlowId)
        ?.steps ?? [];
    const structural = new Map<string, RouteBinding | undefined>();
    for (const candidate of candidates.values()) {
      const { method, entityRef } = candidate.route;
      if (method !== 'GET') {
        // Structural traces do not declare an operation. Never guess between writes.
        structural.set(
          entityRef,
          structural.has(entityRef) ? undefined : candidate,
        );
      }
    }
    return {
      bound: new Map(
        steps.map(({ ref, routeId }) => [
          ref,
          routeId ? candidates.get(routeId) : undefined,
        ]),
      ),
      structural,
    };
  }, [analysis, selectedFlowId]);
  const { ai, modelActionsBlocked, dispatchIntent, checkpoints, hardening } =
    modeling;
  const projectedDisputes = story.projection?.disputes;
  const disputes = useMemo(() => {
    // Review actions update the document before the evidence projection reloads.
    const pending = new Set(
      state.document.disputes
        ?.filter(({ status }) => status !== 'accepted')
        .map(({ id }) => id),
    );
    return projectedDisputes?.filter(({ id }) => pending.has(id));
  }, [state.document.disputes, projectedDisputes]);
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
  const onRehearsalPrefix = modelActionsBlocked
    ? undefined
    : (scope: RehearsalScope) => {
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
  const onReviewRequest = (reviewRequest: StoryReviewRequest) => {
    const prompt =
      reviewRequest.kind === 'assumption'
        ? '按我选定的业务口径修订关联单据与演练，完成后记录我的决议。'
        : reviewRequest.kind === 'dispute'
          ? reviewRequest.targetStepRef
            ? '请从对方立场质询所选字段，引用原始样本或明确指出缺证。'
            : '请核对这条争议的缺失凭证，有可靠依据时补齐并更新举证链。'
          : '请按我选定的变化点补写第二个例子。';
    return dispatchIntent({
      focus: { kind: 'canvas', reviewRequest },
      prompt,
      sketch: false,
    });
  };
  const rename: RenameSemanticTerm = (target, previousLabel, label) => {
    if (!surfaces.allowModelAction()) return false;
    try {
      state.session.dispatch({
        operator: 'rename_ubiquitous_term',
        input: { target, previousLabel, label },
      });
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : '未能同步故事术语。',
      );
      return false;
    }
  };
  return (
    <StoryDrawer
      engineering={surfaces.canvasLens === 'engineering'}
      renderDiagnostics={(scene) => {
        const items = stepFindings?.get(scene.stepIndex);
        return items?.length ? (
          <StepDiagnostics
            items={items}
            onRepair={onRepairFinding}
            busy={modelActionsBlocked}
            checking={checking}
          />
        ) : null;
      }}
      renderEngineering={(scene, expanded) => {
        const structural =
          story.projection?.source === 'structural'
            ? routesByStep.structural.get(scene.activity.workObject.entityId)
            : undefined;
        const binding =
          routesByStep.bound.get(
            scene.stepRef ?? `${scene.storyId}#${scene.stepId}`,
          ) ?? structural;
        return (
          <StepEngineeringXRay
            scene={scene}
            expanded={expanded}
            binding={binding}
            graph={state.graph}
            quickMutate={quickMutate}
            onDispatchIntent={
              modelActionsBlocked || ai?.aiConfigured === false
                ? undefined
                : dispatchIntent
            }
            onOpenChainDebug={onOpenChainDebug}
            onOpenDomain={
              surfaces.domainFocus ? undefined : surfaces.openDomain
            }
          />
        );
      }}
      stageActions={stageActions}
      onZoomDomain={surfaces.openDomain}
      activeReviewStep={surfaces.activeFlowStep ?? undefined}
      stepFocusVersion={surfaces.stepFocusVersion}
      onReviewStep={selectFlowStep}
      diff={storyDiff}
      busy={modelActionsBlocked}
      onRename={modelActionsBlocked ? undefined : rename}
      checkpointControl={
        checkpoint?.transactions[0]?.operator === 'rename_ubiquitous_term' &&
        checkpoints.canRevert && (
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">
              已同步 {checkpoint.summary}
            </span>
            <Button
              variant="outline"
              size="xs"
              disabled={modelActionsBlocked}
              onClick={checkpoints.revert}
            >
              撤回术语改名
            </Button>
          </div>
        )
      }
      reviewJump={reviewJump}
      reviewStrip={
        nextTriage && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-b border-warning-border bg-warning-subtle px-3.5 py-1 text-xs text-warning">
            <strong>本故事待确认 {triageCount} 项</strong>
            <Button
              size="xs"
              variant="outline"
              onClick={() => onSelectTriageItem(nextTriage)}
            >
              下一项（第 {nextTriage.sequence} 步）
              <ArrowDown aria-hidden="true" />
            </Button>
          </div>
        )
      }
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
          if (resolution.action === 'confirm') onAssumptionConfirmed();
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
      disputes={disputes}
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
      onReview={
        ai?.aiConfigured === false
          ? undefined
          : (storyReviewFocus) => {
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
    />
  );
};
