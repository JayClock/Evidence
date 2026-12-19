import type { RenameSemanticTerm } from './SemanticTermChip';
import {
  rehearsalRangeOf,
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
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  ACCEPTANCE_STATUS_LABELS,
  Badge,
  Button,
  Textarea,
  FLOW_SECTION_LABELS,
} from '@evidence/desktop-ui-kit';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import { StorySandboxPane } from './StorySandboxPane';
import { StoryScriptView } from './StoryScriptView';
import type {
  Assumption,
  AssumptionResolution,
  StoryReviewRequest,
} from '@evidence/schema';
import type { ReactNode } from 'react';
import { DisputePlaybackPane } from './DisputePlaybackPane';
import { disputeStepIn } from '../../state/disputeStepIn';
import { useStoryReviewComments } from '../../state/useStoryReviewComments';

/** Presentation state can outlive the drawer without keeping its DOM mounted. */
export function useStoryDrawerViewState() {
  const scrollPositions = useRef(new Map<string, number>());
  const [prerequisites, setPrerequisites] = useState<{
    flowId?: string;
    open: boolean;
  }>();
  const [systemFields, setSystemFields] = useState<{
    sceneKey: string;
    open: boolean;
  }>();
  const comments = useStoryReviewComments();
  return {
    comments,
    scrollPositions,
    prerequisites,
    setPrerequisites,
    systemFields,
    setSystemFields,
  };
}

interface StoryDrawerProps {
  viewState?: ReturnType<typeof useStoryDrawerViewState>;
  playback: StoryPlaybackController;
  focusWhatIf?: boolean;
  onWhatIfFocused?: () => void;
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
  revisingAssumptionId?: string;
  revisedAssumptionId?: string;
  onResolveAssumption?: (resolution: AssumptionResolution) => void;
  disputes?: NonNullable<StoryPlaybackController['projection']>['disputes'];
  onReviewDispute?: (id: string, status: 'accepted' | 'gap_reported') => void;
  onReviewRequest?: (request: StoryReviewRequest) => void | Promise<boolean>;
  onRename?: RenameSemanticTerm;
  checkpointControl?: ReactNode;
  reviewJump?: StoryReviewJump;
  onReview?: (focus: StoryReviewFocus) => Promise<boolean>;
  busy?: boolean;
  engineering?: boolean;
  renderEngineering?: (scene: StoryScene, expanded: boolean) => ReactNode;
  renderDiagnostics?: (scene: StoryScene) => ReactNode;
  reviewStrip?: ReactNode;
  stageActions?: ReactNode;
  onZoomDomain?: (contextRef: string) => void;
  onGapSlot?: (slot: FlowGapSlot) => void;
  onRehearsalPrefix?: (scope: RehearsalScope) => void;
}

export interface StoryReviewJump {
  target: 'assumption' | 'dispute' | 'step' | 'engineering';
  nonce: number;
  flowId: string;
  sequence?: number;
  assumptionId?: string;
  disputeId?: string;
}

