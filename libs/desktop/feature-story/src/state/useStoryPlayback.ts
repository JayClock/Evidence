import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collectBlockedStorySteps,
  createDomainGraph,
  resolveStorySteps,
  type DomainGraph,
  type FlowScenarioTrace,
  type FlowStepTrace,
  type StoryScene,
} from '@evidence/model-core';
import {
  type WhatIfTriggerEvaluation,
  type WhatIfTrigger,
} from '@evidence/fulfillment';
import type { DomainModelDocument, StoryStepAST } from '@evidence/schema';
import { modeledStoryOutcomes, stepRef, storyForks } from './storyForks';
import { isFulfillmentRequest } from '@evidence/schema';
import { type WhatIfCapability, hasWhatIfBreach } from './whatIfCapability';
import type { WhatIfFocus } from '@evidence/desktop-contracts/agentIpc';
import type {
  EvidenceStoryApi,
  StorySnapshot,
} from '@evidence/desktop-contracts/story';

export const STORY_REFRESH_DELAY = 180;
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
  revision: number;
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
  revision,
  enabled,
  flowId,
  stepSequence,
  onPositionChange,
}: StoryPlaybackOptions) => {
  const [localFlowId, setPreferredFlowId] = useState<string>();
  const preferredFlowId =
    flowId === undefined ? localFlowId : (flowId ?? undefined);
  const controlled = stepSequence !== undefined;
  const [refresh, setRefresh] = useState(0);
  const navigationKey = useMemo(
    () => ({}),
    [api, rootPath, enabled, preferredFlowId, refresh],
  );
  const requestKey = useMemo(
    () => ({ navigationKey, document, revision }),
    [navigationKey, document, revision],
  );
  const lastRequest = useRef<typeof requestKey | undefined>(undefined);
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
  const sandboxKey = useMemo(() => ({}), [requestKey, step]);
  type Detail = Awaited<ReturnType<EvidenceStoryApi['step']>>;
  const [detail, setDetail] = useState<{
    key: object;
    data?: Detail;
    error?: string;
  }>();
  useEffect(() => {
    if (!ready) return;
    let active = true;
    void api
      .step({ rootPath, revision, flowId: flow.flowId, stepRef: step.ref })
      .then(
        (data) => {
          if (active) setDetail({ key: sandboxKey, data });
        },
        (cause) => {
          if (active) setDetail({ key: sandboxKey, error: messageOf(cause) });
        },
      );
    return () => {
      active = false;
    };
  }, [api, ready, rootPath, revision, document, flow, step, sandboxKey]);
  const currentDetail =
    ready && detail?.key === sandboxKey ? detail : undefined;
  const journeyPreview = currentDetail?.data?.preview ?? null;
  const projectedFlowId = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setStatus({ key: requestKey, loading: true });
    // Only coalesce edits. Opening, navigating and retrying run on the next tick.
    const previous = lastRequest.current;
    lastRequest.current = requestKey;
    const editing =
      previous?.navigationKey === requestKey.navigationKey &&
      (previous.document !== document || previous.revision !== revision);
    const delay = editing ? STORY_REFRESH_DELAY : 0;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const result = await api.load({
            rootPath,
            revision,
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
    }, delay);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    api,
    requestKey,
    revision,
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

  const whatIfCapability = useMemo<WhatIfCapability | undefined>(() => {
    if (!ready || !graph || !currentDetail?.data) return;
    if (!isFulfillmentRequest(graph.getEntity(step.entityId)))
      return { status: 'not_applicable' };
    const { triggers } = currentDetail.data;
    return triggers.length
      ? { status: 'eligible', triggers }
      : { status: 'story_only' };
  }, [ready, graph, step, currentDetail]);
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

  const attempt = useRef(0);
  const [trial, setTrial] = useState<{
    key: object;
    evaluation?: WhatIfTriggerEvaluation;
    pendingId?: string;
    discussing?: boolean;
    error?: string;
  }>();
  const activeTrial = trial?.key === sandboxKey ? trial : undefined;
  const activeEvaluation = activeTrial?.evaluation;
  const resetSceneTrial = useCallback(() => {
    attempt.current++;
    setTrial(undefined);
  }, []);
  const selectWhatIfTrigger = async (trigger: WhatIfTrigger) => {
    if (!ready || !graph || whatIfCapability?.status !== 'eligible') return;
    const selected = whatIfCapability.triggers.find(
      ({ id }) => id === trigger.id,
    );
    if (!selected) return;
    if (
      selected.id === (activeTrial?.pendingId ?? activeEvaluation?.trigger.id)
    ) {
      resetSceneTrial();
      return;
    }
    const ticket = ++attempt.current;
    setTrial({ key: sandboxKey, pendingId: selected.id });
    try {
      const { evaluation } = await api.simulate({
        rootPath,
        revision,
        flowId: flow.flowId,
        stepRef: step.ref,
        triggerId: selected.id,
      });
      if (ticket === attempt.current) setTrial({ key: sandboxKey, evaluation });
    } catch (cause) {
      if (ticket === attempt.current)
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
    error: error ?? currentDetail?.error,
    stale,
    ready,
    stepError: currentDetail?.error,
    stepDetailReady: currentDetail?.data !== undefined,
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
    retry: () => setRefresh((value) => value + 1),
    whatIfCapability,
    whatIfRequests: whatIfRequestOptions?.linked.length
      ? whatIfRequestOptions.linked
      : (whatIfRequestOptions?.alternatives ?? []),
    whatIfRequestTarget:
      whatIfRequestOptions?.linked.length === 1
        ? whatIfRequestOptions.linked[0]
        : undefined,
    isWhatIfRequest,
    pendingWhatIfTrigger: activeTrial?.pendingId,
    jumpToStep,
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
