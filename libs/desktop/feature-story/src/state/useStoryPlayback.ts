import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { skipToken, useQuery } from '@tanstack/react-query';
import { createActor } from 'xstate';
import {
  collectBlockedStorySteps,
  createDomainGraph,
  resolveStorySteps,
  type BusinessStoryProjection,
  type FlowScenarioTrace,
  type FlowStepTrace,
  type JourneyStepPreview,
  type StoryActSummary,
  type StoryScene,
} from '@evidence/model-core';
import type {
  WhatIfTrigger,
  WhatIfTriggerEvaluation,
} from '@evidence/fulfillment';
import {
  isFulfillmentRequest,
  type DomainModelDocument,
  type StoryStepAST,
} from '@evidence/schema';
import {
  modeledStoryOutcomes,
  storyForks,
  type ModeledStoryOutcome,
  type StoryFork,
} from './storyForks';
import {
  storyPlaybackMachine,
  type PlaybackTarget,
} from './storyPlaybackMachine';
import { type WhatIfCapability, hasWhatIfBreach } from './whatIfCapability';
import type { WhatIfFocus } from '@evidence/desktop-contracts/agentIpc';
import type { EvidenceStoryApi } from '@evidence/desktop-contracts/story';
import {
  readStory,
  storyQueryPolicy,
  storyQueryScope,
  storyReadError,
  useStoryEditDelay,
} from './storyQueries';
const EMPTY_FLOWS: readonly FlowScenarioTrace[] = [];
const EMPTY_SCENES: readonly StoryScene[] = [];
const localStepsOf = (flow: FlowScenarioTrace | undefined) =>
  (flow?.steps ?? []).filter(
    ({ origin }) => flow?.journey || origin === 'local',
  );

export interface StoryPlaybackOptions {
  api: EvidenceStoryApi;
  handle: string | undefined;
  rootPath: string;
  document: DomainModelDocument;
  revision: number;
  enabled: boolean;
  /** When supplied, the editor owns the cursor. A null step is the flow overview. */
  flowId?: string | null;
  stepSequence?: number | null;
  onPositionChange?: (flowId: string, sequence: number) => void;
}

export interface StoryPlaybackController {
  playbackScope?: string;
  flows: readonly FlowScenarioTrace[];
  activeFlowId: string | undefined;
  currentStepSequence: number;
  step: FlowStepTrace | undefined;
  scene: StoryScene | undefined;
  activeAct: StoryActSummary | undefined;
  scenes: readonly StoryScene[];
  forksByStep: Map<number, StoryFork[]> | undefined;
  forkedFrom: FlowScenarioTrace['forkedFrom'];
  journeyPreview: JourneyStepPreview | null;
  projection: BusinessStoryProjection | undefined;
  loading: boolean;
  error: string | undefined;
  stale: boolean;
  ready: boolean;
  stepError: string | undefined;
  stepDetailReady: boolean;
  stepCount: number;
  stepNumber: number;
  canPrevious: boolean;
  canNext: boolean;
  selectFlow: (flowId: string, atStep?: FlowStepTrace) => void;
  openAtEntityExample: (entityId: string) => boolean;
  first: () => void;
  previous: () => void;
  next: () => void;
  retry: () => void;
  whatIfCapability: WhatIfCapability | undefined;
  whatIfRequests: FlowStepTrace[];
  whatIfRequestTarget: FlowStepTrace | undefined;
  isWhatIfRequest: boolean;
  pendingWhatIfTrigger: string | undefined;
  jumpToStep: (sequence: number) => void;
  selectWhatIfTrigger: (trigger: WhatIfTrigger) => void;
  activeEvaluation: WhatIfTriggerEvaluation | undefined;
  evaluationError: string | undefined;
  activeWhatIfFocus: WhatIfFocus | null;
  beginWhatIfDiscussion: () => WhatIfFocus | null;
  modeledOutcomes: ModeledStoryOutcome[];
  hasSandboxBreach: boolean;
  breachedStep: number | undefined;
  blockedScenes: Map<number, StoryScene>;
  resetSceneTrial: () => void;
}

