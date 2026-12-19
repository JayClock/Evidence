import {
  useStoryComparison,
  type StoryComparisonSource,
} from '../../state/useStoryComparison';
import { useMemo, useState, type ReactNode } from 'react';
import type {
  DeliveryReviewRoute,
  LiveDeliveryPreview,
} from '@evidence/desktop-contracts/delivery';
import type {
  CanvasAiIntent,
  CanvasQuickMutatorActions,
  FieldRevisionDraftIntent,
} from '@evidence/desktop-contracts/canvas';
import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import type { SensorIssue } from '@evidence/model-core';
import { StoryDrawer } from './StoryDrawer';
import type { StoryLocationRequest } from '../../model/storyLocation';
import { StepEngineeringXRay } from './StepEngineeringXRay';
import type { RenameSemanticTerm } from './SemanticTermChip';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import type {
  EditorClient,
  TurnCheckpoint,
} from '@evidence/model-session/view';
import type {
  DomainGraph,
  FlowGapSlot,
  StoryScene,
} from '@evidence/model-core';
import { ArrowDown } from 'lucide-react';
import { Button, toast } from '@evidence/desktop-ui-kit';
import type { TriageItem } from '../../model/triageItems';
import type {
  AssumptionResolution,
  StoryReviewRequest,
} from '@evidence/schema';
import type { RehearsalScope } from '@evidence/desktop-contracts/agentIpc';
import {
  computeStoryProjectionDiff,
  rehearsalPrefixPrompt,
  rehearsalRangeOf,
} from '@evidence/model-core';

type RouteBinding = { route: DeliveryReviewRoute; selectedForExport: boolean };

