import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collectBlockedStorySteps,
  createDomainGraph,
  previewJourneyStep,
  resolveStorySteps,
  type DomainGraph,
  type FlowScenarioTrace,
  type FlowStepTrace,
  type StoryScene,
} from '@evidence/model-core';
import {
  evaluateWhatIfTrigger,
  type WhatIfTriggerEvaluation,
  type WhatIfTrigger,
} from '@evidence/fulfillment';
import type { DomainModelDocument, StoryStepAST } from '@evidence/schema';
import { modeledStoryOutcomes, stepRef, storyForks } from './storyForks';
import { evaluateWhatIfCapability, hasWhatIfBreach } from './whatIfCapability';
import type { WhatIfFocus } from '@evidence/desktop-contracts/agentIpc';
import type {
  EvidenceStoryApi,
  StorySnapshot,
} from '@evidence/desktop-contracts/story';

export const STORY_REFRESH_DELAY = 180;
export const STORY_STEP_DURATION = 4500;
const EMPTY_FLOWS: readonly FlowScenarioTrace[] = [];
const EMPTY_SCENES: readonly StoryScene[] = [];
const localStepsOf = (flow: FlowScenarioTrace | undefined) =>
  (flow?.steps ?? []).filter(
    ({ origin }) => flow?.journey || origin === 'local',
  );

