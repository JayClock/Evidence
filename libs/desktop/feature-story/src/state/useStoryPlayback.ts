import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  createDomainGraph,
  businessStorySteps,
  isBusinessStory,
  isBusinessStep,
  resolveStorySteps,
  evaluateWhatIfTrigger,
  whatIfRulesForStep,
  type WhatIfTriggerEvaluation,
  type WhatIfTrigger,
  type DomainGraph,
  type FlowScenarioTrace,
  type FlowStepTrace,
  type OperatorDispatchResult,
} from '@evidence-poc/evidence-model-core';
import {
  isPartyRole,
  type DomainModelDocument,
  type RecordBreachOutcomeInput,
  type StoryStepAST,
} from '@evidence-poc/evidence-schema';
import { previewJourneyStep } from './journeyPreview';
import { sceneChecklist } from './sceneChecklist';
import { modeledStoryOutcomes, stepRef, storyForks } from './storyForks';
import {
  blockedStoryScenes,
  evaluateWhatIfCapability,
  hasWhatIfBreach,
} from './whatIfCapability';
import type {
  StoryScene,
  ExceptionStoryExtractionResult,
} from '@evidence-poc/evidence-agent/browser';
import type {
  EvidenceStoryApi,
  StorySnapshot,
} from '@evidence-poc/desktop-contracts/story';
import { useStoryNarration } from './useStoryNarration';

export const STORY_REFRESH_DELAY = 180;
export const STORY_STEP_DURATION = 4500;
const EMPTY_FLOWS: readonly FlowScenarioTrace[] = [];
const EMPTY_SCENES: readonly StoryScene[] = [];

