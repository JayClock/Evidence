import type { DeliveryStoryStepBinding } from '@evidence-poc/desktop-contracts/delivery';
import type { WhatIfFocus } from '@evidence-poc/desktop-contracts/agentIpc';
import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Badge,
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
  Button,
} from '@evidence-poc/desktop-ui-kit';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import { StorySandboxPane } from './StorySandboxPane';
import { StorySceneSheet, type ClarifyStoryGap } from './StorySceneSheet';

const techDetailsKey = 'evidence.story.techDetailsOpen';

export type StoryView = 'evolution' | 'inspector';

interface StoryDrawerProps {
  routeLabel?: string;
  deliveryStep?: DeliveryStoryStepBinding;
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
  onReturnToCanvas: () => void;
  onClarifyGap?: ClarifyStoryGap;
  onOpenBranchEntity?: (nodeId: string) => void;
  onDiscussWhatIf?: (focus: WhatIfFocus) => void;
  reviewPending?: boolean;
}

export const StoryDrawer = ({
  routeLabel,
  deliveryStep,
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
  onReturnToCanvas,
  onClarifyGap,
  onOpenBranchEntity,
  onDiscussWhatIf,
  reviewPending = false,
}: StoryDrawerProps) => {
  const [techDetailsOpen, setTechDetailsOpen] = useState(() => {
    try {
      return localStorage.getItem(techDetailsKey) === 'true';
    } catch {
      return false;
    }
  });
  const toggleTechDetails = (open: boolean) => {
    setTechDetailsOpen(open);
    try {
      localStorage.setItem(techDetailsKey, String(open));
    } catch {
      /* Keep the preference for this session when storage is unavailable. */
    }
  };
  const evolutionTab = useRef<HTMLButtonElement>(null);
  const whatIfHeading = useRef<HTMLHeadingElement>(null);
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
  const { step, scene, checklist } = playback;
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
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto flex max-w-2xl flex-col gap-3 p-3.5">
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
            <TabsContent value="inspector">{inspectorContent}</TabsContent>
            <TabsContent
              value="evolution"
              forceMount
              hidden={view !== 'evolution'}
              className="flex flex-col gap-3"
            >
              {title && <h3 className="break-words font-semibold">{title}</h3>}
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
                      ? () => {
                          playback.pause();
                          revealWhatIf();
                        }
                      : undefined
                  }
                />
              ) : null}
              {step && (
                <>
                  <StorySandboxPane
                    headingRef={whatIfHeading}
                    playback={playback}
                    aiConfigured={aiConfigured}
                    onConfigureAi={onConfigureAi}
                    reviewPending={reviewPending}
                    onReturnToCanvas={onReturnToCanvas}
                    onOpenBranchEntity={onOpenBranchEntity}
                    onDiscussWhatIf={onDiscussWhatIf}
                    onPlayBranch={playBranch}
                  />
                  <Collapsible
                    open={techDetailsOpen}
                    onOpenChange={toggleTechDetails}
                    className="rounded-lg border border-border bg-surface p-3"
                  >
                    <h3>
                      <CollapsibleTrigger className="group flex w-full items-center gap-1 text-left font-semibold">
                        <ChevronDown
                          aria-hidden="true"
                          className="size-3 group-data-[state=closed]:-rotate-90"
                        />
                        技术验证与规则求值
                      </CollapsibleTrigger>
                    </h3>
                    <CollapsibleContent className="mt-2 flex flex-col gap-2 wrap-anywhere">
                      <p>
                        前置步骤（basedOn） · {step.basedOn.join('、') || '无'}
                      </p>
                      <p>
                        预期 HTTP 状态 ·{' '}
                        {deliveryStep?.expectedStatus ??
                          step.expectedStatus ??
                          '待投影'}
                      </p>
                      <p>
                        验收接口 ·{' '}
                        {routeLabel ??
                          deliveryStep?.routeId ??
                          deliveryStep?.bindingError ??
                          '待绑定'}
                      </p>
                      {playback.sandboxRules.map((rule) => (
                        <div key={rule.id}>
                          <p>{rule.label}</p>
                          <code>{rule.expression}</code> ·{' '}
                          {String(
                            playback.activeEvaluation?.ruleOutcomes.find(
                              (outcome) => outcome.ruleId === rule.id,
                            )?.result ?? '尚未求值',
                          )}
                        </div>
                      ))}
                    </CollapsibleContent>
                  </Collapsible>
                </>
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
          </div>
        </div>
      </Tabs>
    </section>
  );
};
