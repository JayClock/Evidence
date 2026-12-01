import { useRef, type ReactNode } from 'react';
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
import { StorySceneSheet, type ClarifyStoryGap } from './StorySceneSheet';

export type StoryView = 'script' | 'sandbox' | 'inspector';

interface StoryDrawerProps {
  playback: StoryPlaybackController;
  view: StoryView;
  onViewChange: (view: StoryView) => void;
  inspectorContent?: ReactNode;
  flowTitle?: string;
  collapsed?: boolean;
  pendingPersistence?: boolean;
  externalConflict?: boolean;
  aiConfigured?: boolean;
  onReturnToCanvas: () => void;
  onClarifyGap?: ClarifyStoryGap;
  onOpenBranchEntity?: (nodeId: string) => void;
  reviewPending?: boolean;
}

export const StoryDrawer = ({
  playback,
  view,
  onViewChange: setView,
  inspectorContent,
  flowTitle,
  collapsed = false,
  pendingPersistence = false,
  externalConflict = false,
  aiConfigured = true,
  onReturnToCanvas,
  onClarifyGap,
  onOpenBranchEntity,
  reviewPending = false,
}: StoryDrawerProps) => {
  const sandboxTab = useRef<HTMLButtonElement>(null);
  const scriptTab = useRef<HTMLButtonElement>(null);
  const exploreStep = () => {
    playback.pause();
    setView('sandbox');
    sandboxTab.current?.focus();
  };
  const playBranch: StoryPlaybackController['selectFlow'] = (flowId, step) => {
    playback.selectFlow(flowId, step);
    setView('script');
    scriptTab.current?.focus();
  };
  const { step, scene, checklist } = playback;
  const hasScenes = playback.scenes.length > 0;
  return (
    <section
      aria-label="业务故事"
      aria-busy={playback.loading}
      inert={collapsed}
      lang="zh-CN"
      className="flex h-full min-h-0 min-w-0 flex-col bg-surface text-[12px] text-foreground"
    >
      <header className="flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-3 py-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <h2 className="break-words text-sm font-semibold">
            {flowTitle ?? playback.projection?.storyTitle ?? '业务故事'}
          </h2>
          {step ? (
            <Badge>
              第 {step.sequence}/{playback.stepCount} 步
            </Badge>
          ) : null}
        </div>
      </header>
      <Tabs
        value={view}
        onValueChange={(value) => setView(value as StoryView)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <TabsList variant="underline" aria-label="故事视图" className="px-2">
          <TabsTrigger ref={scriptTab} value="script" className="flex-1">
            故事剧本
          </TabsTrigger>
          <TabsTrigger value="sandbox" ref={sandboxTab} className="flex-1">
            推演与分支
          </TabsTrigger>
          <TabsTrigger value="inspector" className="flex-1">
            实体属性
          </TabsTrigger>
        </TabsList>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto flex max-w-2xl flex-col gap-3 p-3">
            {pendingPersistence ? (
              <p className="text-muted-foreground">
                当前故事基于尚未同步到磁盘的画布版本。
              </p>
            ) : null}
            {externalConflict ? (
              <p role="alert" className="text-warning">
                磁盘模型已变化，当前故事仍基于画布版本。可从状态栏重新加载。
              </p>
            ) : null}
            <TabsContent value="inspector">{inspectorContent}</TabsContent>
            {hasScenes ? (
              <>
                <TabsContent value="script">
                  {step && scene && checklist ? (
                    <StorySceneSheet
                      key={`${playback.projection?.flowId}:${step.storyId}:${step.stepId}`}
                      scene={scene}
                      checklist={checklist}
                      ready={playback.ready}
                      onClarifyGap={onClarifyGap}
                      onExploreStep={
                        step.entityKind === 'fulfillment_request' &&
                        !playback.blockedScenes.has(step.sequence)
                          ? exploreStep
                          : undefined
                      }
                    />
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => playback.jumpToStep(1)}
                    >
                      从第 1 步开始
                    </Button>
                  )}
                </TabsContent>
                <TabsContent
                  value="sandbox"
                  forceMount
                  hidden={view !== 'sandbox'}
                >
                  {step ? (
                    <StorySandboxPane
                      playback={playback}
                      aiConfigured={aiConfigured}
                      reviewPending={reviewPending}
                      onReturnToCanvas={onReturnToCanvas}
                      onOpenBranchEntity={onOpenBranchEntity}
                      onPlayBranch={playBranch}
                    />
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => playback.jumpToStep(1)}
                    >
                      从第 1 步开始
                    </Button>
                  )}
                </TabsContent>
              </>
            ) : null}
          </div>
        </div>
      </Tabs>
    </section>
  );
};
