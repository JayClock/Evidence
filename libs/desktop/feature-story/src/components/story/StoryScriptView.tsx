import type { RenameSemanticTerm } from './SemanticTermChip';
import {
  Fragment,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  storyProjectionStepKey,
  type BusinessStoryProjection,
  type FlowGapSlot,
  type StoryProjectionDiff,
  type StoryScene,
} from '@evidence/model-core';
import { Button } from '@evidence/desktop-ui-kit';
import type { Assumption, AssumptionResolution } from '@evidence/schema';
import { AssumptionCard } from './AssumptionCard';
import { StorySceneSheet } from './StorySceneSheet';
import { PictogramSentenceRow } from './PictogramSentenceRow';
import { StepEngineeringXRay } from './StepEngineeringXRay';

export function StoryScriptView({
  projection,
  activeStep,
  stepFocusVersion,
  jumpStep,
  onActiveStep,
  onComment,
  diff,
  onResolveAssumption,
  canRewrite,
  busy,
  renderHardening,
  engineering,
  renderEngineering,
  renderDiagnostics,
  onZoomDomain,
  onRename,
  onDispute,
  renderDisputes,
  renderWhatIf,
  onGapSlot,
  systemFields,
  onSystemFieldsChange,
}: {
  projection: BusinessStoryProjection;
  activeStep?: number;
  stepFocusVersion?: number;
  jumpStep?: number;
  onActiveStep?: (sequence: number) => void;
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
  renderWhatIf?: (scene: StoryScene) => ReactNode;
  onGapSlot?: (slot: FlowGapSlot) => void;
  systemFields?: { sceneKey: string; open: boolean };
  onSystemFieldsChange: (state: { sceneKey: string; open: boolean }) => void;
  renderEngineering?: (scene: StoryScene, expanded: boolean) => ReactNode;
  renderDiagnostics?: (scene: StoryScene) => ReactNode;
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
  const scrollToActiveStep = useEffectEvent(() => {
    if (jumpStep === undefined)
      activeSummary.current?.scrollIntoView?.({
        block: 'nearest',
        behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)')
          .matches
          ? 'instant'
          : 'smooth',
      });
  });
  useEffect(() => {
    setCollapsed(undefined);
  }, [currentStep, jumpStep, stepFocusVersion]);
  useEffect(() => {
    if (activeStep !== undefined) scrollToActiveStep();
  }, [activeStep, stepFocusVersion]);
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
        const sceneKey = JSON.stringify([projection.flowId, key]);
        const frontier = projection.prefixProgress.frontierStepSequence;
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
              aria-current={
                currentStep === scene.stepIndex ? 'step' : undefined
              }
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
                  if (!open && activeStep !== scene.stepIndex)
                    onActiveStep?.(scene.stepIndex);
                }}
              />
              {renderDiagnostics?.(scene)}
              {engineering &&
                (renderEngineering?.(scene, open) ?? (
                  <StepEngineeringXRay scene={scene} expanded={open} />
                ))}
              <div id={id} hidden={!open} className="space-y-2 px-2.5 pb-2.5">
                {open && (
                  <>
                    {engineering &&
                      frontier !== undefined &&
                      scene.acceptanceStatus === 'waiting_upstream' &&
                      !scene.gapSlots?.length && (
                        <p className="text-muted-foreground">
                          本步已就绪，等待前序第 {frontier}{' '}
                          步补齐后即可一并交付。
                        </p>
                      )}
                    <StorySceneSheet
                      scene={scene}
                      compact
                      engineering={engineering}
                      diff={diff?.modifiedSteps.get(key)}
                      added={diff?.addedStepKeys.has(key)}
                      onComment={onComment}
                      onGapSlot={onGapSlot}
                      systemFieldsExpanded={
                        systemFields?.sceneKey === sceneKey
                          ? systemFields.open
                          : engineering || !!diff?.modifiedSteps.get(key)
                      }
                      onSystemFieldsExpandedChange={(open) =>
                        onSystemFieldsChange({ sceneKey, open })
                      }
                      onDispute={
                        onDispute &&
                        ((fieldName) => onDispute(scene, fieldName))
                      }
                      actions={
                        onComment && (
                          <Button
                            size="xs"
                            variant="ghost"
                            className="self-start"
                            onClick={() => onComment(scene)}
                          >
                            添加修改意见
                          </Button>
                        )
                      }
                    />
                    {zoom && onZoomDomain && (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => onZoomDomain(zoom.contextRef)}
                      >
                        查看「{zoom.label}」内部流程 ({zoom.stepCount} 步) →
                      </Button>
                    )}
                    {cards(scene)}
                    {renderDisputes?.(scene)}
                    {renderWhatIf?.(scene)}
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
