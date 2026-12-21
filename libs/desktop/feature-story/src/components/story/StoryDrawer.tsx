import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Pause,
  Play,
  RotateCcw,
  Star,
} from 'lucide-react';
import type { StoryLocationRequest } from '../../model/storyLocation';
import type { RenameSemanticTerm } from './SemanticTermChip';
import {
  rehearsalRangeOf,
  storyProjectionStepKey,
  type FlowGapSlot,
  type StoryProjectionDiff,
  type StoryScene,
} from '@evidence/model-core';
import type {
  RehearsalScope,
  StoryReviewComment,
  StoryReviewFocus,
  WhatIfFocus,
} from '@evidence/desktop-contracts/agentIpc';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import {
  ACCEPTANCE_STATUS_LABELS,
  Badge,
  Button,
  Textarea,
  Popover,
  PopoverContent,
  PopoverTrigger,
  FLOW_SECTION_LABELS,
  STORY_ROLE_BADGES,
} from '@evidence/desktop-ui-kit';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import { StorySandboxPane } from './StorySandboxPane';
import { revealContractField } from './StoryLensSlot';
import {
  StoryScriptView,
  type StoryEngineeringNavigation,
} from './StoryScriptView';
import type { Assumption } from '@evidence/schema';
import type { ReactNode } from 'react';
import {
  DisputePlaybackPane,
  type ProjectedDispute,
} from './DisputePlaybackPane';
import { disputeStepIn } from '../../state/disputeStepIn';
import { StoryCommentList } from './StoryCommentList';
import { useStoryRehearsal } from '../../state/useStoryRehearsal';
import {
  useStoryReviewComments,
  type QueuedComment,
  type StageStoryComments,
  type StoryCommentListPosition,
  type ValidateComments,
} from '../../state/useStoryReviewComments';

/** Presentation state can outlive the drawer without keeping its DOM mounted. */
export function useStoryDrawerViewState() {
  const scrollPositions = useRef(new Map<string, number>());
  const [prerequisites, setPrerequisites] = useState<{
    flowId?: string;
    open: boolean;
  }>();
  const [systemFields, setSystemFields] = useState<
    ReadonlyMap<string, boolean>
  >(new Map());
  const setSystemFieldOpen = useCallback(
    ({ sceneKey, open }: { sceneKey: string; open: boolean }) => {
      setSystemFields((current) => new Map(current).set(sceneKey, open));
    },
    [],
  );
  const comments = useStoryReviewComments();
  return {
    comments,
    scrollPositions,
    prerequisites,
    setPrerequisites,
    systemFields,
    setSystemFields: setSystemFieldOpen,
  };
}

interface StoryDrawerProps {
  viewState?: ReturnType<typeof useStoryDrawerViewState>;
  playback: StoryPlaybackController;
  focusWhatIf?: boolean;
  onWhatIfFocused?: () => void;
  onOpenWhatIf?: () => void;
  flowTitle?: string;
  collapsed?: boolean;
  aiConfigured?: boolean;
  onConfigureAi?: () => void;
  onOpenPrerequisite?: (storyId: string, stepId: string) => void;
  onOpenBranchEntity?: (nodeId: string) => void;
  onDiscussWhatIf?: (focus: WhatIfFocus) => void;
  activeReviewStep?: number;
  stepFocusVersion?: number;
  onReviewStep?: (sequence: number) => void;
  diff?: StoryProjectionDiff;
  assumptions?: readonly Assumption[];
  onResolveAssumption?: (resolution: {
    id: string;
    action: 'confirm' | 'reopen';
  }) => void;
  onDiscussReview?: (item: Assumption, scene?: StoryScene) => void;
  onDiscussDispute?: (
    item: { id: string; title: string },
    scene: StoryScene,
  ) => void;
  disputes?: NonNullable<StoryPlaybackController['projection']>['disputes'];
  onReviewDispute?: (id: string, status: ProjectedDispute['status']) => void;
  onDisputeSource?: (
    id: string,
    scene: StoryScene,
    source: { storyId: string; stepId: string; fieldName: string },
  ) => void;
  onSupplementDispute?: (id: string) => void;
  disputeFeedback?: React.ComponentProps<
    typeof DisputePlaybackPane
  >['feedback'];
  onQuestion?: (scene: StoryScene, fieldName: string) => void;
  onReviewRequest?: (
    request: {
      kind: 'dispute';
      targetStepRef: { storyId: string; stepId: string };
      fieldName: string;
    },
    scene: StoryScene,
  ) => void | Promise<boolean>;
  onRename?: RenameSemanticTerm;
  checkpointControl?: ReactNode;
  reviewJump?: StoryLocationRequest;
  onReviewLocated?: (nonce: number) => void;
  assumptionStepKeys?: ReadonlyMap<string, string>;
  favorite?: boolean;
  onToggleFavorite?: () => void;
  onReview?: (focus: StoryReviewFocus) => Promise<boolean>;
  reviewComments?: ReturnType<typeof useStoryReviewComments>;
  commentFlowLabels?: ReadonlyMap<string, string>;
  onStageComments?: StageStoryComments;
  onLocateComment?: (
    item: QueuedComment,
    position: StoryCommentListPosition,
  ) => boolean;
  validateComments?: ValidateComments;
  fieldReviewRequest?: number;
  onActiveFieldChange?: (fieldName?: string) => void;
  onVisitField?: (fieldName: string) => void;
  onViewConcept?: React.ComponentProps<typeof StoryScriptView>['onViewConcept'];
  hasConceptField?: React.ComponentProps<
    typeof StoryScriptView
  >['hasConceptField'];
  glossaryOpen?: boolean;
  busy?: boolean;
  engineering?: boolean;
  renderEngineering?: (
    scene: StoryScene,
    navigation: StoryEngineeringNavigation,
  ) => ReactNode;
  exampleProgress?: { exampleReady?: number; total: number };
  hasDeliverySummary?: boolean;
  stepBlockLabel?: (sequence: number) => string | undefined;
  renderDiagnostics?: (scene: StoryScene, blocking: boolean) => ReactNode;
  reviewStrip?: ReactNode;
  stageActions?: ReactNode;
  commentListOpen?: boolean;
  onCommentListClose?: () => void;
  commentListPosition?: StoryCommentListPosition;
  walkControls?: ReactNode;
  walkNotice?: ReactNode;
  structuralSources?: ReactNode;
  storyBadge?: keyof typeof STORY_ROLE_BADGES;
  onOpenEngineering?: () => void;
  onOpenBusiness?: () => void;
  onStartRehearsal?: () => void;
  rehearsalUnavailable?: boolean;
  rehearsalSuspended?: boolean;
  rehearsalInterruption?: number;
  interactionInterruption?: number;
  onGapSlot?: (slot: FlowGapSlot) => void;
  onRehearsalPrefix?: (scope: RehearsalScope) => void;
}

