import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  FlowForkChip,
  FlowSimulationSnapshot,
} from '@evidence/canvas-interaction';
import type { FlowPlaybackControls } from '@evidence/desktop-feature-canvas';
import { storyActKeyOf, type EntityStoryRef } from '@evidence/model-core';
import { canonicalStepRef, type ContextKind } from '@evidence/schema';
import {
  disputeStepIn,
  useStoryPlayback,
  type StoryLocation,
} from '@evidence/desktop-feature-story';
import { storyRoleOf } from '@evidence/desktop-ui-kit';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';

type NavigationEntry = Omit<StoryLocation, 'source'> & {
  lens: EditorSurfaces['canvasLens'];
};

const sourceLabels: Record<StoryLocation['source'], string> = {
  initial: '首次加载',
  tree: '流程树',
  act: '旅程分幕',
  favorite: '收藏',
  search: '流程搜索',
  command: '快速命令',
  review: '待确认',
  history: '历史',
  graph: '图谱',
  diagnostic: '诊断',
  receipt: '回执',
};

export const useEditorPlayback = (
  state: EditorSessionState,
  surfaces: EditorSurfaces,
  contextKinds: ReadonlyMap<string, ContextKind>,
  terminalWorkObjectRefs: ReadonlySet<string>,
) => {
  const { project, document } = state;
  const { enterStoryReview } = surfaces;
  const workspace = project.rootPath;
  const [favorites, setFavorites] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const toggleFavorite = () => {
    if (!selectedFlowId) return;
    setFavorites((current) => {
      const next = new Set(current);
      if (next.has(selectedFlowId)) next.delete(selectedFlowId);
      else next.add(selectedFlowId);
      return next;
    });
  };
  const requestNumber = useRef(0);
  const remembered = useRef(new Map<string, string>());
  const {
    canvasLens,
    setCanvasLens,
    storyLocation,
    selectedFlowId,
    activeFlowStep,
    selectFlow: setFlow,
    selectFlowStep,
    cameraFollowMode,
    setCameraFollowMode,
    selectedScope,
    setSelectedScope,
  } = surfaces;
  const localFlows = state.flows;
  const revision = state.persistenceRevision;
  const primary =
    localFlows.find(
      ({ kind, source, journey }) =>
        kind === 'primary' && source === 'authored' && !journey,
    ) ?? localFlows[0];
  const currentStepKey = localFlows
    .find(({ flowId }) => flowId === selectedFlowId)
    ?.steps.find(({ sequence }) => sequence === activeFlowStep)?.ref;
  useLayoutEffect(() => {
    if (selectedFlowId && currentStepKey)
      remembered.current.set(selectedFlowId, currentStepKey);
  }, [selectedFlowId, currentStepKey]);
  const applyLocation = useCallback(
    (location: StoryLocation, explicitNull = false) => {
      const target = localFlows.find(
        ({ flowId }) => flowId === location.flowId,
      );
      if (!target) return false;
      const steps = target.steps.filter(
        ({ origin }) => target.journey || origin === 'local',
      );
      const explicit = steps.find(({ ref }) => ref === location.stepKey);
      if (location.stepKey && !explicit && location.source !== 'history')
        return false;
      if (
        target &&
        selectedScope &&
        (target.journey
          ? !target.involvedContextRefs.includes(selectedScope)
          : target.primaryContextRef !== selectedScope)
      )
        setSelectedScope(null);
      const rememberedStep = steps.find(
        ({ ref }) => ref === remembered.current.get(target.flowId),
      );
      const disputed = new Set(
        document.disputes
          ?.filter(({ status }) => status !== 'accepted')
          .map((dispute) => disputeStepIn(steps, dispute)),
      );
      const pending = steps.find(
        (step) =>
          disputed.has(step) ||
          document.assumptions?.some(
            ({ status, impact, targetRefs }) =>
              status === 'ai_assumed' &&
              impact === 'high' &&
              targetRefs.some(
                ({ storyId, stepId }) =>
                  storyId === step.storyId &&
                  (!stepId || stepId === step.stepId),
              ),
          ),
      );
      const step = explicitNull
        ? undefined
        : (explicit ?? rememberedStep ?? pending ?? steps[0]);
      const request = {
        ...location,
        stepKey:
          location.source === 'history' && location.stepKey && !explicit
            ? location.stepKey
            : step?.ref,
        workspace,
        nonce: ++requestNumber.current,
      };
      if (
        location.item ||
        location.engineering ||
        location.source === 'diagnostic' ||
        location.source === 'receipt'
      )
        enterStoryReview(
          target.flowId,
          step?.sequence ?? null,
          (location.engineering ??
            (!location.item && canvasLens === 'engineering'))
            ? 'engineering'
            : 'business',
          request,
        );
      else setFlow(target.flowId, step?.sequence ?? null, request);
      return true;
    },
    [
      localFlows,
      canvasLens,
      selectedScope,
      setFlow,
      setSelectedScope,
      document.assumptions,
      document.disputes,
      enterStoryReview,
      workspace,
    ],
  );
  useEffect(() => {
    const current = localFlows.find(({ flowId }) => flowId === selectedFlowId);
    if (
      primary &&
      (!current ||
        (storyLocation?.source === 'initial' &&
          current.source === 'structural' &&
          primary.source === 'authored' &&
          primary.primaryContextRef === current.primaryContextRef))
    )
      applyLocation({ flowId: primary.flowId, source: 'initial' });
    else if (!primary && selectedFlowId !== null) setFlow(null);
  }, [
    localFlows,
    primary,
    applyLocation,
    selectedFlowId,
    setFlow,
    storyLocation?.source,
  ]);
  const onPositionChange = useCallback(
    (flowId: string, sequence: number) => {
      if (flowId === selectedFlowId) selectFlowStep(sequence);
      else {
        const step = localFlows
          .find((flow) => flow.flowId === flowId)
          ?.steps.find((step) => step.sequence === sequence);
        if (step)
          applyLocation({ flowId, stepKey: step.ref, source: 'receipt' });
      }
    },
    [selectedFlowId, applyLocation, localFlows, selectFlowStep],
  );
  const story = useStoryPlayback({
    api: window.evidenceAPI.story,
    handle: state.runtimeConnected ? state.persistenceId : undefined,
    rootPath: project.rootPath,
    document: state.document,
    revision,
    enabled: selectedFlowId !== null && state.persistence.kind !== 'conflict',
    flowId: selectedFlowId,
    stepSequence: activeFlowStep,
    onPositionChange,
  });
  const currentForks = story.stale ? undefined : story.forksByStep;
  const forksByStep = useMemo(
    () =>
      new Map(
        Array.from(currentForks ?? [], ([sequence, forks]) => [
          sequence,
          forks.map(
            ({ flow, step }): FlowForkChip => ({
              flowId: flow.flowId,
              title: flow.flowTitle,
              step: step.sequence,
              reason: flow.forkedFrom?.reason,
            }),
          ),
        ]),
      ),
    [currentForks],
  );
  const blockedScenes = useMemo(
    () => new Set(story.blockedScenes.keys()),
    [story.blockedScenes],
  );
  const triggeredRuleCount = story.journeyPreview?.triggeredRuleIds.length ?? 0;
  const simulation = useMemo<FlowSimulationSnapshot>(
    () => ({
      activeStep: activeFlowStep,
      blockedScenes,
      breachedStep: story.breachedStep ?? null,
      triggeredRuleCount,
      forksByStep,
    }),
    [
      activeFlowStep,
      blockedScenes,
      story.breachedStep,
      triggeredRuleCount,
      forksByStep,
    ],
  );
  const [history, setHistory] = useState<{
    past: NavigationEntry[];
    future: NavigationEntry[];
    viaLabel?: string;
  }>({ past: [], future: [] });
  const current = useMemo<NavigationEntry | undefined>(
    () =>
      selectedFlowId
        ? {
            flowId: selectedFlowId,
            stepKey: currentStepKey,
            viaLabel: history.viaLabel,
            lens: canvasLens,
            ...(storyLocation?.stepKey === currentStepKey && {
              fieldName: storyLocation?.fieldName,
              item: storyLocation?.item,
              engineering: storyLocation?.engineering,
            }),
          }
        : undefined,
    [
      selectedFlowId,
      currentStepKey,
      history.viaLabel,
      storyLocation,
      canvasLens,
    ],
  );
  const locate = useCallback(
    (location: StoryLocation, explicitNull = false) => {
      if (!applyLocation(location, explicitNull)) return false;
      if (current && current.flowId !== location.flowId)
        setHistory(({ past }) => ({
          past: [...past, current],
          future: [],
          viaLabel: location.viaLabel ?? sourceLabels[location.source],
        }));
      return true;
    },
    [applyLocation, current],
  );
  const selectBySequence = useCallback(
    (
      flowId: string | null,
      sequence: number | null | undefined,
      source: StoryLocation['source'],
      viaLabel?: string,
    ) => {
      const flow =
        flowId === null
          ? primary
          : localFlows.find((flow) => flow.flowId === flowId);
      if (!flow) return;
      const step = flow.steps.find((step) => step.sequence === sequence);
      if (typeof sequence === 'number' && !step) return;
      locate(
        { flowId: flow.flowId, stepKey: step?.ref, source, viaLabel },
        sequence === null,
      );
    },
    [locate, localFlows, primary],
  );
  const selectFlow = (id: string | null, sequence?: number | null) =>
    selectBySequence(id, sequence, 'tree');
  const navigateStory = useCallback(
    (id: string, sequence?: number | null, viaLabel?: string) =>
      selectBySequence(id, sequence, 'graph', viaLabel),
    [selectBySequence],
  );
  const restore = (direction: 'past' | 'future', index: number) => {
    const target = history[direction][index];
    if (
      !current ||
      !target ||
      !localFlows.some(({ flowId }) => flowId === target.flowId)
    )
      return;
    const from = history[direction];
    setHistory(
      direction === 'past'
        ? {
            past: from.slice(0, index),
            future: [
              ...history.future,
              current,
              ...from.slice(index + 1).reverse(),
            ],
            viaLabel: target.viaLabel,
          }
        : {
            past: [
              ...history.past,
              current,
              ...from.slice(index + 1).reverse(),
            ],
            future: from.slice(0, index),
            viaLabel: target.viaLabel,
          },
    );
    const { lens, ...location } = target;
    if (
      applyLocation({
        ...location,
        engineering: lens === 'engineering',
        source: 'history',
      })
    )
      setCanvasLens(lens);
  };
  const entityToStories = useMemo(() => {
    const index = new Map<string, EntityStoryRef[]>();
    for (const flow of localFlows) {
      if (flow.source !== 'authored') continue;
      let stepNumber = 0;
      for (const step of flow.steps) {
        if (!flow.journey && step.origin !== 'local') continue;
        const refs = index.get(step.entityId) ?? [];
        refs.push({
          flowId: flow.flowId,
          title: flow.flowTitle,
          sequence: step.sequence,
          stepId: step.stepId,
          stepNumber: ++stepNumber,
          journey: flow.journey,
        });
        index.set(step.entityId, refs);
      }
    }
    return index;
  }, [localFlows]);
  const providersBySlot = useMemo(() => {
    const slots = new Map<string, EntityStoryRef[]>();
    const flowsById = new Map(localFlows.map((flow) => [flow.flowId, flow]));
    for (const journey of state.document.journeys) {
      for (const binding of journey.roleBindings ?? []) {
        const key = canonicalStepRef(journey.rootStoryId, binding.slotStepRef);
        const provider = flowsById.get(binding.providerStoryId);
        const first = provider?.steps.find(({ origin }) => origin === 'local');
        if (!provider || !first) continue;
        const refs = slots.get(key) ?? [];
        if (!refs.some(({ flowId }) => flowId === provider.flowId))
          refs.push({
            flowId: provider.flowId,
            title: provider.flowTitle,
            sequence: first.sequence,
            stepNumber: 1,
            stepId: first.stepId,
          });
        slots.set(key, refs);
      }
    }
    return slots;
  }, [localFlows, state.document.journeys]);
  const selectFork = useCallback(
    (fork: FlowForkChip) => {
      navigateStory(fork.flowId, fork.step, fork.title);
    },
    [navigateStory],
  );
  const chooseStep = useCallback(
    (sequence: number | null) => {
      const flow = localFlows.find(({ flowId }) => flowId === selectedFlowId);
      const fact = flow?.steps.find((step) => step.sequence === sequence);
      if (!flow?.journey && fact && fact.origin !== 'local') {
        const owner = localFlows.find(({ flowId }) => flowId === fact.storyId);
        const authored = owner?.steps.find(
          ({ origin, stepId }) => origin === 'local' && stepId === fact.stepId,
        );
        if (owner && authored)
          navigateStory(owner.flowId, authored.sequence, '前置事实');
        return;
      }
      if (sequence !== null && blockedScenes.has(sequence)) {
        if (canvasLens === 'business') selectFlowStep(activeFlowStep);
        return;
      }
      selectFlowStep(sequence);
    },
    [
      activeFlowStep,
      blockedScenes,
      canvasLens,
      selectFlowStep,
      localFlows,
      navigateStory,
      selectedFlowId,
    ],
  );
  const anchor = localFlows.find(
    ({ flowId }) => flowId === selectedFlowId,
  )?.forkedFrom;
  const parent =
    anchor && localFlows.find(({ flowId }) => flowId === anchor.storyId);
  const parentStep = parent?.steps.find(
    (step) => step.storyId === anchor?.storyId && step.stepId === anchor.stepId,
  );
  const activeActIndex = story.activeAct
    ? (story.projection?.acts?.indexOf(story.activeAct) ?? -1)
    : -1;
  const activeActAlias = story.activeAct?.alias;
  const navigationFlows = useMemo(() => {
    const byId = new Map(
      state.document.stories.map((story) => [story.id, story]),
    );
    return localFlows.map(({ flowId, flowTitle, journey, source, steps }) => {
      const authored = byId.get(flowId);
      return {
        flowId,
        title: flowTitle,
        journey,
        source,
        actCount: journey ? new Set(steps.map(storyActKeyOf)).size : undefined,
        badge:
          authored &&
          storyRoleOf(
            authored,
            contextKinds.get(authored.primaryContextRef),
            terminalWorkObjectRefs,
          ),
      };
    });
  }, [
    localFlows,
    state.document.stories,
    contextKinds,
    terminalWorkObjectRefs,
  ]);
  const controls: FlowPlaybackControls = {
    cameraMode: cameraFollowMode,
    activeActLabel:
      activeActIndex >= 0
        ? `幕 ${activeActIndex + 1}${activeActAlias ? ` · ${activeActAlias}` : ''}`
        : undefined,
    parent:
      parent && parentStep
        ? {
            flowId: parent.flowId,
            title: parent.flowTitle,
            step: parentStep.sequence,
          }
        : undefined,
    loading: story.loading,
    error: story.error,
    journeyPreview: story.journeyPreview,
    onCameraModeChange: setCameraFollowMode,
    onSelectFork: selectFork,
    onRetry: story.retry,
    navigation: {
      breadcrumbs: history.past.map((entry, index) => ({
        title:
          localFlows.find(({ flowId }) => flowId === entry.flowId)?.flowTitle ??
          entry.flowId,
        viaLabel: entry.viaLabel,
        onSelect: () => restore('past', index),
      })),
      back: history.past.length
        ? () => restore('past', history.past.length - 1)
        : undefined,
      forward: history.future.length
        ? () => restore('future', history.future.length - 1)
        : undefined,
      flows: navigationFlows,
      selectFlow: (id) => navigateStory(id),
    },
    entityToStories,
    providersBySlot,
    onNavigateStory: navigateStory,
  };
  return {
    story,
    controls,
    simulation,
    chooseStep,
    navigateStory,
    locate,
    entityToStories,
    selectFlow,
    localFlows,
    favorites,
    toggleFavorite,
  };
};

export type EditorPlayback = ReturnType<typeof useEditorPlayback>;
