import { Fragment, useEffect, useRef, type RefObject } from 'react';
import {
  storyProjectionStepKey,
  type BusinessStoryProjection,
  type StoryProjectionDiff,
  type StoryScene,
} from '@evidence/model-core';
import { Button } from '@evidence/desktop-ui-kit';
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
  suggestions,
  onSuggestion,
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
  suggestions: readonly string[];
  onSuggestion?: (suggestion: string) => void;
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
  return (
    <div ref={script} className="space-y-3">
      {scenes.map((scene, index) => {
        const key = storyProjectionStepKey(scene);
        const act = actByStep.get(scene.stepIndex);
        const previousAct = actByStep.get(scenes[index - 1]?.stepIndex);
        return (
          <Fragment key={key}>
            {act && act !== previousAct && (
              <h3 className="pt-2 text-sm font-semibold">
                {act.storyTitle}
                {act.instanceLabel ? ` · ${act.instanceLabel}` : ''}
              </h3>
            )}
            <section
              data-story-step={scene.stepIndex}
              aria-current={activeStep === scene.stepIndex ? 'step' : undefined}
              className="scroll-mt-3"
            >
              <StorySceneSheet
                scene={scene}
                compact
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
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => onWhatIf(scene.stepIndex)}
                    >
                      如果这里出异常？
                    </Button>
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
      {!!suggestions.length && onSuggestion && (
        <section aria-label="下一步情景" className="space-y-2 pt-2">
          <h3 className="font-semibold">下一步情景</h3>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <Button
                key={suggestion}
                size="xs"
                variant="outline"
                className="h-auto whitespace-normal rounded-full"
                onClick={() => onSuggestion(suggestion)}
              >
                {suggestion}
              </Button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