export const StoryReviewStage = ({
  source,
  graph,
  edits,
  allowModelAction,
  checkpoint,
  onRevertRename,
  selectedFlowId,
  selectFlowStep,
  activeFlowStep,
  stepFocusVersion,
  engineering,
  openDomain,
  domainOpen,
  focusWhatIf,
  clearWhatIfFocus,
  aiConfigured,
  onConfigureAi,
  running,
  modelActionsBlocked,
  dispatchIntent,
  gapSlotPrompt,
  story,
  revealOnGraph,
  onOpenPrerequisite,
  reviewJump,
  favorite,
  onToggleFavorite,
  nextTriage,
  renderDiagnostics,
  triageCount,
  onSelectTriageItem,
  pendingStoryAssumptionIds = [],
  analysis,
  stageActions,
  walkControls,
  storyBadge,
  onOpenEngineering,
  onOpenBusiness,
  onStartRehearsal,
  rehearsalUnavailable,
  rehearsalSuspended,
  rehearsalInterruption,
  quickMutate,
  onOpenChainDebug,
  onOpenDiagnostics,
  onFieldDraft,
  engineeringReadOnly,
  engineeringIssues,
}: {
  source: StoryComparisonSource;
  graph: DomainGraph;
  edits: Pick<EditorClient, 'requestEdit' | 'getDocument'>;
  allowModelAction: () => boolean;
  checkpoint?: TurnCheckpoint;
  onRevertRename?: () => void;
  selectedFlowId: string | null;
  selectFlowStep: (sequence: number) => void;
  activeFlowStep: number | null;
  stepFocusVersion: number;
  engineering: boolean;
  openDomain: (contextRef: string) => void;
  domainOpen: boolean;
  focusWhatIf: boolean;
  clearWhatIfFocus: () => void;
  aiConfigured?: boolean;
  onConfigureAi?: () => void;
  running: boolean;
  modelActionsBlocked: boolean;
  dispatchIntent: (intent: CanvasAiIntent) => Promise<boolean>;
  gapSlotPrompt: (flowId: string, slot: FlowGapSlot) => string;
  story: StoryPlaybackController;
  revealOnGraph: (id: string) => void;
  onOpenPrerequisite: (storyId: string, stepId: string) => void;
  reviewJump?: StoryLocationRequest;
  favorite?: boolean;
  onToggleFavorite?: () => void;
  nextTriage?: TriageItem;
  renderDiagnostics: (scene: StoryScene) => ReactNode;
  triageCount: number;
  onSelectTriageItem: (item: TriageItem) => void;
  pendingStoryAssumptionIds?: readonly string[];
  analysis: LiveDeliveryPreview | null;
  stageActions?: ReactNode;
  walkControls?: ReactNode;
  storyBadge?: NonNullable<
    React.ComponentProps<typeof StoryDrawer>['storyBadge']
  >;
  onOpenEngineering?: () => void;
  onOpenBusiness?: () => void;
  onStartRehearsal?: () => void;
  rehearsalUnavailable?: boolean;
  rehearsalSuspended?: boolean;
  rehearsalInterruption?: number;
  quickMutate?: CanvasQuickMutatorActions;
  onOpenChainDebug?: (intent: ChainStepOpenIntent) => void;
  onOpenDiagnostics?: () => void;
  onFieldDraft?: (intent: FieldRevisionDraftIntent) => void;
  engineeringReadOnly?: boolean;
  engineeringIssues?: readonly SensorIssue[];
}) => {
  const { document } = source;
  const routesByStep = useMemo(() => {
    const candidates = new Map<string, RouteBinding>(
      analysis?.candidateRoutes.map((route) => [
        route.id,
        { route, selectedForExport: false },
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
  const [revisingAssumptionId, setRevisingAssumptionId] = useState<string>();
  const [revisedAssumptionId, setRevisedAssumptionId] = useState<string>();
  const projectedAssumptions = story.projection?.assumptions;
  const assumptions = useMemo(() => {
    const byId = new Map(document.assumptions?.map((item) => [item.id, item]));
    return projectedAssumptions?.flatMap(({ id }) => {
      const current = byId.get(id);
      return current ? [current] : [];
    });
  }, [document.assumptions, projectedAssumptions]);
  const projectedDisputes = story.projection?.disputes;
  const disputes = useMemo(() => {
    // Review actions update the document before the evidence projection reloads.
    const pending = new Set(
      document.disputes
        ?.filter(({ status }) => status !== 'accepted')
        .map(({ id }) => id),
    );
    return projectedDisputes?.filter(({ id }) => pending.has(id));
  }, [document.disputes, projectedDisputes]);
  const pair = useStoryComparison({
    ...source,
    flowId: selectedFlowId,
    checkpointId:
      checkpoint &&
      (checkpoint.afterDocument === document ||
        checkpoint.changes.assumptionDelta.length > 0)
        ? checkpoint.turnId
        : undefined,
  });
  const storyDiff = useMemo(
    () =>
      pair?.after && pair.after.source !== 'structural'
        ? computeStoryProjectionDiff(pair.before, pair.after)
        : undefined,
    [pair],
  );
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
  const resolveLocally = async (resolutions: AssumptionResolution[]) => {
    if (modelActionsBlocked || !allowModelAction()) return;
    try {
      await edits.requestEdit({
        operator: 'resolve_assumptions',
        input: { resolutions },
      });
      if (resolutions.every(({ action }) => action === 'confirm'))
        toast.success(
          resolutions.length > 1
            ? `已确认 ${resolutions.length} 项当前口径，发版卡口已更新`
            : '已确认当前口径，发版卡口已更新',
        );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : '未能保存业务拍板。',
      );
    }
  };
  const resolve = async (resolution: AssumptionResolution) => {
    if (
      resolution.action !== 'select_alternative' &&
      resolution.action !== 'override'
    ) {
      await resolveLocally([resolution]);
      return;
    }
    if (modelActionsBlocked || revisingAssumptionId || aiConfigured === false)
      return;
    setRevisingAssumptionId(resolution.id);
    setRevisedAssumptionId(undefined);
    try {
      const success = await onReviewRequest({ kind: 'assumption', resolution });
      if (
        success &&
        edits
          .getDocument()
          .assumptions?.some(
            ({ id, status }) =>
              id === resolution.id && status === 'user_overridden',
          )
      )
        setRevisedAssumptionId(resolution.id);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : '未能按新口径修订。',
      );
    } finally {
      setRevisingAssumptionId(undefined);
    }
  };
  const rename: RenameSemanticTerm = async (target, previousLabel, label) => {
    if (!allowModelAction()) return false;
    try {
      await edits.requestEdit({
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
      engineering={engineering}
      renderDiagnostics={renderDiagnostics}
      renderEngineering={(scene, navigation) => {
        const ref = scene.stepRef ?? `${scene.storyId}#${scene.stepId}`;
        const structural =
          story.projection?.source === 'structural'
            ? routesByStep.structural.get(scene.activity.workObject.entityId)
            : undefined;
        const binding = routesByStep.bound.get(ref) ?? structural;
        const negativeCases =
          binding &&
          analysis?.preview.negativeDefenses[binding.route.id]?.filter(
            (item) => {
              const source =
                item.origin === 'derived'
                  ? item.derivation
                  : item.counterexample;
              return (
                source.sourceFlowId === selectedFlowId &&
                source.sourceStepRef === ref
              );
            },
          );
        const entityRef = scene.activity.workObject.entityId;
        const issues = engineeringIssues ?? analysis?.issues;
        return (
          <StepEngineeringXRay
            scene={scene}
            inLens
            {...navigation}
            binding={binding}
            graph={graph}
            revision={analysis?.revision ?? source.revision}
            diagnostics={issues}
            negativeCases={negativeCases}
            readOnly={
              engineeringReadOnly ||
              story.stale ||
              scene.origin === 'prerequisite' ||
              scene.origin === 'fork_prefix' ||
              modelActionsBlocked ||
              !analysis
            }
            canReviseField={({ name, ruleRef }) =>
              !document.disputes?.some(
                ({ status, fieldTarget }) =>
                  status !== 'accepted' &&
                  fieldTarget?.fieldName === name &&
                  fieldTarget.targetStepRef.storyId === scene.storyId &&
                  fieldTarget.targetStepRef.stepId === scene.stepId,
              ) &&
              !document.assumptions?.some(
                ({ status, targetRefs }) =>
                  status === 'ai_assumed' &&
                  targetRefs.some(
                    (target) =>
                      (ruleRef && target.ruleIds?.includes(ruleRef)) ||
                      target.entityIds?.includes(entityRef) ||
                      (target.storyId === scene.storyId &&
                        (!target.stepId || target.stepId === scene.stepId) &&
                        !target.entityIds?.length &&
                        !target.ruleIds?.length),
                  ),
              )
            }
            lockRequestInput={quickMutate?.lockRequestInput}
            onDraft={onFieldDraft}
            onOpenDebug={onOpenChainDebug}
            onOpenDiagnostics={onOpenDiagnostics}
            onOpenDomain={domainOpen ? undefined : openDomain}
          />
        );
      }}
      stageActions={stageActions}
      walkControls={walkControls}
      storyBadge={storyBadge}
      onOpenEngineering={onOpenEngineering}
      onOpenBusiness={onOpenBusiness}
      onStartRehearsal={onStartRehearsal}
      rehearsalUnavailable={rehearsalUnavailable}
      rehearsalSuspended={rehearsalSuspended}
      rehearsalInterruption={rehearsalInterruption}
      onZoomDomain={openDomain}
      activeReviewStep={activeFlowStep ?? undefined}
      stepFocusVersion={stepFocusVersion}
      onReviewStep={selectFlowStep}
      diff={storyDiff}
      busy={modelActionsBlocked || !!revisingAssumptionId}
      onRename={modelActionsBlocked ? undefined : rename}
      checkpointControl={
        checkpoint?.transactions[0]?.operator === 'rename_ubiquitous_term' &&
        onRevertRename && (
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">
              已同步 {checkpoint.summary}
            </span>
            <Button
              variant="outline"
              size="xs"
              disabled={modelActionsBlocked}
              onClick={onRevertRename}
            >
              撤回术语改名
            </Button>
          </div>
        )
      }
      reviewJump={
        reviewJump?.workspace === source.rootPath ? reviewJump : undefined
      }
      favorite={favorite}
      onToggleFavorite={onToggleFavorite}
      assumptions={assumptions}
      revisingAssumptionId={running ? revisingAssumptionId : undefined}
      revisedAssumptionId={revisedAssumptionId}
      reviewStrip={
        nextTriage && (
          <>
            <strong>本故事待确认 {triageCount} 项</strong>
            <div className="flex flex-wrap gap-1">
              {pendingStoryAssumptionIds.length >= 2 && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={modelActionsBlocked}
                  onClick={() =>
                    resolveLocally(
                      pendingStoryAssumptionIds.map((id) => ({
                        id,
                        action: 'confirm',
                      })),
                    )
                  }
                >
                  全部按当前口径确认
                </Button>
              )}
              <Button
                size="xs"
                variant="outline"
                onClick={() => onSelectTriageItem(nextTriage)}
              >
                下一项（第 {nextTriage.sequence} 步）
                <ArrowDown aria-hidden="true" />
              </Button>
            </div>
          </>
        )
      }
      onResolveAssumption={(resolution) => void resolve(resolution)}
      onReviewRequest={
        modelActionsBlocked || aiConfigured === false
          ? undefined
          : onReviewRequest
      }
      disputes={disputes}
      onReviewDispute={async (id, status) => {
        try {
          await edits.requestEdit({
            operator: 'review_dispute',
            input: { id, status },
          });
        } catch (error) {
          toast.error(
            error instanceof Error ? error.message : '未能保存争议核对结果。',
          );
        }
      }}
      onReview={
        aiConfigured === false
          ? undefined
          : (storyReviewFocus) => {
              return dispatchIntent({
                focus: { kind: 'canvas', storyReviewFocus },
                prompt: `请一次性修订故事审阅中的 ${storyReviewFocus.comments.length} 条修改意见。`,
                sketch: false,
              });
            }
      }
      aiConfigured={aiConfigured}
      onConfigureAi={onConfigureAi}
      flowTitle={
        document.stories.find((story) => story.id === selectedFlowId)?.title
      }
      focusWhatIf={focusWhatIf}
      onWhatIfFocused={clearWhatIfFocus}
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
