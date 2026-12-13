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
import { StepEngineeringXRay, type StepRouteXRay } from './StepEngineeringXRay';
import type {
  AssumptionResolution,
  StoryReviewRequest,
} from '@evidence/schema';
import type { ReactNode } from 'react';
import { DisputePlaybackPane } from './DisputePlaybackPane';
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
  mode?: 'script' | 'playback';
  onModeChange?: (mode: 'script' | 'playback') => void;
  activeReviewStep?: number;
  onReviewStep?: (sequence: number) => void;
  diff?: StoryProjectionDiff;
  onResolveAssumption?: (resolution: AssumptionResolution) => void;
  disputes?: NonNullable<StoryPlaybackController['projection']>['disputes'];
  onReviewDispute?: (id: string, status: 'accepted' | 'gap_reported') => void;
  onReviewRequest?: (request: StoryReviewRequest) => void | Promise<boolean>;
  onRename?: RenameSemanticTerm;
  renderHardening?: (scenes: readonly StoryScene[]) => ReactNode;
  checkpointControl?: ReactNode;
  reviewJump?: StoryReviewJump;
  onReview?: (focus: StoryReviewFocus) => Promise<boolean>;
  busy?: boolean;
  engineering?: boolean;
  routeForScene?: (scene: StoryScene) => StepRouteXRay | undefined;
  stageActions?: ReactNode;
  onZoomDomain?: (contextRef: string) => void;
  onGapSlot?: (slot: FlowGapSlot) => void;
  onRehearsalPrefix?: (scope: RehearsalScope) => void;
}

