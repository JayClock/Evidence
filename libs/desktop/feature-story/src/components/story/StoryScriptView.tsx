import type { RenameSemanticTerm } from './SemanticTermChip';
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
import { PictogramSentenceRow } from './PictogramSentenceRow';
import { StepEngineeringXRay, type StepRouteXRay } from './StepEngineeringXRay';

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
  routeForScene,
  onZoomDomain,
  onRename,
  onDispute,
  renderDisputes,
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
  onZoomDomain?: (contextRef: string) => void;
  onRename?: RenameSemanticTerm;
  onDispute?: (scene: StoryScene, fieldName: string) => void;
  renderDisputes?: (scene: StoryScene) => ReactNode;
  routeForScene?: (scene: StoryScene) => StepRouteXRay | undefined;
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
        const zoom = scene.zoomableContextRef;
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
              <PictogramSentenceRow
                scene={scene}
                open={open}
                contentId={id}
                needsDecision={needsDecision}
                onRename={onRename}
                editActivity={projection.source === 'authored'}
                buttonRef={
                  activeStep === scene.stepIndex ? activeSummary : undefined
                }
                onToggle={() => {
                  setCollapsed(open ? scene.stepIndex : undefined);
                  if (currentStep !== scene.stepIndex)
                    onActiveStep?.(scene.stepIndex);
                }}
              />
              {engineering && (
                <StepEngineeringXRay
                  scene={scene}
                  route={routeForScene?.(scene)}
                  expanded={open}
                />
              )}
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
                      onDispute={
                        onDispute &&
                        ((fieldName) => onDispute(scene, fieldName))
                      }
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
                    {zoom && onZoomDomain && (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => onZoomDomain(zoom.contextRef)}
                      >
                        下钻「{zoom.label}」细粒度故事 ({zoom.stepCount} 步) →
                      </Button>
                    )}
                    {cards(scene)}
                    {renderDisputes?.(scene)}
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
