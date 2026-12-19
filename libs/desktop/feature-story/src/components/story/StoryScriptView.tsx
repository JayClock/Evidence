import type { StoryLocation } from '../../model/storyLocation';
import type { RenameSemanticTerm } from './SemanticTermChip';
import {
  Fragment,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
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
import { Button, Card, DisclosureContent } from '@evidence/desktop-ui-kit';
import type { Assumption } from '@evidence/schema';
import { AssumptionCard } from './AssumptionCard';
import { StorySceneSheet } from './StorySceneSheet';
import { PictogramSentenceRow } from './PictogramSentenceRow';
import { StoryLensSlot } from './StoryLensSlot';
import { StepEngineeringXRay } from './StepEngineeringXRay';

export interface StoryEngineeringNavigation {
  visible: boolean;
  selectedField?: string;
  trace?: { field?: string };
  onSelectField: (field: string) => void;
  onBackToReceipt?: (field?: string) => void;
  onComment?: (field: string) => void;
  onDispute?: (field: string) => void;
}

export function StoryScriptView({
  projection,
  activeStep,
  stepFocusVersion,
  jumpStep,
  location,
  onOpenEngineering,
  onOpenBusiness,
  revealVersion,
  onInteraction,
  disputeCounts,
  revealField,
  onActiveStep,
  onComment,
  diff,
  assumptions = projection.assumptions,
  assumptionStepKeys,
  onResolveAssumption,
  onDiscussReview,
  busy,
  engineering,
  renderEngineering,
  renderDiagnostics,
  onZoomDomain,
  onRename,
  onDispute,
  onQuestion,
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
  location?: StoryLocation & { nonce: number };
  onOpenEngineering?: () => void;
  onOpenBusiness?: () => void;
  revealVersion?: number;
  onInteraction?: () => void;
  disputeCounts?: ReadonlyMap<number, readonly unknown[]>;
  revealField?: string;
  onActiveStep?: (sequence: number) => void;
  onComment?: (
    scene: StoryScene,
    fieldName?: string,
    immediate?: boolean,
  ) => void;
  diff?: StoryProjectionDiff;
  assumptions?: readonly Assumption[];
  assumptionStepKeys?: ReadonlyMap<string, string>;
  onResolveAssumption?: (resolution: {
    id: string;
    action: 'confirm' | 'reopen';
  }) => void;
  onDiscussReview?: (item: Assumption, scene?: StoryScene) => void;
  busy?: boolean;
  engineering?: boolean;
  onZoomDomain?: (contextRef: string) => void;
  onRename?: RenameSemanticTerm;
  onDispute?: (scene: StoryScene, fieldName: string) => void;
  onQuestion?: (scene: StoryScene, fieldName: string) => void;
  renderDisputes?: (scene: StoryScene) => ReactNode;
  renderWhatIf?: (scene: StoryScene) => ReactNode;
  onGapSlot?: (slot: FlowGapSlot) => void;
  systemFields?: ReadonlyMap<string, boolean>;
  onSystemFieldsChange: (state: { sceneKey: string; open: boolean }) => void;
  renderEngineering?: (
    scene: StoryScene,
    navigation: StoryEngineeringNavigation,
  ) => ReactNode;
  renderDiagnostics?: (scene: StoryScene) => ReactNode;
}) {
  const contentId = useId();
  const activeSummary = useRef<HTMLButtonElement>(null);
  const [trace, setTrace] = useState<{ key: string; field?: string }>();
  const [selected, setSelected] = useState<{
    key: string;
    field?: string;
    nonce?: number;
  }>();
  const [collapsed, setCollapsed] = useState<number>();
  const { scenes, acts } = projection;
  const actByStep = new Map(
    acts?.flatMap((act) => act.stepIndexes.map((step) => [step, act] as const)),
  );
  const assumptionsByScene = new Map<StoryScene | undefined, Assumption[]>();
  for (const item of assumptions ?? []) {
    const stepKey = assumptionStepKeys?.get(item.id);
    const target = scenes.find((scene) =>
      stepKey
        ? storyProjectionStepKey(scene) === stepKey
        : item.targetRefs.some(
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
      ?.some(({ status }) => status === 'ai_assumed'),
  )?.stepIndex;
  const currentStep =
    jumpStep ?? activeStep ?? pendingStep ?? scenes[0]?.stepIndex;
  const expandedStep =
    jumpStep === undefined && collapsed === currentStep
      ? undefined
      : currentStep;
  const scrollToActiveStep = useEffectEvent(() => {
    if (jumpStep === undefined && !location)
      activeSummary.current?.scrollIntoView?.({
        block: 'nearest',
        behavior: 'instant',
      });
  });
  useLayoutEffect(() => {
    setCollapsed(undefined);
  }, [currentStep, jumpStep, stepFocusVersion, revealVersion]);
  useEffect(() => {
    if (activeStep !== undefined) scrollToActiveStep();
  }, [activeStep, stepFocusVersion, revealVersion]);
  const cards = (target?: StoryScene) =>
    assumptionsByScene.get(target)?.map((item) => (
      <AssumptionCard
        key={item.id}
        assumption={item}
        disabled={busy}
        changed={diff?.changedAssumptionIds.includes(item.id)}
        onResolve={
          onResolveAssumption &&
          ((action) => onResolveAssumption({ id: item.id, action }))
        }
        onDiscuss={
          onDiscussReview &&
          (() => {
            onInteraction?.();
            onDiscussReview(item, target);
          })
        }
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
        const modelingGaps =
          scene.gapSlots?.filter(({ category }) => category === 'modeling') ??
          [];
        const zoom = scene.zoomableContextRef;
        const open = expandedStep === scene.stepIndex;
        const id = `${contentId}-${scene.stepIndex}`;
        const selectedField =
          selected?.key === key && selected.nonce === location?.nonce
            ? selected.field
            : location?.stepKey === key
              ? location.fieldName
              : undefined;
        const engineeringTrace = open && trace?.key === key ? trace : undefined;
        const selectField = (field: string) => {
          onInteraction?.();
          setSelected({
            key,
            field: selectedField === field ? undefined : field,
            nonce: location?.nonce,
          });
        };
        const engineeringNavigation: StoryEngineeringNavigation = {
          visible: !!engineering,
          selectedField,
          trace: engineeringTrace,
          onSelectField: selectField,
          onBackToReceipt:
            onOpenBusiness &&
            ((field) => {
              onInteraction?.();
              if (field) {
                setSelected({ key, field, nonce: location?.nonce });
                if (
                  scene.documentCard.systemFields.some(
                    ({ name }) => name === field,
                  )
                )
                  onSystemFieldsChange({ sceneKey, open: true });
              }
              onOpenBusiness();
            }),
          onComment: onComment && ((field) => onComment(scene, field)),
          onDispute: onDispute && ((field) => onDispute(scene, field)),
        };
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
              </h3>
            )}
            <Card
              asChild
              elevation="story"
              className="scroll-mt-3 aria-[current=step]:border-primary/40"
            >
              <section
                data-story-step={scene.stepIndex}
                data-story-step-key={key}
                tabIndex={-1}
                aria-current={
                  currentStep === scene.stepIndex ? 'step' : undefined
                }
              >
                <PictogramSentenceRow
                  scene={scene}
                  open={open}
                  contentId={id}
                  needsDecision={needsDecision}
                  changed={
                    diff?.addedStepKeys.has(key) || diff?.modifiedSteps.has(key)
                  }
                  disputeCount={disputeCounts?.get(scene.stepIndex)?.length}
                  onRename={onRename}
                  editActivity={projection.source === 'authored'}
                  buttonRef={
                    activeStep === scene.stepIndex ? activeSummary : undefined
                  }
                  onToggle={() => {
                    onInteraction?.();
                    setCollapsed(open ? scene.stepIndex : undefined);
                    if (!open && activeStep !== scene.stepIndex)
                      onActiveStep?.(scene.stepIndex);
                  }}
                />
                {renderDiagnostics?.(scene)}
                <DisclosureContent id={id} open={open} unmount>
                  <div className="space-y-2 px-2.5 pb-2.5">
                    {cards(scene)}
                    {renderDisputes?.(scene)}
                    {frontier !== undefined &&
                      scene.acceptanceStatus === 'waiting_upstream' &&
                      !scene.gapSlots?.length && (
                        <p className="text-muted-foreground">
                          本步已就绪，等待前序第 {frontier}{' '}
                          步补齐后即可一并交付。
                        </p>
                      )}
                    {modelingGaps.length > 0 && (
                      <div
                        role="group"
                        aria-label="模型规范缺口"
                        className="grid gap-2"
                      >
                        {modelingGaps.map((slot) => (
                          <Button
                            key={slot.slotId}
                            type="button"
                            size="xs"
                            variant="outline"
                            className="h-auto justify-start whitespace-normal text-start"
                            disabled={!onGapSlot}
                            onClick={() => onGapSlot?.(slot)}
                          >
                            {slot.label} · 澄清
                          </Button>
                        ))}
                      </div>
                    )}
                    <StoryLensSlot
                      engineering={!!engineering}
                      selectedField={selectedField}
                      trace={engineeringTrace}
                      onTraceComplete={() => setTrace(undefined)}
                      business={
                        <StorySceneSheet
                          scene={scene}
                          compact
                          sharedModelingGaps
                          engineering
                          diff={diff?.modifiedSteps.get(key)}
                          added={diff?.addedStepKeys.has(key)}
                          selectedField={selectedField}
                          onSelectField={selectField}
                          onTrace={
                            onOpenEngineering &&
                            (() => {
                              onInteraction?.();
                              setTrace({ key, field: selectedField });
                              onOpenEngineering();
                            })
                          }
                          onComment={onComment}
                          onGapSlot={onGapSlot}
                          systemFieldsExpanded={
                            (selectedField === revealField &&
                              scene.documentCard.systemFields.some(
                                ({ name }) => name === revealField,
                              )) ||
                            (systemFields?.get(sceneKey) ??
                              !!diff?.modifiedSteps.get(key))
                          }
                          onSystemFieldsExpandedChange={(open) =>
                            onSystemFieldsChange({ sceneKey, open })
                          }
                          onQuestion={
                            onQuestion &&
                            ((fieldName) => onQuestion(scene, fieldName))
                          }
                          onDispute={
                            onDispute &&
                            ((fieldName) => onDispute(scene, fieldName))
                          }
                        />
                      }
                      contract={
                        open &&
                        (renderEngineering?.(scene, engineeringNavigation) ?? (
                          <StepEngineeringXRay
                            scene={scene}
                            inLens
                            {...engineeringNavigation}
                          />
                        ))
                      }
                    />
                    {onComment && (
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() => onComment(scene)}
                      >
                        添加修改意见
                      </Button>
                    )}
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
                    {renderWhatIf?.(scene)}
                  </div>
                </DisclosureContent>
              </section>
            </Card>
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
