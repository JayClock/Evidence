import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  storyProjectionStepKey,
  type BusinessStoryProjection,
  type StoryProjectionDiff,
  type StoryScene,
} from '@evidence/model-core';
import { Button } from '@evidence/desktop-ui-kit';
import type { Assumption, AssumptionResolution } from '@evidence/schema';
import { AssumptionCard } from './AssumptionCard';
import { StorySceneSheet } from './StorySceneSheet';

export function StoryScriptView({
  projection,
  activeStep,
  jumpStep,
  onActiveStep,
  onPlayStep,
  onWhatIf,
  onComment,
  diff,
  onResolveAssumption,
  canRewrite,
  busy,
  renderHardening,
  engineering,
}: {
  projection: BusinessStoryProjection;
  activeStep?: number;
  jumpStep?: number;
  onActiveStep?: (sequence: number) => void;
  onPlayStep: (sequence: number) => void;
  onWhatIf: (sequence: number) => void;
  onComment?: (
    scene: StoryScene,
    fieldName?: string,
    immediate?: boolean,
  ) => void;
  diff?: StoryProjectionDiff;
  onResolveAssumption?: (resolution: AssumptionResolution) => void;
  canRewrite?: boolean;
  busy?: boolean;
  renderHardening?: (scenes: readonly StoryScene[]) => ReactNode;
  engineering?: boolean;
}) {
  const contentId = useId();
  const activeSummary = useRef<HTMLButtonElement>(null);
  const [collapsed, setCollapsed] = useState<number>();
  const { scenes, acts } = projection;
  const actByStep = new Map(
    acts?.flatMap((act) => act.stepIndexes.map((step) => [step, act] as const)),
  );
  const assumptionsByScene = new Map<StoryScene | undefined, Assumption[]>();
  for (const item of projection.assumptions ?? []) {
    const target = scenes.find((scene) =>
      item.targetRefs.some(
        ({ storyId, stepId }) =>
          storyId === scene.storyId && (!stepId || stepId === scene.stepId),
      ),
    );
    const items = assumptionsByScene.get(target) ?? [];
    items.push(item);
    assumptionsByScene.set(target, items);
  }
  const pendingStep = scenes.find((scene) =>
    assumptionsByScene
      .get(scene)
      ?.some(
        ({ status, impact }) => status === 'ai_assumed' && impact === 'high',
      ),
  )?.stepIndex;
  const currentStep =
    jumpStep ?? activeStep ?? pendingStep ?? scenes[0]?.stepIndex;
  const expandedStep =
    jumpStep === undefined && collapsed === currentStep
      ? undefined
      : currentStep;
  useEffect(() => {
    setCollapsed(undefined);
    if (activeStep !== undefined)
      activeSummary.current?.scrollIntoView?.({ block: 'nearest' });
  }, [activeStep, jumpStep]);
  const cards = (target?: StoryScene) =>
    assumptionsByScene
      .get(target)
      ?.map((item) => (
        <AssumptionCard
          key={`${item.id}:${item.status}:${item.currentChoice}`}
          assumption={item}
          disabled={busy}
          canRewrite={canRewrite}
          changed={diff?.changedAssumptionIds.includes(item.id)}
          onResolve={onResolveAssumption}
        />
      ));
  return (
    <div className="space-y-2">
      {cards()}
      {scenes.map((scene, index) => {
        const key = storyProjectionStepKey(scene);
        const act = actByStep.get(scene.stepIndex);
        const previousAct = actByStep.get(scenes[index - 1]?.stepIndex);
        const open = expandedStep === scene.stepIndex;
        const id = `${contentId}-${scene.stepIndex}`;
        const needsDecision = assumptionsByScene
          .get(scene)
          ?.some(({ status }) => status === 'ai_assumed');
        return (
          <Fragment key={key}>
            {act && act !== previousAct && (
              <h3 className="flex flex-wrap items-center justify-between gap-1 pt-2 text-sm font-semibold">
                {act.storyTitle}
                {act.alias ? ` [${act.alias}]` : ''}
                {act.instanceLabel ? ` · ${act.instanceLabel}` : ''}
                {renderHardening?.(
                  scenes.filter(({ stepIndex }) =>
                    act.stepIndexes.includes(stepIndex),
                  ),
                )}
              </h3>
            )}
            <section
              data-story-step={scene.stepIndex}
              tabIndex={-1}
              aria-current={activeStep === scene.stepIndex ? 'step' : undefined}
              className="scroll-mt-3 rounded-[10px] border border-border bg-surface aria-[current=step]:border-primary/40"
            >
              <button
                ref={activeStep === scene.stepIndex ? activeSummary : undefined}
                type="button"
                aria-expanded={open}
                aria-controls={id}
                title={`${scene.narrative.headline} · ${scene.timing.displayDate}`}
                className="group/step flex w-full items-center gap-2 rounded-[9px] px-2.5 py-2 text-start text-xs hover:bg-background focus-visible:outline-2 focus-visible:outline-primary aria-expanded:font-semibold"
                onClick={() => {
                  setCollapsed(open ? scene.stepIndex : undefined);
                  if (currentStep !== scene.stepIndex)
                    onActiveStep?.(scene.stepIndex);
                }}
              >
                <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-muted font-semibold text-muted-foreground tabular-nums group-aria-expanded/step:bg-primary group-aria-expanded/step:text-primary-foreground">
                  {scene.stepIndex}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {scene.narrative.headline}
                </span>
                {scene.timing.rawIso && (
                  <time
                    className="shrink-0 font-normal text-muted-foreground tabular-nums"
                    dateTime={scene.timing.rawIso}
                  >
                    {scene.timing.displayDate}
                  </time>
                )}
                {needsDecision && (
                  <span className="shrink-0 rounded-full bg-warning-subtle px-2 py-0.5 text-[11px] font-medium text-warning">
                    待拍板
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className={`mr-1 size-1.5 shrink-0 border-r border-b border-muted-foreground ${open ? 'rotate-45' : '-rotate-45'}`}
                />
              </button>
              <div id={id} hidden={!open} className="space-y-2 px-2.5 pb-2.5">
                {open && (
                  <>
                    <StorySceneSheet
                      scene={scene}
                      compact
                      engineering={engineering}
                      diff={diff?.modifiedSteps.get(key)}
                      added={diff?.addedStepKeys.has(key)}
                      onComment={onComment}
                      actions={
                        <div className="flex flex-wrap gap-1">
                          {onComment && (
                            <Button
                              size="xs"
                              variant="ghost"
                              onClick={() => onComment(scene)}
                            >
                              添加修改意见
                            </Button>
                          )}
                          {engineering && (
                            <Button
                              size="xs"
                              variant="ghost"
                              onClick={() => onWhatIf(scene.stepIndex)}
                            >
                              如果这里出异常？
                            </Button>
                          )}
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() => onPlayStep(scene.stepIndex)}
                          >
                            单步详情
                          </Button>
                        </div>
                      }
                    />
                    {cards(scene)}
                  </>
                )}
              </div>
            </section>
          </Fragment>
        );
      })}
      {!!diff?.removedScenes.length && (
        <ul
          aria-label="本轮删除的步骤"
          className="space-y-1 rounded border border-destructive-border bg-destructive-subtle p-2"
        >
          {diff.removedScenes.map((scene) => (
            <li key={storyProjectionStepKey(scene)}>
              <span className="text-destructive">已删除 · </span>
              <del>{scene.narrative.headline}</del>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