export interface StoryPlaybackOptions {
  api: EvidenceStoryApi;
  rootPath: string;
  document: DomainModelDocument;
  enabled: boolean;
  /** When supplied, the editor owns the cursor. A null step is the flow overview. */
  flowId?: string | null;
  stepSequence?: number | null;
  onPositionChange?: (flowId: string, sequence: number) => void;
  aiConfigured?: boolean;
  /** A watcher notice received before playback was opened still needs a read. */
  refreshSavedSources?: boolean;
  /** Reload the canvas only when doing so cannot discard local edits. */
  onInvalidated?: () => Promise<void>;
  /** Apply an agreed outcome as one reviewable edit and return the new live document. */
  onRecordBreachOutcome?: (
    input: RecordBreachOutcomeInput,
    base: DomainModelDocument,
  ) => OperatorDispatchResult<'record_breach_outcome'>;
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
  aiConfigured = true,
  refreshSavedSources = false,
  onInvalidated,
  onRecordBreachOutcome,
}: StoryPlaybackOptions) => {
  const [localFlowId, setPreferredFlowId] = useState<string>();
  const preferredFlowId =
    flowId === undefined ? localFlowId : (flowId ?? undefined);
  const controlled = stepSequence !== undefined;
  const [pacingBonusMs, setPacingBonusMs] = useState(0);
  const [skipAi, setSkipAi] = useState(false);
  const [narrationGeneration, setNarrationGeneration] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [sourceRefresh, setSourceRefresh] = useState(0);
  const [invalidating, setInvalidating] = useState(false);
  const [invalidationError, setInvalidationError] = useState<string>();
  const requestKey = useMemo(
    () => ({}),
    [api, rootPath, document, enabled, preferredFlowId, refresh, invalidating],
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
  const loading =
    enabled &&
    !invalidationError &&
    (invalidating || status?.key !== requestKey || status.loading);
  const error =
    invalidationError ??
    (status?.key === requestKey ? status.error : undefined);
  const stale = loaded?.key !== requestKey;
  const selected = loaded?.result.selected;
  const matchesFlow = !controlled || selected?.flow.flowId === flowId;
  const flow = matchesFlow ? selected?.flow : undefined;
  const projection = matchesFlow ? selected?.projection : undefined;
  const matchingIndex =
    position.ref === undefined
      ? -1
      : (flow?.steps.findIndex((step) => stepRef(step) === position.ref) ?? -1);
  const index = controlled
    ? (flow?.steps.findIndex((step) => step.sequence === stepSequence) ?? -1)
    : matchingIndex >= 0
      ? matchingIndex
      : Math.min(position.index, Math.max(0, (flow?.steps.length ?? 0) - 1));
  const step = flow?.steps[index];
  const nextIndex = index + 1;
  const previousIndex = index - 1;
  const scenes = projection?.scenes ?? EMPTY_SCENES;
  const factScene =
    step && scenes.find(({ stepIndex }) => stepIndex === step.sequence);
  const graph = loaded?.graph;
  const sandboxRules = useMemo(
    () => (graph && step ? whatIfRulesForStep(graph, step.entityId) : []),
    [graph, step],
  );
  const forksByStep = useMemo(
    () => (flow ? storyForks(flows, flow) : undefined),
    [flows, flow],
  );
  const checklist = useMemo(
    () =>
      graph && flow && factScene
        ? sceneChecklist(graph, flow, factScene)
        : undefined,
    [graph, flow, factScene],
  );
  const flowReady =
    enabled && !loading && !error && !stale && flow !== undefined;
  const ready = flowReady && step !== undefined;
  const narration = useStoryNarration({
    api,
    rootPath,
    snapshotId:
      ready && factScene && !skipAi ? loaded?.result.snapshotId : undefined,
    scenes,
    index,
    generation: narrationGeneration,
    cacheOnly: !aiConfigured,
  });
  const scene: StoryScene | undefined =
    factScene && narration.draft
      ? { ...factScene, narrative: { ...narration.draft, status: 'ready' } }
      : factScene && narration.running
        ? {
            ...factScene,
            narrative: { ...factScene.narrative, status: 'enriching' },
          }
        : factScene;

  const journeyPreview = useMemo(
    () => (ready ? previewJourneyStep(document, flow, step) : null),
    [ready, document, flow, step],
  );

  const projectedFlowId = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!enabled || invalidating || invalidationError) return;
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
                    index: Math.max(
                      0,
                      result.selected?.flow.steps.findIndex(
                        (step) => !step.inherited,
                      ) ?? 0,
                    ),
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
    invalidating,
    invalidationError,
    controlled,
  ]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let version = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const invalidate = () => {
      const sent = ++version;
      setIsPlaying(false);
      setInvalidating(true);
      setInvalidationError(undefined);
      clearTimeout(timer);
      timer = setTimeout(() => {
        void (async () => {
          try {
            await onInvalidated?.();
            if (active && sent === version) setRefresh((value) => value + 1);
          } catch (cause) {
            if (active && sent === version)
              setInvalidationError(messageOf(cause));
          } finally {
            if (active && sent === version) setInvalidating(false);
          }
        })();
      }, STORY_REFRESH_DELAY);
    };
    const unsubscribe = api.onInvalidated((event) => {
      if (event.rootPath !== rootPath) return;
      if (event.kind === 'narration')
        setNarrationGeneration((value) => value + 1);
      else invalidate();
    });
    if (refreshSavedSources || sourceRefresh > 0) invalidate();
    return () => {
      active = false;
      clearTimeout(timer);
      unsubscribe();
      setInvalidating(false);
    };
  }, [
    api,
    enabled,
    rootPath,
    onInvalidated,
    refreshSavedSources,
    sourceRefresh,
  ]);

  const moveTo = useCallback(
    (nextIndex: number) => {
      const next = flow?.steps[nextIndex];
      if (next) {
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
    [flow, controlled, onPositionChange],
  );

  const whatIfCapability = useMemo(
    () =>
      ready && graph
        ? evaluateWhatIfCapability(graph, flow.steps, step)
        : undefined,
    [ready, graph, flow, step],
  );
  const openAtEntityExample = useCallback(
    (entityId: string) => {
      if (ready) {
        const target =
          step.entityId === entityId
            ? index
            : flow.steps.findIndex(
                (candidate) => candidate.entityId === entityId,
              );
        if (target >= 0) {
          setIsPlaying(false);
          moveTo(target);
          return true;
        }
      }
      const matchesEntity = (step: StoryStepAST) =>
        step.workObjectRef === entityId && isBusinessStep(step);
      const hasStep = (story: DomainModelDocument['stories'][number]) =>
        isBusinessStory(story) && story.steps.some(matchesEntity);
      const story =
        document.stories.find((s) => s.id === activeFlowId && hasStep(s)) ??
        document.stories.find(hasStep);
      const selected = story?.steps.find(matchesEntity);
      if (!story || !selected) return false;
      const flowId = story.id;
      setIsPlaying(false);
      if (controlled) {
        try {
          const target = businessStorySteps(
            resolveStorySteps(document, flowId),
            document.stories,
          ).find((step) => step.storyId === flowId && step.id === selected.id);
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
      flow,
      step,
      index,
      moveTo,
      document,
      activeFlowId,
      controlled,
      onPositionChange,
    ],
  );

  const sandboxKey = useMemo(() => ({}), [requestKey, step]);
  const extractionKey = useMemo(
    () => ({}),
    [sandboxKey, aiConfigured, narrationGeneration],
  );
  const currentKey = useRef<object | null>(null);
  const pendingExtraction = useRef<object | null>(null);
  useLayoutEffect(() => {
    currentKey.current = extractionKey;
    return () => {
      currentKey.current = null;
      pendingExtraction.current = null;
    };
  }, [extractionKey]);
  const [trial, setTrial] = useState<{
    key: object;
    evaluation?: WhatIfTriggerEvaluation;
    error?: string;
  }>();
  const [extractionState, setExtraction] = useState<{
    key: object;
    loading: boolean;
    result?: ExceptionStoryExtractionResult;
    error?: string;
  }>();
  const activeTrial = trial?.key === sandboxKey ? trial : undefined;
  const activeEvaluation = activeTrial?.evaluation;
  const extraction =
    extractionState?.key === extractionKey ? extractionState : undefined;
  const clearExtraction = useCallback(() => {
    pendingExtraction.current = null;
    setExtraction(undefined);
  }, []);
  const resetSceneTrial = useCallback(() => {
    setTrial(undefined);
    clearExtraction();
  }, [clearExtraction]);
  const selectWhatIfTrigger = (trigger: WhatIfTrigger) => {
    if (
      !ready ||
      !graph ||
      whatIfCapability?.status !== 'eligible' ||
      currentKey.current !== extractionKey
    )
      return;
    const selected = whatIfCapability.triggers.find(
      ({ id }) => id === trigger.id,
    );
    if (!selected || selected === activeEvaluation?.trigger) return;
    setIsPlaying(false);
    clearExtraction();
    try {
      setTrial({
        key: sandboxKey,
        evaluation: evaluateWhatIfTrigger(graph, flow.steps, step, selected),
      });
    } catch (cause) {
      setTrial({ key: sandboxKey, error: messageOf(cause) });
    }
  };
  const hasSandboxBreach = hasWhatIfBreach(activeEvaluation);
  const breachedStep = hasSandboxBreach ? step?.sequence : undefined;
  const canTellException =
    hasSandboxBreach || whatIfCapability?.status === 'story_only';
  const extractExceptionStory = async (storyText: string) => {
    const exceptionStory = storyText.trim();
    if (
      !ready ||
      !aiConfigured ||
      !canTellException ||
      !exceptionStory ||
      currentKey.current !== extractionKey ||
      pendingExtraction.current
    )
      return;
    setIsPlaying(false);
    const job = {};
    pendingExtraction.current = job;
    setExtraction({ key: extractionKey, loading: true });
    const active = () =>
      currentKey.current === extractionKey && pendingExtraction.current === job;
    try {
      const result = await api.extractExceptionStory({
        rootPath,
        document,
        flowId: flow.flowId,
        currentStep: { storyId: step.storyId, stepId: step.stepId },
        stepHash: step.stepHash,
        exceptionStory,
        ...(activeEvaluation && {
          triggerSummary: activeEvaluation.trigger.triggerSummary,
          triggerKind: activeEvaluation.trigger.category,
          expectedItems: activeEvaluation.trigger.expectedItems,
          targetedRuleId: activeEvaluation.trigger.targetedRuleId,
        }),
      });
      if (active())
        setExtraction({ key: extractionKey, loading: false, result });
    } catch (cause) {
      if (active())
        setExtraction({
          key: extractionKey,
          loading: false,
          error: messageOf(cause),
        });
    } finally {
      if (active()) pendingExtraction.current = null;
    }
  };
  const blockedScenes = useMemo(
    () => blockedStoryScenes(scenes, breachedStep),
    [scenes, breachedStep],
  );
  const jumpToStep = (sequence: number) => {
    if (!flowReady || blockedScenes.has(sequence)) return;
    const target = flow.steps.findIndex((step) => step.sequence === sequence);
    if (target < 0) return;
    setIsPlaying(false);
    moveTo(target);
  };
  const nextStep = flow?.steps[nextIndex];
  const nextBlocked =
    nextStep !== undefined && blockedScenes.has(nextStep.sequence);
  const canNext = flowReady && nextStep !== undefined && !nextBlocked;
  const stopAtBreach =
    breachedStep !== undefined || !!journeyPreview?.triggeredRuleIds.length;
  const canPlay =
    flowReady &&
    flow.steps.length > 0 &&
    !nextBlocked &&
    !stopAtBreach &&
    (!step || flow.steps.length > 1);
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

  const request =
    ready && graph ? graph.fulfillmentPair(step.entityId)?.request : undefined;
  const availableRoles = useMemo(
    () =>
      request?.contextRef && graph
        ? graph.entitiesInContext(request.contextRef).filter(isPartyRole)
        : [],
    [request, graph],
  );
  const modeledOutcomes = useMemo(
    () =>
      activeEvaluation && graph && step
        ? modeledStoryOutcomes(graph, flows, step)
        : [],
    [activeEvaluation, graph, flows, step],
  );
  const challengedRuleLabel =
    extraction?.result?.kind === 'rule_challenge' &&
    extraction.result.targetRuleId
      ? graph?.getRule(extraction.result.targetRuleId)?.label
      : undefined;
  const extractedDraft =
    extraction?.result?.kind === 'compensation_pair' ||
    extraction?.result?.kind === 'terminal_escalation'
      ? extraction.result
      : undefined;
  const promotionRequest =
    onRecordBreachOutcome &&
    !step?.inherited &&
    canTellException &&
    (!extraction?.result || extractedDraft)
      ? request
      : undefined;

  // A newly modeled branch is a possible response, not an event in the example.
  const [promoted, setPromoted] = useState<{
    document: DomainModelDocument;
    parent: string;
    outcomeRef: string;
  }>();
  const parent = step && stepRef(step);
  const promoteBreachOutcome = async (
    input: RecordBreachOutcomeInput,
  ): Promise<void> => {
    if (
      !onRecordBreachOutcome ||
      !parent ||
      !step ||
      step.inherited ||
      currentKey.current !== extractionKey ||
      promotionRequest?.id !== input.requestRef
    )
      throw new Error('当前步骤或推演结果已变化，请重新核对。');
    setIsPlaying(false);
    const { document: after, result } = onRecordBreachOutcome(
      { ...input, forkSource: { storyId: step.storyId, stepId: step.stepId } },
      document,
    );
    if (!controlled && flow)
      setPosition({ flowId: flow.flowId, ref: parent, index });
    setPromoted({
      document: after,
      parent,
      outcomeRef: result.outcomeRef,
    });
  };
  const promotedBranch = useMemo(() => {
    if (
      !enabled ||
      !promoted ||
      promoted.parent !== parent ||
      promoted.document !== document ||
      stale
    )
      return undefined;
    const entity = graph?.getEntity(promoted.outcomeRef);
    if (!entity) return undefined;
    const destination =
      step &&
      forksByStep
        ?.get(step.sequence)
        ?.find((fork) => fork.step.entityId === entity.id);
    return { entity, ...destination };
  }, [enabled, promoted, parent, document, stale, graph, forksByStep, step]);
  const pause = useCallback(() => setIsPlaying(false), []);
  return {
    flows,
    activeFlowId,
    currentStepSequence: step?.sequence ?? 0,
    snapshotId: ready ? loaded?.result.snapshotId : undefined,
    speed,
    setSpeed,
    setPacingBonusMs,
    pause,
    step,
    scene,
    checklist,
    scenes,
    forksByStep,
    forkedFrom: flow?.forkedFrom,
    promotedBranch,
    journeyPreview,
    projection,
    loading,
    error,
    stale,
    ready,
    skipAi,
    narration,
    isPlaying: ready && isPlaying,
    stepCount: flow?.steps.length ?? 0,
    stepNumber: step ? index + 1 : 0,
    canPrevious: ready && previousIndex >= 0,
    canNext,
    canPlay,
    selectFlow: (flowId: string, atStep?: FlowStepTrace) => {
      setIsPlaying(false);
      const start =
        atStep ??
        flows
          .find((flow) => flow.flowId === flowId)
          ?.steps.find((step) => !step.inherited);
      if (controlled) {
        onPositionChange?.(flowId, start?.sequence ?? 1);
        return;
      }
      setPosition({ flowId, ref: start && stepRef(start), index: 0 });
      setPreferredFlowId(flowId);
    },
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
      setIsPlaying(flow.steps.length > 1);
    },
    setSkipAi,
    retry: () => {
      if (invalidationError) setSourceRefresh((value) => value + 1);
      else setRefresh((value) => value + 1);
    },
    sandboxRules,
    whatIfCapability,
    jumpToStep,
    selectWhatIfTrigger,
    activeEvaluation,
    evaluationError: activeTrial?.error,
    extraction,
    extractedDraft,
    canTellException,
    extractExceptionStory,
    clearExtraction,
    promotionRequest,
    availableRoles,
    modeledOutcomes,
    challengedRuleLabel,
    hasSandboxBreach,
    breachedStep,
    blockedScenes,
    resetSceneTrial,
    promoteBreachOutcome,
  };
};

export type StoryPlaybackController = ReturnType<typeof useStoryPlayback>;
