import type { WhatIfFocus } from '@evidence-poc/desktop-contracts/agentIpc';
import { useEffect, useRef } from 'react';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
} from '@evidence-poc/desktop-ui-kit';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import { StorySandboxPane } from './StorySandboxPane';
import { StorySceneSheet } from './StorySceneSheet';

interface StoryDrawerProps {
  playback: StoryPlaybackController;
  rejectionId?: string | undefined;
  onOpenRejection?: ((storyId: string) => void) | undefined;
  onCloseRejection?: (() => void) | undefined;
  focusWhatIf?: boolean;
  onWhatIfFocused?: () => void;
  flowTitle?: string;
  collapsed?: boolean;
  pendingPersistence?: boolean;
  externalConflict?: boolean;
  aiConfigured?: boolean;
  onConfigureAi?: () => void;
  onOpenBranchEntity?: (nodeId: string) => void;
  onDiscussWhatIf?: (focus: WhatIfFocus) => void;
  reviewPending?: boolean;
}

export const StoryDrawer = ({
  playback,
  rejectionId,
  onOpenRejection,
  onCloseRejection,
  focusWhatIf = false,
  onWhatIfFocused,
  flowTitle,
  collapsed = false,
  pendingPersistence = false,
  externalConflict = false,
  aiConfigured = true,
  onConfigureAi,
  onOpenBranchEntity,
  onDiscussWhatIf,
  reviewPending = false,
}: StoryDrawerProps) => {
  const whatIfHeading = useRef<HTMLElement>(null);
  const rejectionHeading = useRef<HTMLHeadingElement>(null);
  const rejection = playback.rejectionStories.find(
    ({ id }) => id === rejectionId,
  );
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
  useEffect(() => {
    if (rejectionId && !collapsed) rejectionHeading.current?.focus();
  }, [rejectionId, collapsed]);
  const { step, scene } = playback;
  const title = flowTitle ?? playback.projection?.storyTitle;
  return (
    <section
      aria-label="业务故事"
      aria-busy={!rejection && playback.loading}
      inert={collapsed}
      lang="zh-CN"
      className="flex h-full min-h-0 min-w-0 flex-col bg-surface text-[12px] text-foreground"
    >
      <header
        data-workbench-chrome=""
        className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-3"
      >
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="truncate text-xs font-semibold">故事剧情与步骤</h2>
        </div>
        {rejection && onCloseRejection ? (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={onCloseRejection}
          >
            关闭拒收场景
          </Button>
        ) : (
          step && (
            <Badge>
              第 {step.sequence} / {playback.stepCount} 步
            </Badge>
          )
        )}
      </header>
      <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-3.5">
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
        {rejection ? (
          <>
            <h3
              ref={rejectionHeading}
              tabIndex={-1}
              className="font-semibold wrap-anywhere"
            >
              {rejection.title}
            </h3>
            <Alert role="note" variant="destructive" aria-label="拒收场景">
              <AlertTitle>
                <span aria-hidden="true">⦸ </span>拒收场景
              </AlertTitle>
              {rejection.branchContext ? (
                <AlertDescription>{rejection.branchContext}</AlertDescription>
              ) : null}
            </Alert>
            {rejection.description ? (
              <p className="whitespace-pre-wrap">{rejection.description}</p>
            ) : null}
            <ol aria-label="拒收场景步骤" className="flex flex-col gap-2">
              {rejection.steps.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-1.5 rounded-lg border border-border bg-background p-2.5"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <strong>第 {item.sequence} 步</strong>
                    {item.expectedStatus !== undefined ? (
                      <Badge
                        variant={
                          item.expectedStatus >= 400 ? 'destructive' : 'outline'
                        }
                      >
                        预期 HTTP {item.expectedStatus}
                      </Badge>
                    ) : null}
                    {item.errorCode ? (
                      <code className="wrap-anywhere">{item.errorCode}</code>
                    ) : null}
                  </div>
                  <p className="whitespace-pre-wrap">{item.narration}</p>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <>
            {title && <h3 className="break-words font-semibold">{title}</h3>}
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
            {step && scene ? (
              <StorySceneSheet
                key={`${playback.projection?.flowId}:${step.storyId}:${step.stepId}`}
                scene={scene}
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
                onOpenRejection={onOpenRejection}
              />
            )}
            {!step && playback.scenes.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => playback.jumpToStep(1)}
              >
                从第 1 步开始
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  );
};