export interface StoryReviewJump {
  target: 'assumption' | 'dispute' | 'step';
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
  mode,
  onModeChange,
  activeReviewStep,
  onReviewStep,
  diff,
  onResolveAssumption,
  disputes = playback.projection?.disputes,
  onReviewDispute,
  onReviewRequest,
  onRename,
  renderHardening,
  checkpointControl,
  reviewJump,
  onReview,
  busy = false,
  engineering = false,
  routeForScene,
  stageActions,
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
  const [challenge, setChallenge] = useState<{
    flowId: string;
    stepIndex: number;
    fieldName: string;
    failed: boolean;
  }>();
  const scrollRoot = useRef<HTMLDivElement | null>(null);
  const scrollKey = JSON.stringify([playback.activeFlowId, activeMode]);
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
  const disputesDisclosure = useRef<HTMLDetailsElement>(null);
  const scriptMode = activeMode === 'script' && !focusWhatIf;
  useEffect(() => {
    if (
      !reviewJump ||
      collapsed ||
      !projection ||
      playback.loading ||
      playback.stale ||
      reviewJump.flowId !== activeFlowId ||
      reviewJump.nonce === consumedReviewJump.current
    )
      return;
    if (!scriptMode) {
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
      let target = scene;
      if (reviewJump.target === 'assumption') {
        const assumption = reviewJump.assumptionId
          ? Array.from(
              root?.querySelectorAll<HTMLElement>('[data-assumption-id]') ?? [],
            ).find(
              (card) => card.dataset.assumptionId === reviewJump.assumptionId,
            )
          : (scene ?? root)?.querySelector<HTMLElement>(
              '[data-assumption-card][data-pending="true"]',
            );
        target = assumption ?? scene;
      } else if (reviewJump.target === 'dispute') {
        const disclosure = disputesDisclosure.current;
        target = Array.from(
          root?.querySelectorAll<HTMLElement>('[data-dispute-id]') ?? [],
        ).find((card) => card.dataset.disputeId === reviewJump.disputeId);
        if (target && disclosure?.contains(target)) disclosure.open = true;
      }
      if (target) {
        consumedReviewJump.current = reviewJump.nonce;
        if (
          reviewJump.sequence !== undefined &&
          reviewJump.sequence !== activeReviewStep
        )
          onReviewStep?.(reviewJump.sequence);
        target.focus({ preventScroll: true });
        target.scrollIntoView?.({ block: 'nearest' });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [
    reviewJump,
    activeReviewStep,
    collapsed,
    playback.loading,
    playback.stale,
    activeFlowId,
    mode,
    onModeChange,
    onReviewStep,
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
  const title = flowTitle ?? projection?.storyTitle;
  const progress = projection?.prefixProgress;
  const unresolvedDisputes = (disputes ?? []).filter(
    ({ status, fieldTarget }) => status !== 'accepted' && !fieldTarget,
  );
  const firstDispute = unresolvedDisputes[0];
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
    const records =
      disputes?.filter(
        ({ fieldTarget }) =>
          fieldTarget?.targetStepRef.storyId === item.storyId &&
          fieldTarget.targetStepRef.stepId === item.stepId,
      ) ?? [];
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
          aria-label="本步字段争议"
          className="rounded-lg border border-warning-border bg-warning-subtle/50 pt-2"
        >
          <h4 className="px-2 pb-1 text-xs font-semibold text-warning">
            字段争议质询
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
              if (target)
                (onReviewStep ?? playback.jumpToStep)(target.stepIndex);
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
  const playStep = (sequence: number, whatIf = false) => {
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
      className="flex h-full min-h-0 min-w-0 flex-col bg-surface text-sm text-foreground"
    >
      {(title || stageActions) && (
        <header className="flex min-h-11 shrink-0 items-center gap-2 border-b border-border bg-surface px-3.5 py-1.5">
          <h1
            className="min-w-0 flex-1 truncate text-base font-semibold"
            title={title}
          >
            {title}
          </h1>
          {stageActions}
          {scriptMode && progress && (
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              {progress.compiledCount}/{progress.totalCount} 步已齐备
            </span>
          )}
          {!scriptMode && (
            <>
              {step && (
                <Badge className="shrink-0">
                  第 {playback.stepNumber} / {playback.stepCount} 步
                </Badge>
              )}
              <Button
                size="xs"
                variant="ghost"
                onClick={() => {
                  playback.pause();
                  setMode('script');
                }}
              >
                返回剧本
              </Button>
            </>
          )}
        </header>
      )}
      <div
        ref={restoreScroll}
        onScroll={(event) => {
          scrollPositions.current.set(scrollKey, event.currentTarget.scrollTop);
        }}
        className="mx-auto flex min-h-0 w-full flex-1 flex-col overflow-y-auto overscroll-contain"
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-3.5 pt-3 pb-16">
          {scriptMode && firstDispute && (
            <details
              key={`disputes:${activeFlowId}`}
              ref={disputesDisclosure}
              className="group rounded-lg border border-warning-border bg-warning-subtle text-warning"
            >
              <summary className="flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs focus-visible:outline-2 focus-visible:outline-primary">
                <span className="shrink-0 font-medium">
                  {unresolvedDisputes.length} 项争议待举证核对
                </span>
                <span
                  className="min-w-0 flex-1 truncate"
                  title={firstDispute.title}
                >
                  · {firstDispute.title}
                </span>
                <span aria-hidden="true" className="shrink-0 group-open:hidden">
                  展开 ▾
                </span>
                <span
                  aria-hidden="true"
                  className="hidden shrink-0 group-open:inline"
                >
                  收起 ▴
                </span>
              </summary>
              <DisputePlaybackPane
                disputes={unresolvedDisputes}
                disabled={busy}
                onReview={onReviewDispute}
                onFix={
                  onReviewRequest &&
                  ((disputeId) =>
                    onReviewRequest({ kind: 'dispute', disputeId }))
                }
                onJump={(storyId, stepId) => {
                  const target = projection?.scenes.find(
                    (item) =>
                      item.storyId === storyId && item.stepId === stepId,
                  );
                  if (target) playStep(target.stepIndex);
                  else onOpenPrerequisite?.(storyId, stepId);
                }}
              />
            </details>
          )}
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
          {!acts?.length && playback.projection?.prerequisiteFacts?.length ? (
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
              activeStep={activeReviewStep ?? step?.sequence}
              jumpStep={
                reviewJump?.flowId === activeFlowId &&
                reviewJump?.nonce !== consumedReviewJump.current
                  ? reviewJump?.sequence
                  : undefined
              }
              onActiveStep={onReviewStep ?? playback.jumpToStep}
              onPlayStep={playStep}
              onWhatIf={(sequence) => playStep(sequence, true)}
              onComment={openComment}
              diff={diff}
              onResolveAssumption={onResolveAssumption}
              canRewrite={!!onReviewRequest}
              busy={busy}
              renderHardening={renderHardening}
              engineering={engineering}
              routeForScene={routeForScene}
              onZoomDomain={onZoomDomain}
              onRename={onRename}
              onDispute={onDispute}
              renderDisputes={renderInlineDisputes}
            />
          )}
          {!scriptMode && scene && engineering && (
            <StepEngineeringXRay
              scene={scene}
              route={routeForScene?.(scene)}
              expanded
            />
          )}
          {!scriptMode && sceneKey && scene ? (
            <StorySceneSheet
              key={sceneKey}
              scene={scene}
              systemFieldsExpanded={
                systemFields?.sceneKey === sceneKey ? systemFields.open : true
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
              onRename={onRename}
              editActivity={projection?.source === 'authored'}
              onDispute={
                onDispute && ((fieldName) => onDispute(scene, fieldName))
              }
            />
          ) : null}
          {!scriptMode && scene && renderInlineDisputes(scene)}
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
        </div>
      </div>
      {checkpointControl && (
        <div className="shrink-0 border-t border-border bg-surface px-3 pt-2 pb-16">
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