export const StoryDrawer = ({
  viewState,
  playback,
  focusWhatIf = false,
  onWhatIfFocused,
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
  revisingAssumptionId,
  revisedAssumptionId,
  onResolveAssumption,
  disputes = playback.projection?.disputes,
  onReviewDispute,
  onReviewRequest,
  onRename,
  checkpointControl,
  reviewJump,
  onReview,
  busy = false,
  engineering = false,
  renderEngineering,
  renderDiagnostics,
  stageActions,
  reviewStrip,
  onZoomDomain,
  onGapSlot,
  onRehearsalPrefix,
}: StoryDrawerProps) => {
  const localView = useStoryDrawerViewState();
  const {
    comments,
    scrollPositions,
    prerequisites,
    setPrerequisites,
    systemFields,
    setSystemFields,
  } = viewState ?? localView;
  const [stepJump, setStepJump] = useState<{
    flowId?: string;
    sequence: number;
  }>();
  const [draft, setDraft] = useState<{
    flowId: string;
    scene: StoryScene;
    fieldName?: string;
    immediate?: boolean;
    text: string;
  }>();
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
  useLayoutEffect(() => {
    const root = scrollRoot.current;
    const anchor = root?.querySelector<HTMLElement>(
      `[data-story-step="${activeStep}"]`,
    );
    if (!root || !anchor) return;
    let width = root.clientWidth;
    const offset = () =>
      anchor.getBoundingClientRect().top - root.getBoundingClientRect().top;
    let readingOffset = offset();
    rememberReadingOffset.current = () => {
      if (root.clientWidth === width) readingOffset = offset();
    };
    const observer = new ResizeObserver(() => {
      const measuredWidth = root.clientWidth;
      if (!measuredWidth || measuredWidth === width || !anchor.isConnected)
        return;
      width = measuredWidth;
      root.scrollTop += offset() - readingOffset;
      scrollPositions.current.set(scrollKey, root.scrollTop);
    });
    observer.observe(root);
    return () => {
      observer.disconnect();
      rememberReadingOffset.current = undefined;
    };
  }, [activeStep, playback.projection, scrollKey, scrollPositions]);
  const selectStep = onReviewStep ?? playback.jumpToStep;
  const title = flowTitle ?? projection?.storyTitle;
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
    if (dispute.status === 'accepted') continue;
    const target = disputeStepIn(scenes, dispute);
    if (!target) continue;
    const items = disputesByStep.get(target.stepIndex) ?? [];
    items.push(dispute);
    disputesByStep.set(target.stepIndex, items);
  }
  const [consumedReviewJump, setConsumedReviewJump] = useState<number>();
  const reviewSequence =
    reviewJump?.target === 'dispute'
      ? (Array.from(disputesByStep).find(([, items]) =>
          items.some(({ id }) => id === reviewJump.disputeId),
        )?.[0] ?? reviewJump.sequence)
      : reviewJump?.sequence;
  const pendingReview =
    reviewJump?.flowId === activeFlowId &&
    reviewJump?.nonce !== consumedReviewJump
      ? reviewJump
      : undefined;
  const pendingStep =
    stepJump?.flowId === activeFlowId && stepJump?.sequence === activeStep
      ? stepJump
      : undefined;
  const jumpSequence =
    pendingStep?.sequence ?? (pendingReview ? reviewSequence : undefined);
  const jumpToScene = (sequence: number) => {
    selectStep(sequence);
    setStepJump({ flowId: activeFlowId, sequence });
  };
  // Expose focus only once the forced expansion has been consumed. Otherwise a
  // click immediately after focus can still be overridden by the jump.
  const focusAfterJump = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const target = focusAfterJump.current;
    if (!target) return;
    focusAfterJump.current = null;
    if (!target.isConnected) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({
      block: 'nearest',
      behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  }, [consumedReviewJump, stepJump]);
  useEffect(() => {
    if (
      (!pendingStep && !pendingReview) ||
      collapsed ||
      !projection ||
      playback.loading ||
      playback.stale
    )
      return;
    const frame = requestAnimationFrame(() => {
      const root = scrollRoot.current;
      const scene =
        jumpSequence === undefined
          ? undefined
          : root?.querySelector<HTMLElement>(
              `[data-story-step="${jumpSequence}"]`,
            );
      let target = scene;
      if (pendingStep) {
        setStepJump(undefined);
      } else if (pendingReview?.target === 'engineering') {
        target =
          scene?.querySelector<HTMLElement>('[data-engineering-contract]') ??
          scene;
      } else if (pendingReview?.target === 'assumption') {
        target =
          Array.from(
            root?.querySelectorAll<HTMLElement>('[data-assumption-id]') ?? [],
          ).find((card) =>
            pendingReview.assumptionId
              ? card.dataset.assumptionId === pendingReview.assumptionId
              : card.dataset.pending === 'true',
          ) ?? scene;
      } else if (pendingReview?.target === 'dispute') {
        target = Array.from(
          scene?.querySelectorAll<HTMLElement>('[data-dispute-id]') ?? [],
        ).find((card) => card.dataset.disputeId === pendingReview.disputeId);
      }
      if (!target) return;
      if (!pendingStep) {
        setConsumedReviewJump(pendingReview?.nonce);
        if (jumpSequence !== undefined && jumpSequence !== activeStep)
          selectStep(jumpSequence);
      }
      focusAfterJump.current = target;
    });
    return () => cancelAnimationFrame(frame);
  }, [
    pendingStep,
    pendingReview,
    collapsed,
    projection,
    playback.loading,
    playback.stale,
    jumpSequence,
    activeStep,
    selectStep,
  ]);
  const queued = comments.queue.filter((item) => item.flowId === flowId);
  const currentDraft = draft?.flowId === flowId ? draft : undefined;
  const canComment =
    !!onReview && projection?.source === 'authored' && !!flowId;
  const openComment = canComment
    ? (scene: StoryScene, fieldName?: string, immediate?: boolean) => {
        setCommentError(false);
        setDraft({ flowId, scene, fieldName, immediate, text: '' });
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
          setChallenge(request);
          try {
            const result = await onReviewRequest({
              kind: 'dispute',
              targetStepRef: { storyId: scene.storyId, stepId: scene.stepId },
              fieldName,
            });
            if (result === false) setChallenge({ ...request, failed: true });
          } catch {
            setChallenge({ ...request, failed: true });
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
            onFix={
              onReviewRequest &&
              ((disputeId) => {
                void onReviewRequest({ kind: 'dispute', disputeId });
              })
            }
            onJump={(storyId, stepId) => {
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
    if (!currentDraft || !onReview || !flowId) return;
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
    if (immediate) {
      void submitReview(() => onReview({ flowId, comments: [comment] })).then(
        (success) => {
          if (success)
            setDraft((latest) =>
              latest === currentDraft ? undefined : latest,
            );
        },
      );
    } else if (queued.length < 50) {
      comments.add(flowId, comment);
      setDraft(undefined);
    }
  };
  return (
    <section
      aria-label="业务故事"
      aria-busy={playback.loading}
      inert={collapsed}
      lang="zh-CN"
      className="flex h-full min-h-0 min-w-0 flex-col bg-surface text-sm text-foreground"
    >
      {(title || stageActions) && (
        <header className="flex min-h-11 shrink-0 items-center gap-2 border-b border-border bg-surface px-3.5 py-1.5">
          <h1
            tabIndex={-1}
            className="min-w-0 flex-1 truncate text-base font-semibold"
            title={title}
          >
            {title}
          </h1>
          {stageActions}
          {progress && (
            <span
              role="status"
              className="shrink-0 text-xs tabular-nums text-muted-foreground"
            >
              已就绪 {progress.compiledCount}/{progress.totalCount} 步
            </span>
          )}
        </header>
      )}
      {reviewStrip}
      <div
        ref={restoreScroll}
        tabIndex={0}
        aria-label="故事阅读区"
        onScroll={(event) => {
          scrollPositions.current.set(scrollKey, event.currentTarget.scrollTop);
          rememberReadingOffset.current?.();
        }}
        className="mx-auto flex min-h-0 w-full flex-1 flex-col overflow-y-auto overscroll-contain [scrollbar-gutter:stable]"
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-3.5 pt-3 pb-4">
          {disputesByStep.size > 0 && (
            <nav
              aria-label="争议待核对"
              className="flex flex-wrap items-center gap-1 rounded-lg border border-warning-border bg-warning-subtle px-2.5 py-1 text-xs text-warning"
            >
              <span className="font-medium">争议待核对</span>
              {scenes
                .filter(({ stepIndex }) => disputesByStep.has(stepIndex))
                .map(({ stepIndex }) => {
                  const items = disputesByStep.get(stepIndex)!;
                  return (
                    <Button
                      key={stepIndex}
                      size="xs"
                      variant="ghost"
                      onClick={() => jumpToScene(stepIndex)}
                    >
                      第 {stepIndex} 步（{items.length} 项）
                    </Button>
                  );
                })}
            </nav>
          )}
          {playback.projection?.source === 'structural' ? (
            <Badge variant="outline">
              {FLOW_SECTION_LABELS.structural}（仅预览）
            </Badge>
          ) : (
            (engineering || rehearsal) &&
            progress && (
              <div className="flex flex-wrap items-center gap-2">
                {engineering &&
                  progress.frontierCategory === 'modeling' &&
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
              jumpStep={
                jumpSequence ?? (focusWhatIf ? step?.sequence : undefined)
              }
              onActiveStep={selectStep}
              onComment={openComment}
              diff={diff}
              assumptions={assumptions}
              revisingAssumptionId={revisingAssumptionId}
              revisedAssumptionId={revisedAssumptionId}
              onResolveAssumption={onResolveAssumption}
              canRewrite={!!onReviewRequest}
              busy={busy}
              engineering={engineering}
              renderEngineering={renderEngineering}
              renderDiagnostics={renderDiagnostics}
              onZoomDomain={onZoomDomain}
              onRename={onRename}
              onDispute={onDispute}
              renderDisputes={renderInlineDisputes}
              onGapSlot={onGapSlot}
              systemFields={systemFields}
              onSystemFieldsChange={setSystemFields}
              renderWhatIf={(scene) =>
                step?.sequence === scene.stepIndex && (
                  <StorySandboxPane
                    playback={playback}
                    focusRequested={focusWhatIf}
                    onFocused={onWhatIfFocused}
                    aiConfigured={aiConfigured}
                    onConfigureAi={onConfigureAi}
                    onOpenBranchEntity={onOpenBranchEntity}
                    onDiscussWhatIf={onDiscussWhatIf}
                    onPlayBranch={playback.selectFlow}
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
      {(queued.length > 0 || currentDraft || commentError) && (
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
          {queued.length > 0 && flowId && onReview && (
            <>
              <details>
                <summary className="cursor-pointer">
                  已收集 {queued.length} 条修改意见
                </summary>
                <ul className="mt-1 max-h-28 space-y-1 overflow-y-auto">
                  {queued.map(({ id, comment }) => (
                    <li
                      key={id}
                      className="flex items-start justify-between gap-2"
                    >
                      <span className="wrap-anywhere">
                        第 {comment.stepSequence} 步
                        {comment.fieldName ? ` · ${comment.fieldName}` : ''} ·{' '}
                        {comment.comment}
                      </span>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        onClick={() => comments.remove(id)}
                      >
                        移除
                      </Button>
                    </li>
                  ))}
                </ul>
              </details>
              <Button
                type="button"
                size="xs"
                disabled={sending || busy}
                onClick={() =>
                  void submitReview(() => comments.submit(flowId, onReview))
                }
              >
                一次性提交给 AI 修订
              </Button>
            </>
          )}
        </footer>
      )}
    </section>
  );
};
