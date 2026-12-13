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
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ACCEPTANCE_STATUS_LABELS,
  Badge,
  Button,
  Textarea,
  FLOW_SECTION_LABELS,
} from '@evidence/desktop-ui-kit';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import { StorySandboxPane } from './StorySandboxPane';
import { StorySceneSheet } from './StorySceneSheet';
import { StoryScriptView } from './StoryScriptView';
import type {
  AssumptionResolution,
  StoryReviewRequest,
} from '@evidence/schema';
import type { ReactNode } from 'react';
import { DisputePlaybackPane } from './DisputePlaybackPane';
import { VariationTriggerBar } from './VariationTriggerBar';
import { useStoryReviewComments } from '../../state/useStoryReviewComments';

type ReviewTab = 'script' | 'disputes' | 'variations';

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
  pendingPersistence?: boolean;
  externalConflict?: boolean;
  aiConfigured?: boolean;
  onConfigureAi?: () => void;
  onOpenPrerequisite?: (storyId: string, stepId: string) => void;
  onOpenBranchEntity?: (nodeId: string) => void;
  onDiscussWhatIf?: (focus: WhatIfFocus) => void;
  mode?: 'script' | 'playback';
  onModeChange?: (mode: 'script' | 'playback') => void;
  onReviewStep?: (sequence: number) => void;
  diff?: StoryProjectionDiff;
  onResolveAssumption?: (resolution: AssumptionResolution) => void;
  onReviewDispute?: (id: string, status: 'accepted' | 'gap_reported') => void;
  onReviewRequest?: (request: StoryReviewRequest) => void;
  onOpenVariation?: (id: string) => void;
  renderHardening?: (scenes: readonly StoryScene[]) => ReactNode;
  checkpointControl?: ReactNode;
  headerAction?: ReactNode;
  reviewJump?: StoryReviewJump;
  onReview?: (focus: StoryReviewFocus) => Promise<boolean>;
  busy?: boolean;
  engineering?: boolean;
  onGapSlot?: (slot: FlowGapSlot) => void;
  onRehearsalPrefix?: (scope: RehearsalScope) => void;
}

export interface StoryReviewJump {
  target: 'assumption' | 'variation' | 'step';
  nonce: number;
  flowId: string;
  sequence?: number;
  assumptionId?: string;
}