export const StoryDrawer = ({
  viewState,
  playback,
  focusWhatIf = false,
  onWhatIfFocused,
  onOpenWhatIf,
  flowTitle,
  collapsed = false,
  aiConfigured = true,
  onConfigureAi,
  onOpenBranchEntity,
  onOpenPrerequisite,
  onDiscussWhatIf,
  activeReviewStep,
  stepFocusVersion,
  onReviewStep,
  diff,
  assumptions,
  onResolveAssumption,
  onDiscussReview,
  onDiscussDispute,
  disputes = playback.projection?.disputes,
  onReviewDispute,
  onSupplementDispute,
  onDisputeSource,
  disputeFeedback,
  onReviewRequest,
  onQuestion,
  onRename,
  checkpointControl,
  reviewJump,
  onReviewLocated,
  assumptionStepKeys,
  favorite,
  onToggleFavorite,
  onReview,
  reviewComments,
  commentFlowLabels,
  onStageComments,
  onLocateComment,
  validateComments,
  fieldReviewRequest,
  onActiveFieldChange,
  onVisitField,
  onViewConcept,
  hasConceptField,
  glossaryOpen,
  busy = false,
  engineering = false,
  renderEngineering,
  stepBlockLabel,
  renderDiagnostics,
  exampleProgress,
  hasDeliverySummary,
  stageActions,
  commentListOpen: controlledCommentList,
  onCommentListClose,
  commentListPosition,
  walkControls,
  walkNotice,
  structuralSources,
  storyBadge,
  onOpenEngineering,
  onOpenBusiness,
  onStartRehearsal,
  rehearsalUnavailable = false,
  rehearsalSuspended = false,
  rehearsalInterruption,
  interactionInterruption,
  reviewStrip,
  onGapSlot,
  onRehearsalPrefix,
}: StoryDrawerProps) => {
  const localView = useStoryDrawerViewState();
  const {
    comments: localComments,
    scrollPositions,
    prerequisites,
    setPrerequisites,
    systemFields,
    setSystemFields,
  } = viewState ?? localView;
  const comments = reviewComments ?? localComments;
  const [localCommentListFlow, setCommentListFlow] = useState<string>();
  const [stepJump, setStepJump] = useState<{
    flowId?: string;
    sequence: number;
  }>();
  type CommentDraft = {
    flowId: string;
    scene: StoryScene;
    fieldName?: string;
    immediate?: boolean;
    text: string;
  };
  const [drafts, setDrafts] = useState<Record<string, CommentDraft>>({});
  const [draftTarget, setDraftTarget] = useState<Record<string, string>>({});
  const setDraft = (value: CommentDraft | undefined) => {
    const key = value
      ? JSON.stringify([
          value.flowId,
          storyProjectionStepKey(value.scene),
          value.fieldName,
        ])
      : draftTarget[flowId ?? ''];
    if (!key) return;
    if (value)
      setDraftTarget((previous) => ({ ...previous, [value.flowId]: key }));
    setDrafts((previous) => {
      const next = { ...previous };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });
  };
  const [sending, setSending] = useState(false);
  const [commentError, setCommentError] = useState(false);
  const [challenge, setChallenge] = useState<{
    flowId: string;
    stepIndex: number;
    fieldName: string;
    failed: boolean;
  }>();
  const scrollRoot = useRef<HTMLDivElement | null>(null);
  const rememberReadingOffset = useRef<() => void>(undefined);
  const consumedJumpRef = useRef<number>(undefined);
  const readingAnchor = useRef<{
    flow: string;
    key: string;
    offset: number;
    projection: StoryPlaybackController['projection'];
  }>(undefined);
  const [lostAnchor, setLostAnchor] = useState<string>();
  const scrollKey = playback.activeFlowId ?? '';
  const restoreScroll = useCallback(
    (element: HTMLDivElement | null) => {
      scrollRoot.current = element;
      if (element)
        element.scrollTop = scrollPositions.current.get(scrollKey) ?? 0;
    },
    [scrollKey, scrollPositions],
  );
  const { step, activeFlowId, projection } = playback;
  const activeStep = activeReviewStep ?? step?.sequence;
  const [revealVersion, setRevealVersion] = useState(0);
  const transport = useStoryRehearsal({
    playback,
    engineering,
    suspended: rehearsalSuspended,
    unavailable: collapsed || busy || rehearsalUnavailable,
    interruption: rehearsalInterruption,
    interactionInterruption,
    cursorVersion: stepFocusVersion,
    onStart: onStartRehearsal,
    reveal: () => setRevealVersion((version) => version + 1),
  });
  useLayoutEffect(() => {
    const root = scrollRoot.current;
    if (!root || !projection || projection.flowId !== scrollKey) return;
    const previous = readingAnchor.current;
    if (previous?.flow !== scrollKey)
      root.scrollTop = scrollPositions.current.get(scrollKey) ?? 0;
    const anchor =
      root.querySelector<HTMLElement>(`[data-story-step="${activeStep}"]`) ??
      root.querySelector<HTMLElement>('[data-story-step][aria-current="step"]');
    const navigationPending =
      reviewJump?.flowId === scrollKey &&
      reviewJump.nonce !== consumedJumpRef.current;
    if (previous?.flow === scrollKey && !navigationPending) {
      const matching = Array.from(
        root.querySelectorAll<HTMLElement>('[data-story-step-key]'),
      ).find((element) => element.dataset.storyStepKey === previous.key);
      if (
        matching &&
        (matching === anchor || previous.projection !== projection)
      ) {
        const offset =
          matching.getBoundingClientRect().top -
          root.getBoundingClientRect().top;
        root.scrollTop += offset - previous.offset;
        scrollPositions.current.set(scrollKey, root.scrollTop);
      } else if (!matching) {
        setLostAnchor(scrollKey);
      }
    }
    if (!anchor?.dataset.storyStepKey) return;
    const key = anchor.dataset.storyStepKey;
    let width = root.clientWidth;
    const offset = () =>
      anchor.getBoundingClientRect().top - root.getBoundingClientRect().top;
    const remember = () => {
      readingAnchor.current = {
        flow: scrollKey,
        key,
        offset: offset(),
        projection,
      };
    };
    remember();
    rememberReadingOffset.current = () => {
      if (root.clientWidth === width) remember();
    };
    const observer = new ResizeObserver(() => {
      const measuredWidth = root.clientWidth;
      if (!measuredWidth || measuredWidth === width || !anchor.isConnected)
        return;
      width = measuredWidth;
      const saved = readingAnchor.current;
      if (saved?.flow === scrollKey && saved.key === key)
        root.scrollTop += offset() - saved.offset;
      remember();
      scrollPositions.current.set(scrollKey, root.scrollTop);
    });
    observer.observe(root);
    return () => {
      observer.disconnect();
      rememberReadingOffset.current = undefined;
    };
  }, [
    activeStep,
    projection,
    reviewJump,
    scrollKey,
    scrollPositions,
    diff,
    assumptions,
    disputes,
  ]);
  const selectStep = onReviewStep ?? playback.jumpToStep;
  const [localWhatIfStep, setLocalWhatIfStep] = useState<string>();
  const title = flowTitle ?? projection?.storyTitle;
  const kind = storyBadge ? STORY_ROLE_BADGES[storyBadge] : undefined;
  const act = playback.activeAct;
  const atEnd =
    playback.stepCount > 0 && playback.stepNumber === playback.stepCount;
  const PlayIcon = transport.playing ? Pause : atEnd ? RotateCcw : Play;
  const playLabel = transport.playing
    ? '暂停演练'
    : atEnd
      ? '重新演练'
      : '开始演练';
  const contextCrumb = (
    <>
      <BookOpen aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="truncate">
        {projection?.journey
          ? FLOW_SECTION_LABELS.journeys
          : projection?.source === 'structural'
            ? FLOW_SECTION_LABELS.structural
            : FLOW_SECTION_LABELS.stories}
      </span>
      {(act?.contextLabel ?? projection?.primaryContextLabel) && (
        <>
          <ChevronRight aria-hidden="true" className="size-3 shrink-0" />
          <span className="truncate">
            {act?.contextLabel ?? projection?.primaryContextLabel}
          </span>
        </>
      )}
      {act && (
        <>
          <ChevronRight aria-hidden="true" className="size-3 shrink-0" />
          <span className="truncate">
            幕 {(projection?.acts?.indexOf(act) ?? 0) + 1} ·{' '}
            {act.alias ?? act.storyTitle}
          </span>
        </>
      )}
    </>
  );
  const progress = projection?.prefixProgress;
  const frontier = progress?.frontierStepSequence;
  const rehearsal = rehearsalRangeOf(progress);
  const flowId = projection?.flowId;
  const scenes = projection?.scenes ?? [];
  const disputesByStep = new Map<
    number,
    NonNullable<StoryDrawerProps['disputes']>[number][]
  >();
  for (const dispute of disputes ?? []) {
    const target = disputeStepIn(scenes, dispute);
    if (!target) continue;
    const items = disputesByStep.get(target.stepIndex) ?? [];
    items.push(dispute);
    disputesByStep.set(target.stepIndex, items);
  }
  const [consumedReviewJump, setConsumedReviewJump] = useState<number>();
  const [locationStatus, setLocationStatus] = useState<{
    nonce: number;
    text: string;
  }>();
  const request = reviewJump?.flowId === activeFlowId ? reviewJump : undefined;
  const pendingReview =
    request &&
    request.nonce !== consumedReviewJump &&
    request.source !== 'initial' &&
    !playback.loading &&
    !playback.stale
      ? request
      : undefined;
  const reviewScene = pendingReview?.stepKey
    ? scenes.find(
        (scene) => storyProjectionStepKey(scene) === pendingReview.stepKey,
      )
    : undefined;
  const pendingStep =
    stepJump?.flowId === activeFlowId && stepJump?.sequence === activeStep
      ? stepJump
      : undefined;
  const jumpSequence = reviewScene?.stepIndex ?? pendingStep?.sequence;
  const jumpToScene = (sequence: number) => {
    transport.stop();
    selectStep(sequence);
    setStepJump({ flowId: activeFlowId, sequence });
  };
  useLayoutEffect(() => {
    if (
      collapsed ||
      !projection ||
      playback.loading ||
      playback.stale ||
      (!pendingStep && !pendingReview)
    )
      return;
    const root = scrollRoot.current;
    if (!root) return;
    const scene = root.querySelector<HTMLElement>(
      `[data-story-step="${jumpSequence}"]`,
    );
    if (jumpSequence !== undefined && !scene) return;
    if (
      pendingReview?.source === 'history' &&
      reviewScene &&
      scrollPositions.current.has(scrollKey)
    ) {
      root.scrollTop = scrollPositions.current.get(scrollKey)!;
      consumedJumpRef.current = pendingReview.nonce;
      setConsumedReviewJump(pendingReview.nonce);
      rememberReadingOffset.current?.();
      return;
    }
    let target = scene ?? undefined;
    let status: string | undefined;
    const field = pendingReview?.fieldName;
    const item = pendingReview?.item;
    if (field) {
      target = Array.from(
        scene?.querySelectorAll<HTMLElement>('[data-story-field]') ?? [],
      ).find(
        (element) =>
          (element.dataset.storyField === field ||
            element.dataset.storyFieldAlias === field) &&
          !element.closest('[inert]'),
      );
      if (target?.closest('[data-story-lens="engineering"]'))
        revealContractField(target);
      if (!target) status = '此字段已变化，已保留在当前步骤。';
    } else if (item) {
      const attribute =
        item.kind === 'assumption' ? 'data-assumption-id' : 'data-dispute-id';
      const selector =
        item.kind === 'assumption'
          ? '[data-assumption-id]'
          : '[data-dispute-id]';
      target = Array.from(
        scene?.querySelectorAll<HTMLElement>(selector) ?? [],
      ).find(
        (element) =>
          element.getAttribute(attribute) === item.id &&
          !element.closest('[inert]'),
      );
      if (!target) status = '这条待办已变化，请重新打开。';
    } else if (pendingReview?.engineering) {
      target =
        scene?.querySelector<HTMLElement>('[data-engineering-contract]') ??
        scene ??
        undefined;
    }
    if (pendingReview?.stepKey && !reviewScene) {
      target =
        root.querySelector<HTMLElement>(
          '[data-story-step][aria-current="step"]',
        ) ?? undefined;
      status ??= '此步骤已变化，请重新选择。';
    }
    target ??= scene ?? root;
    const viewport = root.getBoundingClientRect();
    const card = scene?.getBoundingClientRect();
    const targetBounds = target.getBoundingClientRect();
    const action =
      item && target.querySelector<HTMLElement>('button:not(:disabled)');
    const actionBounds = action ? action.getBoundingClientRect() : undefined;
    const bounds =
      card && card.height <= viewport.height
        ? card
        : targetBounds.height > viewport.height && actionBounds
          ? { top: targetBounds.top, bottom: actionBounds.bottom }
          : targetBounds;
    if (bounds.bottom - bounds.top > viewport.height) {
      root.scrollTop +=
        (actionBounds?.bottom ?? bounds.top) -
        (actionBounds ? viewport.bottom : viewport.top);
    } else if (bounds.top < viewport.top)
      root.scrollTop += bounds.top - viewport.top;
    else if (bounds.bottom > viewport.bottom)
      root.scrollTop += bounds.bottom - viewport.bottom;
    if (
      pendingStep ||
      field ||
      item ||
      pendingReview?.source === 'diagnostic' ||
      pendingReview?.source === 'receipt' ||
      pendingReview?.source === 'command'
    )
      target.focus({ preventScroll: true });
    if (pendingStep) setStepJump(undefined);
    if (pendingReview) {
      if (status)
        setLocationStatus({ nonce: pendingReview.nonce, text: status });
      consumedJumpRef.current = pendingReview.nonce;
      setConsumedReviewJump(pendingReview.nonce);
      if (!status && item) onReviewLocated?.(pendingReview.nonce);
      setLostAnchor(undefined);
      if (
        reviewScene?.documentCard.systemFields.some(
          ({ name }) => name === field,
        )
      )
        setSystemFields({
          sceneKey: JSON.stringify([projection.flowId, pendingReview.stepKey]),
          open: true,
        });
    }
  }, [
    collapsed,
    projection,
    playback.loading,
    playback.stale,
    jumpSequence,
    pendingStep,
    pendingReview,
    onReviewLocated,
    reviewScene,
    setSystemFields,
    scrollKey,
    scrollPositions,
  ]);
  const queued = comments.forFlow(flowId);
  const currentDraft = drafts[draftTarget[flowId ?? ''] ?? ''];
  const canComment = projection?.source === 'authored' && !!flowId;
  const openComment = canComment
    ? (scene: StoryScene, fieldName?: string, immediate?: boolean) => {
        setCommentError(false);
        const key = JSON.stringify([
          flowId,
          storyProjectionStepKey(scene),
          fieldName,
        ]);
        setDraft({
          flowId,
          scene,
          fieldName,
          immediate: !!onReview && immediate,
          text: drafts[key]?.text ?? '',
        });
      }
    : undefined;
  const onDispute =
    onReviewRequest && !busy && projection?.source === 'authored' && flowId
      ? async (scene: StoryScene, fieldName: string) => {
          const request = {
            flowId,
            stepIndex: scene.stepIndex,
            fieldName,
            failed: false,
          };
          const fail = () =>
            setChallenge((current) =>
              current === request ? { ...request, failed: true } : current,
            );
          setChallenge(request);
          try {
            const result = await onReviewRequest(
              {
                kind: 'dispute',
                targetStepRef: { storyId: scene.storyId, stepId: scene.stepId },
                fieldName,
              },
              scene,
            );
            if (result === false) fail();
          } catch {
            fail();
          }
        }
      : undefined;
  const renderInlineDisputes = (item: StoryScene) => {
    const records = disputesByStep.get(item.stepIndex) ?? [];
    const pending =
      challenge?.flowId === flowId &&
      challenge?.stepIndex === item.stepIndex &&
      !records.some(
        ({ fieldTarget }) => fieldTarget?.fieldName === challenge.fieldName,
      )
        ? challenge
        : undefined;
    return (
      (records.length > 0 || pending) && (
        <section
          aria-label="本步争议"
          className="rounded-lg border border-warning-border bg-warning-subtle/50 pt-2"
        >
          <h4 className="px-2 pb-1 text-xs font-semibold text-warning">
            争议举证
          </h4>
          {pending && (
            <p
              role={pending.failed ? 'alert' : 'status'}
              className="px-2 pb-2 text-xs text-muted-foreground"
            >
              {pending.failed
                ? '未能生成质询，可从字段菜单重试。'
                : '正在核对所选字段的举证。'}
            </p>
          )}
          <DisputePlaybackPane
            disputes={records}
            disabled={busy}
            onReview={onReviewDispute}
            onDiscuss={
              onDiscussDispute &&
              ((dispute) => {
                transport.stop();
                onDiscussDispute(dispute, item);
              })
            }
            onSupplement={onSupplementDispute}
            feedback={disputeFeedback}
            onJump={(id, source) => {
              if (onDisputeSource) {
                onDisputeSource(id, item, source);
                return;
              }
              const { storyId, stepId } = source;
              const target = projection?.scenes.find(
                (item) => item.storyId === storyId && item.stepId === stepId,
              );
              if (target) jumpToScene(target.stepIndex);
              else onOpenPrerequisite?.(storyId, stepId);
            }}
          />
        </section>
      )
    );
  };
  const submitReview = async (send: () => Promise<boolean>) => {
    if (sending || busy) return false;
    setSending(true);
    setCommentError(false);
    try {
      if (await send()) return true;
      setCommentError(true);
      return false;
    } catch {
      setCommentError(true);
      return false;
    } finally {
      setSending(false);
    }
  };
  const sendDraft = () => {
    if (!currentDraft || !flowId) return;
    const { scene, fieldName, immediate, text } = currentDraft;
    if (!text.trim()) return;
    const comment: StoryReviewComment = {
      storyId: scene.storyId,
      stepId: scene.stepId,
      stepSequence: scene.stepIndex,
      workObjectRef: scene.activity.workObject.entityId,
      fieldName,
      comment: text.trim(),
    };
    if (immediate && onReview) {
      const focus = { flowId, comments: [comment] };
      void submitReview(() => {
        const validated = validateComments?.(focus, [
          { stepKey: storyProjectionStepKey(scene) },
        ]);
        if (validated && !validated.focus) return Promise.resolve(false);
        return onReview(validated?.focus ?? focus);
      }).then((success) => {
        if (success)
          setDrafts((previous) => {
            const key = JSON.stringify([
              flowId,
              storyProjectionStepKey(scene),
              fieldName,
            ]);
            if (previous[key] !== currentDraft) return previous;
            const next = { ...previous };
            delete next[key];
            return next;
          });
      });
    } else if (queued.length < 50) {
      comments.add(flowId, comment, storyProjectionStepKey(scene));
      setDraft(undefined);
    }
  };
  return (
    <section
      aria-label="业务故事"
      aria-busy={playback.loading}
      inert={collapsed}
      lang="zh-CN"
      className="flex h-full min-h-0 min-w-0 flex-col bg-background text-sm text-foreground @container/stage"
    >
      {(title || stageActions) && (
        <header className="shrink-0 border-b border-border bg-surface px-[clamp(16px,4cqi,40px)] pt-3 pb-3">
          <div className="mx-auto grid min-h-[100px] max-w-[940px] content-start gap-1.5">
            <div className="flex min-w-0 items-center justify-between gap-2">
              {walkControls ? (
                <Popover key={activeFlowId}>
                  <PopoverTrigger asChild>
                    <Button
                      size="xs"
                      variant="ghost"
                      className="min-w-0 justify-start px-0 text-xs"
                      aria-label="流程上下文与走查历史"
                      onClick={transport.stop}
                    >
                      {contextCrumb}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    className="w-auto max-w-[min(90vw,34rem)]"
                  >
                    {walkControls}
                  </PopoverContent>
                </Popover>
              ) : (
                <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                  {contextCrumb}
                </div>
              )}
              <div
                role="group"
                aria-label="故事演练"
                data-story-transport=""
                className="flex shrink-0 items-center gap-1"
              >
                <Button
                  size="sm"
                  variant="ghost"
                  className="bg-accent text-primary"
                  aria-label={playLabel}
                  disabled={!transport.ready || playback.stepCount < 2}
                  onClick={transport.start}
                >
                  <PlayIcon aria-hidden="true" className="size-3.5" />
                  <span className="hidden @min-[440px]/stage:inline">
                    {transport.playing || atEnd ? playLabel : '演练故事'}
                  </span>
                </Button>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label="上一步"
                  disabled={!transport.ready || !playback.canPrevious}
                  onClick={() => {
                    transport.stop();
                    playback.previous();
                  }}
                >
                  <ChevronLeft aria-hidden="true" className="size-3.5" />
                </Button>
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                  {String(playback.stepNumber).padStart(2, '0')} /{' '}
                  {String(playback.stepCount).padStart(2, '0')}
                </span>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label="下一步"
                  disabled={!transport.ready || !playback.canNext}
                  onClick={() => {
                    transport.stop();
                    playback.next();
                  }}
                >
                  <ChevronRight aria-hidden="true" className="size-3.5" />
                </Button>
              </div>
            </div>
            <div className="flex min-h-8 min-w-0 flex-wrap items-center gap-2">
              <h1
                tabIndex={-1}
                className="min-w-0 truncate text-[23px] leading-tight font-bold"
                title={title}
              >
                {title}
              </h1>
              {kind && (
                <Badge
                  variant={kind.variant}
                  className={
                    storyBadge === 'primary'
                      ? 'rounded border-transparent bg-accent text-[11px] text-primary'
                      : undefined
                  }
                >
                  {kind.label}
                </Badge>
              )}
              {onToggleFavorite && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={favorite ? '取消收藏流程' : '收藏流程'}
                  aria-pressed={!!favorite}
                  title={favorite ? '取消收藏流程' : '收藏流程'}
                  onClick={onToggleFavorite}
                >
                  <Star
                    aria-hidden="true"
                    className={
                      favorite ? 'size-4 fill-primary text-primary' : 'size-4'
                    }
                  />
                </Button>
              )}
              {(hasDeliverySummary || progress) && (
                <span
                  role="status"
                  className="ms-auto flex shrink-0 items-center gap-1 text-xs tabular-nums text-muted-foreground"
                >
                  {hasDeliverySummary ? '示例就绪' : '已编译'}{' '}
                  {exampleProgress?.exampleReady === undefined &&
                  hasDeliverySummary ? (
                    <span>待检查</span>
                  ) : (
                    <>
                      <strong className="font-semibold text-foreground">
                        {exampleProgress?.exampleReady ??
                          progress?.compiledCount}
                        /{exampleProgress?.total ?? progress?.totalCount}
                      </strong>{' '}
                      步
                      {exampleProgress?.exampleReady !== undefined &&
                        exampleProgress.exampleReady ===
                          exampleProgress.total && (
                          <CircleCheck
                            aria-hidden="true"
                            className="ms-1 size-3.5 text-success"
                          />
                        )}
                    </>
                  )}
                </span>
              )}
            </div>
            <div className="flex min-h-8 min-w-0 flex-wrap items-center justify-between gap-x-2">
              <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="tabular-nums">共 {playback.stepCount} 步</span>
                {reviewStrip}
                {controlledCommentList === undefined && queued.length > 0 && (
                  <Button
                    size="xs"
                    variant="ghost"
                    className="tabular-nums"
                    onClick={() => setCommentListFlow(flowId)}
                  >
                    修改意见 {queued.length}
                  </Button>
                )}
              </div>
              <div className="ms-auto flex flex-wrap items-center justify-end gap-1">
                {stageActions}
              </div>
            </div>
          </div>
        </header>
      )}
      {walkNotice}
      {lostAnchor === scrollKey && (
        <p role="status" className="px-3 py-1 text-xs text-muted-foreground">
          原阅读步骤已删除，请重新选择。
        </p>
      )}
      {request && locationStatus?.nonce === request.nonce && (
        <p role="status" className="px-3 py-1 text-xs text-muted-foreground">
          {locationStatus.text}
        </p>
      )}
      <div
        ref={restoreScroll}
        tabIndex={0}
        aria-label="故事阅读区"
        data-story-scroll=""
        onScroll={(event) => {
          if (projection?.flowId === scrollKey)
            scrollPositions.current.set(
              scrollKey,
              event.currentTarget.scrollTop,
            );
          rememberReadingOffset.current?.();
        }}
        className="mx-auto flex min-h-0 w-full flex-1 flex-col overflow-y-auto overscroll-contain [scrollbar-width:thin] [overflow-anchor:none]"
      >
        <div className="mx-auto flex w-full max-w-[940px] flex-col gap-3 ps-[clamp(16px,4cqi,40px)] pe-[max(12px,calc(clamp(16px,4cqi,40px)+100%-100cqi))] pt-[22px] pb-8">
          {playback.projection?.source === 'structural' ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">
                {FLOW_SECTION_LABELS.structural}（仅预览）
              </Badge>
              {structuralSources}
            </div>
          ) : (
            (rehearsal ||
              (progress?.frontierCategory === 'modeling' &&
                frontier !== undefined)) && (
              <div className="flex flex-wrap items-center gap-2">
                {progress?.frontierCategory === 'modeling' &&
                  frontier !== undefined && (
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => jumpToScene(frontier)}
                    >
                      聚焦{ACCEPTANCE_STATUS_LABELS.frontier.label}（第{' '}
                      {frontier} 步）
                    </Button>
                  )}
                {rehearsal && flowId && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={!onRehearsalPrefix}
                    onClick={() =>
                      onRehearsalPrefix?.({ flowId, ...rehearsal })
                    }
                  >
                    补全前 {rehearsal.toStep} 步示例单据
                  </Button>
                )}
              </div>
            )
          )}
          {playback.projection?.kind === 'breach_branch' &&
            playback.projection.branchContext && (
              <div
                role="note"
                aria-label="违约处置分支说明"
                className="flex items-baseline gap-1.5 rounded-lg border border-warning-border bg-warning-subtle px-2.5 py-1.5 text-[11.5px] text-warning"
              >
                <strong className="shrink-0 font-semibold">
                  <span aria-hidden="true">⑂ </span>违约处置分支
                </strong>
                <span className="wrap-anywhere">
                  {playback.projection.branchContext}
                </span>
              </div>
            )}
          {!projection?.acts?.length &&
          projection?.prerequisiteFacts?.length ? (
            <details
              key={`prerequisites:${activeFlowId}`}
              open={
                prerequisites !== undefined &&
                prerequisites.flowId === activeFlowId &&
                prerequisites.open
              }
              onToggle={(event) => {
                const { open } = event.currentTarget;
                setPrerequisites({ flowId: activeFlowId, open });
              }}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5"
            >
              <summary className="cursor-pointer font-semibold">
                此前已完成的步骤
              </summary>
              <ul className="mt-1 list-disc space-y-1 ps-4">
                {projection.prerequisiteFacts.map(
                  ({
                    storyId,
                    title,
                    alias,
                    instanceLabel,
                    receipts,
                    steps,
                  }) => (
                    <li key={alias ?? storyId} className="wrap-anywhere">
                      {title}
                      {alias ? `（${alias}）` : ''}
                      {instanceLabel ? ` · ${instanceLabel}` : ''} ·{' '}
                      {steps?.length && onOpenPrerequisite
                        ? steps.map(({ stepId, label }) => (
                            <Button
                              key={stepId}
                              size="xs"
                              variant="ghost"
                              onClick={() =>
                                onOpenPrerequisite(storyId, stepId)
                              }
                            >
                              {label} ↗
                            </Button>
                          ))
                        : receipts.join('、')}
                    </li>
                  ),
                )}
              </ul>
            </details>
          ) : null}
          {projection && (
            <StoryScriptView
              key={projection.flowId}
              projection={projection}
              activeStep={activeStep}
              stepFocusVersion={stepFocusVersion}
              revealVersion={revealVersion}
              onInteraction={transport.stop}
              onOpenEngineering={onOpenEngineering}
              onOpenBusiness={onOpenBusiness}
              disputeCounts={disputesByStep}
              jumpStep={
                jumpSequence ?? (focusWhatIf ? step?.sequence : undefined)
              }
              location={request}
              revealField={pendingReview?.fieldName}
              onActiveStep={selectStep}
              fieldReviewRequest={fieldReviewRequest}
              onActiveFieldChange={onActiveFieldChange}
              onVisitField={onVisitField}
              onViewConcept={
                onViewConcept &&
                ((entityId, attribute, location) => {
                  transport.stop();
                  onViewConcept(entityId, attribute, location);
                })
              }
              hasConceptField={hasConceptField}
              glossaryOpen={glossaryOpen}
              onComment={openComment}
              diff={diff}
              assumptions={assumptions}
              assumptionStepKeys={assumptionStepKeys}
              onResolveAssumption={onResolveAssumption}
              onDiscussReview={onDiscussReview}
              busy={busy}
              engineering={engineering}
              renderEngineering={renderEngineering}
              stepBlockLabel={stepBlockLabel}
              renderDiagnostics={renderDiagnostics}
              onRename={onRename}
              onDispute={onDispute}
              onQuestion={
                onQuestion &&
                ((scene, fieldName) => {
                  transport.stop();
                  onQuestion(scene, fieldName);
                })
              }
              renderDisputes={renderInlineDisputes}
              onGapSlot={onGapSlot}
              systemFields={systemFields}
              onSystemFieldsChange={setSystemFields}
              renderWhatIf={(scene, actions) =>
                step?.sequence === scene.stepIndex && (
                  <StorySandboxPane
                    key={step.ref}
                    actions={actions}
                    playback={playback}
                    onInteraction={transport.stop}
                    focusRequested={focusWhatIf || localWhatIfStep === step.ref}
                    onFocused={() => {
                      setLocalWhatIfStep(undefined);
                      onWhatIfFocused?.();
                    }}
                    aiConfigured={aiConfigured}
                    onConfigureAi={onConfigureAi}
                    onOpenBranchEntity={onOpenBranchEntity}
                    onDiscussWhatIf={onDiscussWhatIf}
                    onPlayBranch={playback.selectFlow}
                    onOpenRequest={(request) => {
                      transport.stop();
                      playback.jumpToStep(request.sequence);
                      if (onOpenWhatIf) onOpenWhatIf();
                      else setLocalWhatIfStep(request.ref);
                    }}
                  />
                )
              }
            />
          )}
        </div>
      </div>
      {checkpointControl && (
        <div className="shrink-0 border-t border-border bg-surface px-3 py-2">
          {checkpointControl}
        </div>
      )}
      {(currentDraft || commentError) && (
        <footer className="shrink-0 space-y-2 border-t border-border bg-surface p-3">
          {currentDraft && (
            <form
              className="space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                sendDraft();
              }}
            >
              <label className="block space-y-1 font-medium">
                <span>
                  第 {currentDraft.scene.stepIndex} 步《
                  {currentDraft.scene.activity.workObject.entityLabel}》
                  {currentDraft.fieldName ? ` · ${currentDraft.fieldName}` : ''}
                </span>
                <Textarea
                  autoFocus
                  value={currentDraft.text}
                  maxLength={4000}
                  placeholder="说明这一步应该怎么改"
                  onChange={(event) =>
                    setDraft({
                      ...currentDraft,
                      text: event.currentTarget.value,
                    })
                  }
                />
              </label>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="submit"
                  size="xs"
                  disabled={
                    sending ||
                    !currentDraft.text.trim() ||
                    (currentDraft.immediate ? busy : queued.length >= 50)
                  }
                >
                  {currentDraft.immediate ? '交给 AI 修改' : '保存修改意见'}
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => setDraft(undefined)}
                >
                  取消
                </Button>
              </div>
            </form>
          )}
          {commentError && (
            <p role="alert" className="text-destructive">
              本轮修订未完成，可重试。已收集的意见仍保留。
            </p>
          )}
        </footer>
      )}
      {flowId && (controlledCommentList ?? localCommentListFlow === flowId) && (
        <StoryCommentList
          key={flowId}
          comments={comments}
          flowLabels={commentFlowLabels}
          flowId={flowId}
          queue={queued}
          onStageComments={onStageComments}
          position={commentListPosition}
          validate={validateComments}
          onLocate={onLocateComment}
          onClose={onCommentListClose ?? (() => setCommentListFlow(undefined))}
        />
      )}
    </section>
  );
};