/** The stage, narration and sandbox share the same story snapshot. */
export const useStoryPlayback = ({
  api,
  handle,
  rootPath,
  document,
  revision,
  enabled,
  flowId,
  stepSequence,
  onPositionChange,
}: StoryPlaybackOptions): StoryPlaybackController => {
  const activeHandle = enabled ? handle : undefined;
  const workspace = useMemo(
    () => ({ activeHandle, rootPath }),
    [activeHandle, rootPath],
  );
  const [actor] = useState(() =>
    createActor(storyPlaybackMachine, { input: workspace }),
  );
  const subscribe = useCallback(
    (notify: () => void) => {
      const subscription = actor.subscribe(notify);
      return () => subscription.unsubscribe();
    },
    [actor],
  );
  const selection = useSyncExternalStore(
    subscribe,
    () => actor.getSnapshot().context.selection,
  );
  const controlled = stepSequence !== undefined;
  const local =
    !controlled && selection.workspace === workspace ? selection : undefined;
  const position = local?.position;
  const preferredFlowId =
    flowId === undefined ? local?.preferredFlowId : (flowId ?? undefined);
  const playbackScope = useMemo(
    () => JSON.stringify([activeHandle, rootPath, revision]),
    [activeHandle, rootPath, revision],
  );
  const scope = storyQueryScope(activeHandle, rootPath, revision);
  const waitingForEdit = useStoryEditDelay(activeHandle, rootPath, revision, {
    flowId: preferredFlowId,
    step: controlled ? stepSequence : position?.ref,
  });
  const project = useQuery({
    ...storyQueryPolicy,
    queryKey: [...scope, 'project', preferredFlowId],
    enabled: !waitingForEdit,
    queryFn:
      activeHandle === undefined
        ? skipToken
        : ({ signal }) =>
            readStory(signal, () =>
              api.load({
                rootPath,
                revision,
                ...(preferredFlowId === undefined ? {} : { preferredFlowId }),
              }),
            ),
    placeholderData: (previous, previousQuery) =>
      activeHandle !== undefined &&
      previousQuery?.queryKey[1] === activeHandle &&
      previousQuery.queryKey[2] === rootPath &&
      previousQuery.queryKey[5] === preferredFlowId
        ? previous
        : undefined,
  });
  const flows = project.data?.flows ?? EMPTY_FLOWS;
  const selected = project.data?.selected;
  const activeFlowId = controlled
    ? (flowId ?? undefined)
    : (flows.find(({ flowId }) => flowId === preferredFlowId)?.flowId ??
      selected?.flow.flowId);
  const loading =
    activeHandle !== undefined &&
    (project.isPending ||
      project.isFetching ||
      (waitingForEdit && project.isPlaceholderData));
  const error =
    project.error === null ? undefined : storyReadError(project.error);
  const stale =
    !project.data || project.isPlaceholderData || loading || !!error;
  const matchesFlow = !controlled || selected?.flow.flowId === flowId;
  const flow = matchesFlow ? selected?.flow : undefined;
  const projection = matchesFlow ? selected?.projection : undefined;
  const localSteps = useMemo(() => localStepsOf(flow), [flow]);
  const sameFlow = position !== undefined && position.flowId === flow?.flowId;
  const matchingIndex =
    sameFlow && position.ref !== undefined
      ? localSteps.findIndex((step) => step.ref === position.ref)
      : -1;
  const index = controlled
    ? localSteps.findIndex((step) => step.sequence === stepSequence)
    : matchingIndex >= 0
      ? matchingIndex
      : sameFlow
        ? Math.min(position.index, Math.max(0, localSteps.length - 1))
        : 0;
  const step = localSteps[index];
  const nextIndex = index + 1;
  const previousIndex = index - 1;
  const scenes = projection?.scenes ?? EMPTY_SCENES;
  const scene =
    step && scenes.find(({ stepIndex }) => stepIndex === step.sequence);
  const activeAct =
    step &&
    projection?.acts?.find(({ stepIndexes }) =>
      stepIndexes.includes(step.sequence),
    );
  const hasProjection = project.data !== undefined;
  const graph = useMemo(
    () => (hasProjection ? createDomainGraph(document) : undefined),
    [document, hasProjection],
  );
  const forksByStep = useMemo(
    () => (flow ? storyForks(flows, flow) : undefined),
    [flows, flow],
  );
  const flowReady = activeHandle !== undefined && !stale && flow !== undefined;
  const ready = flowReady && step !== undefined;
  const currentFlowId = flow?.flowId;
  const currentStepRef = step?.ref;
  const target = useMemo<PlaybackTarget>(
    () => ({
      playbackScope,
      preferredFlowId,
      flowId: currentFlowId,
      stepRef: currentStepRef,
      stepSequence,
      currentProjection: !stale,
    }),
    [
      playbackScope,
      preferredFlowId,
      currentFlowId,
      currentStepRef,
      stepSequence,
      stale,
    ],
  );
  useLayoutEffect(() => {
    actor.start();
    actor.send({ type: 'bind', workspace, target });
    return () => actor.send({ type: 'unbind' });
  }, [actor, workspace, target, position]);
  const isCurrentTarget = useCallback(
    () =>
      activeHandle !== undefined &&
      actor.getSnapshot().context.target === target,
    [activeHandle, actor, target],
  );
  const activeStepFlowId = ready ? flow.flowId : undefined;
  const activeStepRef = ready ? step.ref : undefined;
  const detail = useQuery({
    ...storyQueryPolicy,
    queryKey: [...scope, 'step', activeStepFlowId, activeStepRef],
    queryFn: ready
      ? ({ signal }) =>
          readStory(signal, () =>
            api.step({
              rootPath,
              revision,
              flowId: flow.flowId,
              stepRef: step.ref,
            }),
          )
      : skipToken,
  });
  const detailData =
    ready && !detail.isFetching && !detail.isError ? detail.data : undefined;
  const stepError =
    ready && detail.error !== null ? storyReadError(detail.error) : undefined;
  const journeyPreview = detailData?.preview ?? null;

  const moveTo = useCallback(
    (nextIndex: number) => {
      const next = localSteps[nextIndex];
      if (next && flow && isCurrentTarget()) {
        if (controlled) {
          onPositionChange?.(flow.flowId, next.sequence);
          return;
        }
        actor.send({
          type: 'move',
          target,
          position: { flowId: flow.flowId, ref: next.ref, index: nextIndex },
        });
      }
    },
    [
      flow,
      localSteps,
      controlled,
      onPositionChange,
      isCurrentTarget,
      actor,
      target,
    ],
  );

  const whatIfCapability = useMemo<WhatIfCapability | undefined>(() => {
    if (!ready || !graph || !detailData) return;
    if (!isFulfillmentRequest(graph.getEntity(step.entityId)))
      return { status: 'not_applicable' };
    const { triggers } = detailData;
    return triggers.length
      ? { status: 'eligible', triggers }
      : { status: 'story_only' };
  }, [ready, graph, step, detailData]);
  const whatIfRequestOptions = useMemo(() => {
    if (!step || !graph || !flow) return;
    const requests = flow.steps.filter((candidate) =>
      isFulfillmentRequest(graph.getEntity(candidate.entityId)),
    );
    const alternatives = requests.filter(
      (candidate) => flow.journey || candidate.origin === 'local',
    );
    if (isFulfillmentRequest(graph.getEntity(step.entityId)))
      return { linked: [], alternatives };
    const prior = requests.filter(({ sequence }) => sequence < step.sequence);
    const related = new Set(
      scene?.activity.fulfillment?.requests.map(({ stepIndex }) => stepIndex),
    );
    const linked = prior.filter(({ sequence }) => related.has(sequence));
    if (linked.length) return { linked, alternatives: [] };
    const paired = prior.filter(({ entityId }) => {
      const pair = graph.fulfillmentPair(entityId);
      return [
        ...(pair?.confirmations ?? []),
        ...(pair?.proofs ?? []),
        ...(pair?.confirmationRoles ?? []),
      ].some(({ id }) => id === step.entityId);
    });
    const ancestors = new Set(step.basedOn);
    for (const candidate of [...flow.steps].reverse()) {
      if (candidate.sequence >= step.sequence || !ancestors.has(candidate.ref))
        continue;
      for (const ref of candidate.basedOn) ancestors.add(ref);
    }
    const causalMatches = paired.filter(({ ref }) => ancestors.has(ref));
    return {
      linked: causalMatches.length ? causalMatches : paired,
      alternatives,
    };
  }, [flow, graph, scene, step]);
  const isWhatIfRequest =
    !!step && !!graph && isFulfillmentRequest(graph.getEntity(step.entityId));
  const openAtEntityExample = useCallback(
    (entityId: string) => {
      if (!isCurrentTarget()) return false;
      if (ready) {
        const target =
          step.entityId === entityId
            ? index
            : localSteps.findIndex(
                (candidate) => candidate.entityId === entityId,
              );
        if (target >= 0) {
          moveTo(target);
          return true;
        }
      }
      const targetFlow = flows.find(({ steps }) =>
        steps.some(
          (candidate) =>
            candidate.origin === 'local' && candidate.entityId === entityId,
        ),
      );
      const targetStep = targetFlow?.steps.find(
        (candidate) =>
          candidate.origin === 'local' && candidate.entityId === entityId,
      );
      if (targetFlow && targetStep && controlled) {
        onPositionChange?.(targetFlow.flowId, targetStep.sequence);
        return true;
      }
      const matchesEntity = (step: StoryStepAST) =>
        step.workObjectRef === entityId;
      const hasStep = (story: DomainModelDocument['stories'][number]) =>
        story.steps.some(matchesEntity);
      const story =
        document.stories.find((s) => s.id === activeFlowId && hasStep(s)) ??
        document.stories.find(hasStep);
      const selected = story?.steps.find(matchesEntity);
      if (!story || !selected) return false;
      const flowId = story.id;
      if (controlled) {
        try {
          const target = resolveStorySteps(document, flowId).find(
            (step) => step.origin === 'local' && step.id === selected.id,
          );
          if (!target) return false;
          onPositionChange?.(flowId, target.sequence);
          return true;
        } catch {
          return false;
        }
      }
      actor.send({
        type: 'move',
        target,
        position: { flowId, ref: `${flowId}#${selected.id}`, index: 0 },
        selectFlow: true,
      });
      return true;
    },
    [
      isCurrentTarget,
      ready,
      localSteps,
      step,
      index,
      moveTo,
      document,
      activeFlowId,
      controlled,
      onPositionChange,
      flows,
      actor,
      target,
    ],
  );

  const mode =
    selection.trial?.target === target ? selection.trial.mode : undefined;
  const triggerId =
    mode?.kind === 'simulate' &&
    whatIfCapability?.status === 'eligible' &&
    whatIfCapability.triggers.some(({ id }) => id === mode.triggerId)
      ? mode.triggerId
      : undefined;
  const simulation = useQuery({
    ...storyQueryPolicy,
    queryKey: [
      ...scope,
      'simulate',
      activeStepFlowId,
      activeStepRef,
      triggerId,
    ],
    queryFn:
      ready && triggerId !== undefined
        ? ({ signal }) =>
            readStory(signal, () =>
              api.simulate({
                rootPath,
                revision,
                flowId: flow.flowId,
                stepRef: step.ref,
                triggerId,
              }),
            )
        : skipToken,
  });
  const activeEvaluation =
    triggerId !== undefined && !simulation.isFetching && !simulation.isError
      ? simulation.data?.evaluation
      : undefined;
  const resetSceneTrial = useCallback(() => {
    actor.send({ type: 'resetTrial', target });
  }, [actor, target]);
  const selectWhatIfTrigger = (trigger: WhatIfTrigger) => {
    if (
      !isCurrentTarget() ||
      whatIfCapability?.status !== 'eligible' ||
      !whatIfCapability.triggers.some(({ id }) => id === trigger.id)
    )
      return;
    const selectedMode = actor.getSnapshot().context.selection.trial?.mode;
    if (
      selectedMode?.kind === 'simulate' &&
      selectedMode.triggerId === trigger.id &&
      triggerId === trigger.id &&
      simulation.isError
    ) {
      void simulation.refetch({ cancelRefetch: false });
    } else {
      actor.send({ type: 'simulate', target, triggerId: trigger.id });
    }
  };
  const hasSandboxBreach = hasWhatIfBreach(activeEvaluation);
  const breachedStep = hasSandboxBreach ? step : undefined;
  const discussionFocus = useMemo<WhatIfFocus | null>(() => {
    if (
      !ready ||
      !whatIfCapability ||
      whatIfCapability.status === 'not_applicable'
    )
      return null;
    const trigger = activeEvaluation?.trigger;
    return {
      kind: 'what_if',
      flowId: flow.flowId,
      storyId: step.storyId,
      stepId: step.stepId,
      entityId: step.entityId,
      ...(trigger && {
        triggerKind: trigger.category,
        // The main process can reconstruct long summaries from the trigger kind.
        ...(trigger.triggerSummary.length <= 500 && {
          triggerSummary: trigger.triggerSummary,
        }),
        ...(trigger.targetedRuleId && {
          targetedRuleId: trigger.targetedRuleId,
        }),
      }),
    };
  }, [ready, whatIfCapability, flow, step, activeEvaluation]);
  // An open-ended interview uses the same composer as a selected hypothesis.
  const activeWhatIfFocus =
    activeEvaluation || mode?.kind === 'discuss' ? discussionFocus : null;
  const beginWhatIfDiscussion = () => {
    if (!isCurrentTarget()) return null;
    if (discussionFocus && !activeEvaluation)
      actor.send({ type: 'discuss', target });
    return discussionFocus;
  };
  const blockedScenes = useMemo(() => {
    if (!flow || !breachedStep) return new Map<number, StoryScene>();
    const bySequence = new Map(scenes.map((scene) => [scene.stepIndex, scene]));
    const blocked = new Map<number, StoryScene>();
    const blockedSteps = activeEvaluation?.blockedEntityIds
      ? flow.steps.filter(
          (step) =>
            step.sequence > breachedStep.sequence &&
            activeEvaluation.blockedEntityIds!.includes(step.entityId),
        )
      : collectBlockedStorySteps(flow.steps, breachedStep);
    for (const { sequence } of blockedSteps) {
      const scene = bySequence.get(sequence);
      if (scene) blocked.set(sequence, scene);
    }
    return blocked;
  }, [flow, breachedStep, scenes, activeEvaluation]);
  const selectFlow = (flowId: string, atStep?: FlowStepTrace) => {
    if (!isCurrentTarget()) return;
    const targetFlow = flows.find((flow) => flow.flowId === flowId);
    const steps = localStepsOf(targetFlow);
    let start: FlowStepTrace | undefined = steps[0];
    if (atStep && (targetFlow?.journey || atStep.origin === 'local')) {
      start = targetFlow ? steps.find(({ ref }) => ref === atStep.ref) : atStep;
      if (!start) return;
    }
    if (controlled) {
      onPositionChange?.(flowId, start?.sequence ?? 1);
      return;
    }
    actor.send({
      type: 'move',
      target,
      position: { flowId, ref: start?.ref, index: 0 },
      selectFlow: true,
    });
  };
  const jumpToStep = (sequence: number) => {
    if (!flowReady || blockedScenes.has(sequence)) return;
    const target = localSteps.findIndex((step) => step.sequence === sequence);
    if (target >= 0) {
      moveTo(target);
      return;
    }
    const prerequisite = flow.steps.find((step) => step.sequence === sequence);
    const source =
      prerequisite &&
      flows.find(({ flowId }) => flowId === prerequisite.storyId);
    const original =
      source &&
      localStepsOf(source).find(({ stepId }) => stepId === prerequisite.stepId);
    if (source && original) selectFlow(source.flowId, original);
  };
  const nextStep = localSteps[nextIndex];
  const nextBlocked =
    nextStep !== undefined && blockedScenes.has(nextStep.sequence);
  const canNext = flowReady && nextStep !== undefined && !nextBlocked;
  const modeledOutcomes = useMemo(
    () =>
      ready && graph && step ? modeledStoryOutcomes(graph, flows, step) : [],
    [ready, graph, flows, step],
  );
  return {
    playbackScope,
    flows,
    activeFlowId,
    currentStepSequence: step?.sequence ?? 0,
    step,
    scene,
    activeAct,
    scenes,
    forksByStep,
    forkedFrom: flow?.forkedFrom,
    journeyPreview,
    projection,
    loading,
    error: error ?? stepError,
    stale,
    ready,
    stepError,
    stepDetailReady: detailData !== undefined,
    stepCount: localSteps.length,
    stepNumber: step ? index + 1 : 0,
    canPrevious: ready && previousIndex >= 0,
    canNext,
    selectFlow,
    openAtEntityExample,
    first: () => {
      if (flowReady) moveTo(0);
    },
    previous: () => {
      if (ready && previousIndex >= 0) {
        moveTo(previousIndex);
      }
    },
    next: () => {
      if (canNext) {
        moveTo(nextIndex);
      }
    },
    retry: () => {
      if (!isCurrentTarget()) return;
      if (stepError) void detail.refetch({ cancelRefetch: false });
      else if (!waitingForEdit) void project.refetch({ cancelRefetch: false });
    },
    whatIfCapability,
    whatIfRequests: whatIfRequestOptions?.linked.length
      ? whatIfRequestOptions.linked
      : (whatIfRequestOptions?.alternatives ?? []),
    whatIfRequestTarget:
      whatIfRequestOptions?.linked.length === 1
        ? whatIfRequestOptions.linked[0]
        : undefined,
    isWhatIfRequest,
    pendingWhatIfTrigger: simulation.isFetching ? triggerId : undefined,
    jumpToStep,
    selectWhatIfTrigger,
    activeEvaluation,
    evaluationError:
      triggerId !== undefined && simulation.error !== null
        ? storyReadError(simulation.error)
        : undefined,
    activeWhatIfFocus,
    beginWhatIfDiscussion,
    modeledOutcomes,
    hasSandboxBreach,
    breachedStep: breachedStep?.sequence,
    blockedScenes,
    resetSceneTrial,
  };
};