export const StoryDrawer = ({
  viewState,
  playback,
  focusWhatIf = false,
  onWhatIfFocused,
  flowTitle,
  collapsed = false,
  pendingPersistence = false,
  externalConflict = false,
  aiConfigured = true,
  onConfigureAi,
  onOpenBranchEntity,
  onOpenPrerequisite,
  onDiscussWhatIf,
  mode,
  onModeChange,
  onReviewStep,
  diff,
  onResolveAssumption,
  onReviewDispute,
  onReviewRequest,
  onOpenVariation,
  renderHardening,
  checkpointControl,
  headerAction,
  reviewJump,
  onReview,
  busy = false,
  engineering = false,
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
  const [reviewTab, setReviewTab] = useState<ReviewTab>('script');
  const [localMode, setLocalMode] = useState<'script' | 'playback'>('script');
  const activeMode = mode ?? localMode;
  const setMode = (next: 'script' | 'playback') => {
    if (mode === undefined) setLocalMode(next);
    onModeChange?.(next);
  };
  const [expertWhatIf, setExpertWhatIf] = useState(false);
  const [whatIfStep, setWhatIfStep] = useState<number>();
  const [draft, setDraft] = useState<{
    flowId: string;
    scene: StoryScene;
    fieldName?: string;
    immediate?: boolean;
    text: string;
  }>();
  const [sending, setSending] = useState(false);
  const [commentError, setCommentError] = useState(false);
  const scrollRoot = useRef<HTMLDivElement | null>(null);
  const scrollKey = JSON.stringify([
    playback.activeFlowId,
    activeMode,
    reviewTab,
  ]);
  const restoreScroll = useCallback(
    (element: HTMLDivElement | null) => {
      scrollRoot.current = element;
      if (element)
        element.scrollTop = scrollPositions.current.get(scrollKey) ?? 0;
    },
    [scrollKey, scrollPositions],
  );
  const whatIfHeading = useRef<HTMLElement>(null);
  const revealWhatIf = () => {
    const heading = whatIfHeading.current;
    if (!heading) return;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView?.({
      block: 'start',
      behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  };
  const { step, scene, activeFlowId, projection } = playback;
  const consumedReviewJump = useRef<number>(undefined);
  const jumpSequence = useRef<number>(undefined);
  const followScriptStep = useCallback(
    (sequence: number) => {
      if (jumpSequence.current === undefined) onReviewStep?.(sequence);
    },
    [onReviewStep],
  );
  useEffect(() => {
    jumpSequence.current = undefined;
  }, [activeFlowId]);
  const tab = focusWhatIf || engineering ? 'script' : reviewTab;
  const scriptMode = activeMode === 'script' && !focusWhatIf;
  useEffect(() => {
    if (
      !reviewJump ||
      collapsed ||
      !playback.ready ||
      reviewJump.flowId !== activeFlowId ||
      reviewJump.nonce === consumedReviewJump.current
    )
      return;
    if (reviewJump.target === 'variation') {
      consumedReviewJump.current = reviewJump.nonce;
      setReviewTab('variations');
      return;
    }
    if (reviewTab !== 'script' || !scriptMode) {
      setReviewTab('script');
      onModeChange?.('script');
      if (mode === undefined) setLocalMode('script');
      return;
    }
    const frame = requestAnimationFrame(() => {
      const root = scrollRoot.current;
      const scene =
        reviewJump.sequence === undefined
          ? undefined
          : root?.querySelector<HTMLElement>(
              `[data-story-step="${reviewJump.sequence}"]`,
            );
      const assumption = reviewJump.assumptionId
        ? Array.from(
            root?.querySelectorAll<HTMLElement>('[data-assumption-id]') ?? [],
          ).find(
            (card) => card.dataset.assumptionId === reviewJump.assumptionId,
          )
        : (scene ?? root)?.querySelector<HTMLElement>(
            '[data-assumption-card][data-pending="true"]',
          );
      const target =
        reviewJump.target === 'assumption' ? (assumption ?? scene) : scene;
      if (target) {
        consumedReviewJump.current = reviewJump.nonce;
        jumpSequence.current = reviewJump.sequence;
        if (reviewJump.sequence !== undefined)
          onReviewStep?.(reviewJump.sequence);
        target.focus({ preventScroll: true });
        target.scrollIntoView?.({ block: 'nearest' });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [
    reviewJump,
    collapsed,
    playback.ready,
    activeFlowId,
    mode,
    onModeChange,
    onReviewStep,
    reviewTab,
    scriptMode,
    projection,
  ]);
  useEffect(() => {
    if (collapsed || !playback.ready || scriptMode) return;
    if (
      !focusWhatIf &&
      (whatIfStep === undefined || step?.sequence !== whatIfStep)
    )
      return;
    revealWhatIf();
    if (focusWhatIf) {
      setReviewTab('script');
      onModeChange?.('playback');
      if (mode === undefined) setLocalMode('playback');
      setExpertWhatIf(true);
      onWhatIfFocused?.();
    }
    setWhatIfStep(undefined);
  }, [
    focusWhatIf,
    collapsed,
    playback.ready,
    onWhatIfFocused,
    scriptMode,
    mode,
    onModeChange,
    step?.sequence,
    whatIfStep,
  ]);
  const sceneKey = step && JSON.stringify([activeFlowId, step.ref]);
  const title = flowTitle ?? playback.projection?.storyTitle;
  const progress = playback.projection?.prefixProgress;
  const frontier = progress?.frontierStepSequence;
  const rehearsal = rehearsalRangeOf(progress);
  const flowId = playback.projection?.flowId;
  const acts = playback.projection?.journey
    ? playback.projection.acts
    : undefined;
  const activeAct = playback.activeAct;
  const activeActIndex =
    acts?.findIndex(({ actKey }) => actKey === activeAct?.actKey) ?? -1;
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
  const playStep = (sequence: number, whatIf = false) => {
    setReviewTab('script');
    setMode('playback');
    setExpertWhatIf(whatIf);
    if (whatIf) setWhatIfStep(sequence);
    playback.jumpToStep(sequence);
  };
  return (
    <section
      aria-label="业务故事"
      aria-busy={playback.loading}
      inert={collapsed}
      lang="zh-CN"
      className="flex h-full min-h-0 min-w-0 flex-col bg-background text-sm text-foreground"
    >
      <header
        data-workbench-chrome=""
        className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3"
      >
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="truncate text-xs font-semibold">假设驱动审核台</h2>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {step && !scriptMode && (
            <Badge>
              第 {playback.stepNumber} / {playback.stepCount} 步
            </Badge>
          )}
          {headerAction}
        </div>
      </header>
      {!engineering && (
        <div
          role="group"
          aria-label="审核台视图"
          className="flex shrink-0 gap-1 border-b border-border bg-surface px-3 py-1"
        >
          <Button
            size="xs"
            variant={tab === 'script' ? 'secondary' : 'ghost'}
            aria-pressed={tab === 'script'}
            onClick={() => {
              setReviewTab('script');
              playback.pause();
              setMode('script');
            }}
          >
            全景剧本
            {projection?.assumptions?.some(
              ({ status }) => status === 'ai_assumed',
            )
              ? ` · ${projection.assumptions.filter(({ status }) => status === 'ai_assumed').length} 待拍板`
              : ''}
          </Button>
          <Button
            size="xs"
            variant={tab === 'disputes' ? 'secondary' : 'ghost'}
            aria-pressed={tab === 'disputes'}
            onClick={() => setReviewTab('disputes')}
          >
            争议举证
            {projection?.disputes?.length
              ? ` (${projection.disputes.length})`
              : ''}
          </Button>
          <Button
            size="xs"
            variant={tab === 'variations' ? 'secondary' : 'ghost'}
            aria-pressed={tab === 'variations'}
            onClick={() => setReviewTab('variations')}
          >
            第二例子
          </Button>
        </div>
      )}
      <div
        ref={restoreScroll}
        onWheel={() => {
          jumpSequence.current = undefined;
        }}
        onTouchStart={() => {
          jumpSequence.current = undefined;
        }}
        onKeyDown={(event) => {
          if (
            [
              'PageUp',
              'PageDown',
              'Home',
              'End',
              'ArrowUp',
              'ArrowDown',
            ].includes(event.key)
          )
            jumpSequence.current = undefined;
        }}
        onPointerDown={() => {
          jumpSequence.current = undefined;
        }}
        onScroll={(event) => {
          scrollPositions.current.set(scrollKey, event.currentTarget.scrollTop);
        }}
        className="mx-auto flex min-h-0 w-full flex-1 flex-col overflow-y-auto overscroll-contain"
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 lg:p-6">
          {title && <h3 className="break-words font-semibold">{title}</h3>}
          {tab === 'disputes' && (
            <DisputePlaybackPane
              disputes={projection?.disputes ?? []}
              disabled={busy}
              onReview={onReviewDispute}
              onFix={
                onReviewRequest &&
                ((disputeId) => onReviewRequest({ kind: 'dispute', disputeId }))
              }
              onJump={(storyId, stepId) => {
                const target = projection?.scenes.find(
                  (item) => item.storyId === storyId && item.stepId === stepId,
                );
                if (target) playStep(target.stepIndex);
                else onOpenPrerequisite?.(storyId, stepId);
              }}
            />
          )}
          {tab === 'variations' && (
            <VariationTriggerBar
              disabled={busy}
              variations={projection?.variations}
              onOpen={(id) => {
                setReviewTab('script');
                onOpenVariation?.(id);
              }}
              onChoose={
                onReviewRequest && projection?.source === 'authored'
                  ? (variationKind) => {
                      const storyId =
                        activeAct?.storyId ??
                        scene?.storyId ??
                        projection.scenes[0]?.storyId;
                      if (storyId)
                        onReviewRequest({
                          kind: 'variation',
                          storyId,
                          variationKind,
                        });
                    }
                  : undefined
              }
            />
          )}
          {tab === 'script' && (
            <>
              {!scriptMode && acts?.length ? (
                <details
                  key={`acts:${activeFlowId}`}
                  className="rounded-lg border border-border bg-surface px-2.5 py-1.5"
                >
                  <summary className="cursor-pointer rounded font-semibold focus-visible:outline-2 focus-visible:outline-primary">
                    {activeAct && activeActIndex >= 0
                      ? `第 ${activeActIndex + 1}/${acts.length} 幕 · ${activeAct.storyTitle}${activeAct.alias ? ` [${activeAct.alias}]` : ''}`
                      : `查看分幕（${acts.length} 幕）`}
                  </summary>
                  <ol className="mt-1 space-y-1">
                    {acts.map((act, index) => {
                      const firstStep = act.stepIndexes[0];
                      return (
                        <li key={act.actKey}>
                          <Button
                            variant="ghost"
                            size="xs"
                            className="w-full justify-start text-start aria-[current=step]:bg-accent"
                            aria-current={
                              index === activeActIndex ? 'step' : undefined
                            }
                            title={[act.storyTitle, act.instanceLabel]
                              .filter(Boolean)
                              .join(' · ')}
                            disabled={firstStep === undefined}
                            onClick={() =>
                              firstStep !== undefined &&
                              playback.jumpToStep(firstStep)
                            }
                          >
                            <span className="shrink-0 tabular-nums text-muted-foreground">
                              {index + 1}
                            </span>
                            <span className="min-w-0 flex-1 truncate">
                              {act.storyTitle}
                            </span>
                            {act.alias && (
                              <Badge
                                variant="outline"
                                title={act.alias}
                                className="max-w-[35%] overflow-hidden"
                              >
                                <span className="truncate">{act.alias}</span>
                              </Badge>
                            )}
                            {renderHardening?.(
                              projection?.scenes.filter(({ stepIndex }) =>
                                act.stepIndexes.includes(stepIndex),
                              ) ?? [],
                            )}
                            <span className="shrink-0 tabular-nums text-muted-foreground">
                              {act.stepIndexes.length} 步
                            </span>
                          </Button>
                        </li>
                      );
                    })}
                  </ol>
                </details>
              ) : null}
              {pendingPersistence ? (
                <p className="text-muted-foreground">
                  当前故事基于尚未保存的画布修改。
                </p>
              ) : null}
              {externalConflict ? (
                <p role="alert" className="text-warning">
                  文件已在外部更新，当前故事仍基于画布版本，可从状态栏重新加载。
                </p>
              ) : null}
              {playback.projection?.source === 'structural' ? (
                <Badge variant="outline">
                  {FLOW_SECTION_LABELS.structural} · 只读投影
                </Badge>
              ) : (
                (engineering || rehearsal) &&
                progress && (
                  <div className="flex flex-wrap items-center gap-2">
                    {engineering && (
                      <span role="status">
                        {ACCEPTANCE_STATUS_LABELS.compiled.label}{' '}
                        {progress.compiledCount}/{progress.totalCount} 步
                      </span>
                    )}
                    {engineering &&
                      progress.frontierCategory === 'modeling' &&
                      frontier !== undefined && (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => playback.jumpToStep(frontier)}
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
                        拟定演练数据（至第 {rehearsal.toStep} 步）
                      </Button>
                    )}
                  </div>
                )
              )}
              {engineering &&
                !scriptMode &&
                scene?.acceptanceStatus === 'waiting_upstream' &&
                !scene.gapSlots?.length && (
                  <p className="text-muted-foreground">
                    自身已齐备，待前序第 {progress?.frontierStepSequence}{' '}
                    步就绪后顺次纳入验收。
                  </p>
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
              {!acts?.length &&
              playback.projection?.prerequisiteFacts?.length ? (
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
                    前置已达成事实
                  </summary>
                  <ul className="mt-1 list-disc space-y-1 ps-4">
                    {playback.projection.prerequisiteFacts.map(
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
              {scriptMode && projection && (
                <StoryScriptView
                  key={`script:${projection.flowId}`}
                  projection={projection}
                  scrollRoot={scrollRoot}
                  activeStep={step?.sequence}
                  onActiveStep={followScriptStep}
                  onPlayStep={playStep}
                  onWhatIf={(sequence) => playStep(sequence, true)}
                  onComment={openComment}
                  diff={diff}
                  onResolveAssumption={onResolveAssumption}
                  canRewrite={!!onReviewRequest}
                  busy={busy}
                  renderHardening={renderHardening}
                  engineering={engineering}
                />
              )}
              {!scriptMode && sceneKey && scene ? (
                <StorySceneSheet
                  key={sceneKey}
                  scene={scene}
                  systemFieldsExpanded={
                    systemFields?.sceneKey === sceneKey
                      ? systemFields.open
                      : true
                  }
                  onSystemFieldsExpandedChange={(open) =>
                    setSystemFields({ sceneKey, open })
                  }
                  engineering={engineering}
                  added={diff?.addedStepKeys.has(storyProjectionStepKey(scene))}
                  diff={diff?.modifiedSteps.get(storyProjectionStepKey(scene))}
                  onComment={openComment}
                  actions={
                    openComment && (
                      <Button
                        size="xs"
                        variant="ghost"
                        className="self-start"
                        onClick={() => openComment(scene)}
                      >
                        添加修改意见
                      </Button>
                    )
                  }
                  onGapSlot={onGapSlot}
                />
              ) : null}
              {!scriptMode && step && playback.whatIfCapability && (
                <div className="space-y-2">
                  {!engineering && (
                    <Button
                      size="xs"
                      variant="outline"
                      aria-expanded={expertWhatIf || focusWhatIf}
                      onClick={() => setExpertWhatIf((open) => !open)}
                    >
                      专家异常推演
                    </Button>
                  )}
                  {(engineering || focusWhatIf || expertWhatIf) && (
                    <StorySandboxPane
                      headingRef={whatIfHeading}
                      playback={playback}
                      aiConfigured={aiConfigured}
                      onConfigureAi={onConfigureAi}
                      onOpenBranchEntity={onOpenBranchEntity}
                      onDiscussWhatIf={onDiscussWhatIf}
                      onPlayBranch={playback.selectFlow}
                    />
                  )}
                </div>
              )}
              {!scriptMode && !step && playback.scenes.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    playback.jumpToStep(playback.firstStepSequence ?? 1)
                  }
                >
                  从第 1 步开始
                </Button>
              )}
            </>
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
                  {currentDraft.immediate ? '交给 AI 修改' : '保存批注'}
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
