import type { WhatIfFocus } from '@evidence-poc/desktop-contracts/agentIpc';
import { useEffect, useRef, type ReactNode } from 'react';
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Badge,
  Button,
} from '@evidence-poc/desktop-ui-kit';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import { StorySandboxPane } from './StorySandboxPane';
import { StorySceneSheet } from './StorySceneSheet';

export type StoryView = 'evolution' | 'inspector';

interface StoryDrawerProps {
  playback: StoryPlaybackController;
  view: StoryView;
  onViewChange: (view: StoryView) => void;
  focusWhatIf?: boolean;
  onWhatIfFocused?: () => void;
  inspectorContent?: ReactNode;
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
  view,
  onViewChange: setView,
  inspectorContent,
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
  const evolutionTab = useRef<HTMLButtonElement>(null);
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
    if (!focusWhatIf || view !== 'evolution' || collapsed || !playback.ready)
      return;
    revealWhatIf();
    onWhatIfFocused?.();
  }, [focusWhatIf, view, collapsed, playback.ready, onWhatIfFocused]);
  const playBranch: StoryPlaybackController['selectFlow'] = (flowId, step) => {
    playback.selectFlow(flowId, step);
    setView('evolution');
    evolutionTab.current?.focus();
  };
  const { step, scene } = playback;
  const title = flowTitle ?? playback.projection?.storyTitle;
  return (
    <section
      aria-label="业务故事"
      aria-busy={playback.loading}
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
        {step && (
          <Badge>
            第 {step.sequence} / {playback.stepCount} 步
          </Badge>
        )}
      </header>
      <Tabs
        value={view}
        onValueChange={(value) => setView(value as StoryView)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <TabsList
          aria-label="故事视图"
          className="mx-3.5 mt-3 h-8 w-auto rounded-lg"
        >
          <TabsTrigger ref={evolutionTab} value="evolution" className="flex-1">
            剧情演进
          </TabsTrigger>
          <TabsTrigger value="inspector" className="flex-1">
            节点详情
          </TabsTrigger>
        </TabsList>
        {pendingPersistence ? (
          <p className="mx-3.5 mt-2 text-muted-foreground">
            当前故事基于尚未保存的画布修改。
          </p>
        ) : null}
        {externalConflict ? (
          <p role="alert" className="mx-3.5 mt-2 text-warning">
            文件已在外部更新，当前故事仍基于画布版本，可从状态栏重新加载。
          </p>
        ) : null}
        <TabsContent
          value="inspector"
          className="min-h-0 flex-1 data-[state=active]:flex data-[state=active]:flex-col"
        >
          {inspectorContent}
        </TabsContent>
        <TabsContent
          value="evolution"
          forceMount
          hidden={view !== 'evolution'}
          className="mx-auto min-h-0 w-full max-w-2xl flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-3.5 data-[state=active]:flex"
        >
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
              onPlayBranch={playBranch}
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
        </TabsContent>
      </Tabs>
    </section>
  );
};
