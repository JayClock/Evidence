import {
  Fragment,
  useEffect,
  useRef,
  type ReactNode,
  type RefObject,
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
  scrollRoot,
  activeStep,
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
  scrollRoot: RefObject<HTMLDivElement | null>;
  activeStep?: number;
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
  const script = useRef<HTMLDivElement>(null);
  const lastStep = useRef<number | undefined>(undefined);
  const { scenes, acts } = projection;
  useEffect(() => {
    const root = scrollRoot.current;
    if (
      !root ||
      !script.current ||
      !onActiveStep ||
      typeof IntersectionObserver === 'undefined'
    )
      return;
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        }
        const top = root.getBoundingClientRect().top;
        const first = [...visible].sort(
          (left, right) =>
            Math.abs(left.getBoundingClientRect().top - top) -
            Math.abs(right.getBoundingClientRect().top - top),
        )[0];
        if (!first) return;
        const step = Number(first.getAttribute('data-story-step'));
        if (step === lastStep.current) return;
        lastStep.current = step;
        onActiveStep(step);
      },
      { root, rootMargin: '0px 0px -65% 0px' },
    );
    for (const section of script.current.querySelectorAll('[data-story-step]'))
      observer.observe(section);
    return () => observer.disconnect();
  }, [scenes, scrollRoot, onActiveStep]);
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
    <div ref={script} className="space-y-3">
      {cards()}
      {scenes.map((scene, index) => {
        const key = storyProjectionStepKey(scene);
        const act = actByStep.get(scene.stepIndex);
        const previousAct = actByStep.get(scenes[index - 1]?.stepIndex);
        return (
          <Fragment key={key}>
            {act && act !== previousAct && (
              <h3 className="flex flex-wrap items-center justify-between gap-1 pt-2 text-sm font-semibold">
                {act.storyTitle}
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
              className="scroll-mt-3 space-y-2"
            >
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