export interface StoryPlaybackOptions {
  api: EvidenceStoryApi;
  rootPath: string;
  document: DomainModelDocument;
  enabled: boolean;
  /** When supplied, the editor owns the cursor. A null step is the flow overview. */
  flowId?: string | null;
  stepSequence?: number | null;
  onPositionChange?: (flowId: string, sequence: number) => void;
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** The stage, narration and sandbox share the same story snapshot. */
export const useStoryPlayback = ({
  api,
  rootPath,
  document,
  enabled,
  flowId,
  stepSequence,
  onPositionChange,
}: StoryPlaybackOptions) => {
  const [localFlowId, setPreferredFlowId] = useState<string>();
  const preferredFlowId =
    flowId === undefined ? localFlowId : (flowId ?? undefined);
  const controlled = stepSequence !== undefined;
  const [pacingBonusMs, setPacingBonusMs] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const requestKey = useMemo(
    () => ({}),
    [api, rootPath, document, enabled, preferredFlowId, refresh],
  );
  const [status, setStatus] = useState<{
    key: object;
    loading: boolean;
    error?: string;
  }>();
  const [loaded, setLoaded] = useState<{
    key: object;
    result: StorySnapshot;
    graph: DomainGraph;
  }>();
  const [position, setPosition] = useState<{
    flowId?: string;
    ref?: string;
    index: number;
  }>({ index: 0 });
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const flows = loaded?.result.flows ?? EMPTY_FLOWS;
  const activeFlowId = controlled
    ? (flowId ?? undefined)
    : (flows.find(({ flowId }) => flowId === preferredFlowId)?.flowId ??
      loaded?.result.selected?.flow.flowId);
  const loading = enabled && (status?.key !== requestKey || status.loading);
  const error = status?.key === requestKey ? status.error : undefined;
  const stale = loaded?.key !== requestKey;
  const selected = loaded?.result.selected;
  const matchesFlow = !controlled || selected?.flow.flowId === flowId;
  const flow = matchesFlow ? selected?.flow : undefined;
  const projection = matchesFlow ? selected?.projection : undefined;
  const localSteps = useMemo(() => localStepsOf(flow), [flow]);
  const matchingIndex =
    position.ref === undefined
      ? -1
      : (localSteps.findIndex((step) => stepRef(step) === position.ref) ?? -1);
  const index = controlled
    ? (localSteps.findIndex((step) => step.sequence === stepSequence) ?? -1)
    : matchingIndex >= 0
      ? matchingIndex
      : Math.min(position.index, Math.max(0, localSteps.length - 1));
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
  const graph = loaded?.graph;
  const forksByStep = useMemo(
    () => (flow ? storyForks(flows, flow) : undefined),
    [flows, flow],
  );
  const flowReady =
    enabled && !loading && !error && !stale && flow !== undefined;
  const ready = flowReady && step !== undefined;
  const journeyPreview = useMemo(
    () => (ready ? previewJourneyStep(document, flow, step) : null),
    [ready, document, flow, step],
  );

  const projectedFlowId = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setIsPlaying(false);
    setStatus({ key: requestKey, loading: true });
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const result = await api.load({
            rootPath,
            document,
            ...(preferredFlowId === undefined ? {} : { preferredFlowId }),
          });
          if (!active) return;
          const flowId = result.selected?.flow.flowId;
          if (!controlled && projectedFlowId.current !== flowId)
            setPosition((current) =>
              current.flowId === flowId
                ? current
                : {
                    flowId,
                    index: 0,
                  },
            );
          projectedFlowId.current = flowId;
          setLoaded({
            key: requestKey,
            result,
            graph: createDomainGraph(document),
          });
          setStatus({ key: requestKey, loading: false });
        } catch (cause) {
          if (active)
            setStatus({
              key: requestKey,
              loading: false,
              error: messageOf(cause),
            });
        }
      })();
    }, STORY_REFRESH_DELAY);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    api,
    requestKey,
    rootPath,
    document,
    enabled,
    preferredFlowId,
    controlled,
  ]);

  const moveTo = useCallback(
    (nextIndex: number) => {
      const next = localSteps[nextIndex];
      if (next && flow) {
        if (controlled) {
          onPositionChange?.(flow.flowId, next.sequence);
          return;
        }
        setPosition({
          flowId: flow.flowId,
          ref: stepRef(next),
          index: nextIndex,
        });
      }
    },
    [flow, localSteps, controlled, onPositionChange],
  );

  const whatIfCapability = useMemo(
    () =>
      ready && graph ? evaluateWhatIfCapability(graph, flow, step) : undefined,
    [ready, graph, flow, step],
  );
  const openAtEntityExample = useCallback(
    (entityId: string) => {
      if (ready) {
        const target =
          step.entityId === entityId
            ? index
            : localSteps.findIndex(
                (candidate) => candidate.entityId === entityId,
              );
        if (target >= 0) {
          setIsPlaying(false);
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
        setIsPlaying(false);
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
      setIsPlaying(false);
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
      setPosition({ flowId, ref: `${flowId}#${selected.id}`, index: 0 });
      setPreferredFlowId(flowId);
      return true;
    },
    [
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
    ],
  );

  const sandboxKey = useMemo(() => ({}), [requestKey, step]);
  const [trial, setTrial] = useState<{
    key: object;
    evaluation?: WhatIfTriggerEvaluation;
    discussing?: boolean;
    error?: string;
  }>();
  const activeTrial = trial?.key === sandboxKey ? trial : undefined;
  const activeEvaluation = activeTrial?.evaluation;
  const resetSceneTrial = useCallback(() => setTrial(undefined), []);
  const selectWhatIfTrigger = (trigger: WhatIfTrigger) => {
    if (!ready || !graph || whatIfCapability?.status !== 'eligible') return;
    const selected = whatIfCapability.triggers.find(
      ({ id }) => id === trigger.id,
    );
    if (!selected) return;
    if (selected === activeEvaluation?.trigger) {
      resetSceneTrial();
      return;
    }
    setIsPlaying(false);
    try {
      setTrial({
        key: sandboxKey,
        evaluation: evaluateWhatIfTrigger(graph, flow, step, selected),
      });
    } catch (cause) {
      setTrial({ key: sandboxKey, error: messageOf(cause) });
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
    activeEvaluation || activeTrial?.discussing ? discussionFocus : null;
  const beginWhatIfDiscussion = () => {
    setIsPlaying(false);
    if (discussionFocus && !activeEvaluation)
      setTrial({ key: sandboxKey, discussing: true });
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
    setIsPlaying(false);
    const targetFlow = flows.find((flow) => flow.flowId === flowId);
    const start =
      atStep && (targetFlow?.journey || atStep.origin === 'local')
        ? atStep
        : localStepsOf(targetFlow)[0];
    if (controlled) {
      onPositionChange?.(flowId, start?.sequence ?? 1);
      return;
    }
    setPosition({ flowId, ref: start && stepRef(start), index: 0 });
    setPreferredFlowId(flowId);
  };
  const jumpToStep = (sequence: number) => {
    if (!flowReady || blockedScenes.has(sequence)) return;
    const target = localSteps.findIndex((step) => step.sequence === sequence);
    if (target >= 0) {
      setIsPlaying(false);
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
  const stopAtBreach =
    breachedStep !== undefined || !!journeyPreview?.triggeredRuleIds.length;
  const canPlay =
    flowReady &&
    localSteps.length > 0 &&
    !nextBlocked &&
    !stopAtBreach &&
    (!step || localSteps.length > 1);
  useEffect(() => {
    if (!isPlaying) return;
    if (!ready || !canNext || stopAtBreach) {
      setIsPlaying(false);
      return;
    }
    const timer = setTimeout(
      () => moveTo(nextIndex),
      STORY_STEP_DURATION / speed + pacingBonusMs,
    );
    return () => clearTimeout(timer);
  }, [
    isPlaying,
    ready,
    canNext,
    stopAtBreach,
    nextIndex,
    moveTo,
    speed,
    pacingBonusMs,
  ]);

  const modeledOutcomes = useMemo(
    () =>
      ready && graph && step ? modeledStoryOutcomes(graph, flows, step) : [],
    [ready, graph, flows, step],
  );
  const pause = useCallback(() => setIsPlaying(false), []);
  return {
    flows,
    activeFlowId,
    currentStepSequence: step?.sequence ?? 0,
    speed,
    setSpeed,
    setPacingBonusMs,
    pause,
    step,
    scene,
    activeAct,
    scenes,
    forksByStep,
    forkedFrom: flow?.forkedFrom,
    journeyPreview,
    projection,
    loading,
    error,
    stale,
    ready,
    isPlaying: ready && isPlaying,
    stepCount: localSteps.length,
    stepNumber: step ? index + 1 : 0,
    canPrevious: ready && previousIndex >= 0,
    canNext,
    canPlay,
    selectFlow,
    openAtEntityExample,
    previous: () => {
      if (ready && previousIndex >= 0) {
        setIsPlaying(false);
        moveTo(previousIndex);
      }
    },
    next: () => {
      if (canNext) {
        setIsPlaying(false);
        moveTo(nextIndex);
      }
    },
    togglePlaying: () => {
      if (isPlaying) {
        setIsPlaying(false);
        return;
      }
      if (!canPlay) return;
      if (!step || !nextStep) moveTo(0);
      setIsPlaying(localSteps.length > 1);
    },
    retry: () => setRefresh((value) => value + 1),
    whatIfCapability,
    jumpToStep,
    firstStepSequence: localSteps[0]?.sequence,
    selectWhatIfTrigger,
    activeEvaluation,
    evaluationError: activeTrial?.error,
    activeWhatIfFocus,
    beginWhatIfDiscussion,
    modeledOutcomes,
    hasSandboxBreach,
    breachedStep: breachedStep?.sequence,
    blockedScenes,
    resetSceneTrial,
  };
};

export type StoryPlaybackController = ReturnType<typeof useStoryPlayback>;
