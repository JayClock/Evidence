import { rehearsalRangeOf, type FlowGapSlot } from '@evidence/model-core';
import type {
  RehearsalScope,
  WhatIfFocus,
} from '@evidence/desktop-contracts/agentIpc';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ACCEPTANCE_STATUS_LABELS,
  Badge,
  Button,
  FLOW_SECTION_LABELS,
} from '@evidence/desktop-ui-kit';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import { StorySandboxPane } from './StorySandboxPane';
import { StorySceneSheet } from './StorySceneSheet';

/** Presentation state can outlive the drawer without keeping its DOM mounted. */
export function useStoryDrawerViewState() {
  const scrollTop = useRef(0);
  const [prerequisites, setPrerequisites] = useState<{
    flowId?: string;
    open: boolean;
  }>();
  const [systemFields, setSystemFields] = useState<{
    sceneKey: string;
    open: boolean;
  }>();
  return {
    scrollTop,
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
  reviewPending?: boolean;
  onGapSlot?: (slot: FlowGapSlot) => void;
  onRehearsalPrefix?: (scope: RehearsalScope) => void;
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
  reviewPending = false,
  onGapSlot,
  onRehearsalPrefix,
}: StoryDrawerProps) => {
  const localView = useStoryDrawerViewState();
  const {
    scrollTop,
    prerequisites,
    setPrerequisites,
    systemFields,
    setSystemFields,
  } = viewState ?? localView;
  const restoreScroll = useCallback(
    (element: HTMLDivElement | null) => {
      if (element) element.scrollTop = scrollTop.current;
    },
    [scrollTop],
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
  useEffect(() => {
    if (!focusWhatIf || collapsed || !playback.ready) return;
    revealWhatIf();
    onWhatIfFocused?.();
  }, [focusWhatIf, collapsed, playback.ready, onWhatIfFocused]);
  const { step, scene, activeFlowId } = playback;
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
  const canRehearseScene = !!(
    scene &&
    rehearsal &&
    scene.stepIndex >= rehearsal.fromStep &&
    scene.stepIndex <= rehearsal.toStep
  );
  return (
    <section
      aria-label="业务故事"
      aria-busy={playback.loading}
      inert={collapsed}
      lang="zh-CN"
      className="flex h-full min-h-0 min-w-0 flex-col bg-background text-[12px] text-foreground"
    >
      <header
        data-workbench-chrome=""
        className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3"
      >
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="truncate text-xs font-semibold">故事剧情与步骤</h2>
        </div>
        {step && (
          <Badge>
            第 {playback.stepNumber} / {playback.stepCount} 步
          </Badge>
        )}
      </header>
      <div
        ref={restoreScroll}
        onScroll={(event) => {
          scrollTop.current = event.currentTarget.scrollTop;
        }}
        className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-3.5"
      >
        {title && <h3 className="break-words font-semibold">{title}</h3>}
        {acts?.length ? (
          <details
            key={activeFlowId}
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
          progress && (
            <div className="flex flex-wrap items-center gap-2">
              <span role="status">
                {ACCEPTANCE_STATUS_LABELS.compiled.label}{' '}
                {progress.compiledCount}/{progress.totalCount} 步
              </span>
              {progress.frontierCategory === 'modeling' &&
                frontier !== undefined && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => playback.jumpToStep(frontier)}
                  >
                    聚焦{ACCEPTANCE_STATUS_LABELS.frontier.label}（第 {frontier}{' '}
                    步）
                  </Button>
                )}
              {rehearsal && flowId && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={reviewPending || !onRehearsalPrefix}
                  onClick={() => onRehearsalPrefix?.({ flowId, ...rehearsal })}
                >
                  拟定演练数据（推进至第 {rehearsal.toStep} 步）
                </Button>
              )}
            </div>
          )
        )}
        {scene?.acceptanceStatus === 'waiting_upstream' &&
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
            key={activeFlowId}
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
                ({ storyId, title, alias, instanceLabel, receipts, steps }) => (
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
                            onClick={() => onOpenPrerequisite(storyId, stepId)}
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
        {sceneKey && scene ? (
          <StorySceneSheet
            key={sceneKey}
            scene={scene}
            systemFieldsExpanded={
              systemFields?.sceneKey === sceneKey ? systemFields.open : true
            }
            onSystemFieldsExpandedChange={(open) =>
              setSystemFields({ sceneKey, open })
            }
            canRehearse={canRehearseScene}
            onGapSlot={reviewPending ? undefined : onGapSlot}
          />
        ) : null}
        {step && (
          <StorySandboxPane
            headingRef={whatIfHeading}
            playback={playback}
            aiConfigured={aiConfigured}
            onConfigureAi={onConfigureAi}
            reviewPending={reviewPending}
            onOpenBranchEntity={onOpenBranchEntity}
            onDiscussWhatIf={onDiscussWhatIf}
            onPlayBranch={playback.selectFlow}
          />
        )}
        {!step && playback.scenes.length > 0 && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => playback.jumpToStep(playback.firstStepSequence ?? 1)}
          >
            从第 1 步开始
          </Button>
        )}
      </div>
    </section>
  );
};
