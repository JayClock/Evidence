import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  FlowForkChip,
  FlowSimulationSnapshot,
} from '@evidence/canvas-interaction';
import type { FlowPlaybackControls } from '@evidence/desktop-feature-canvas';
import {
  projectModelStories,
  storyActKeyOf,
  type EntityStoryRef,
} from '@evidence/model-core';
import { canonicalStepRef, type ContextKind } from '@evidence/schema';
import { useStoryPlayback } from '@evidence/desktop-feature-story';
import { storyRoleOf } from '@evidence/desktop-ui-kit';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';

interface NavigationEntry {
  flowId: string;
  stepSequence: number | null;
  viaLabel?: string;
}

export const useEditorPlayback = (
  state: EditorSessionState,
  surfaces: EditorSurfaces,
  contextKinds: ReadonlyMap<string, ContextKind>,
  terminalWorkObjectRefs: ReadonlySet<string>,
) => {
  const { project } = state;
  const {
    ledgerActive,
    canvasLens,
    selectedFlowId,
    activeFlowStep,
    selectFlow: setFlow,
    selectFlowStep,
    layout,
    cameraFollowMode,
    setCameraFollowMode,
    setStoryViewMode,
    expandRightRail,
    selectedScope,
    setSelectedScope,
  } = surfaces;
  const localFlows = useMemo(
    () => projectModelStories(state.document).flows,
    [state.document],
  );
  const primary =
    localFlows.find(
      ({ kind, source, journey }) =>
        kind === 'primary' && source === 'authored' && !journey,
    ) ?? localFlows[0];
  const selectFlow = useCallback(
    (id: string | null, step?: number | null) => {
      const target = localFlows.find(({ flowId }) => flowId === id) ?? primary;
      if (
        target &&
        selectedScope &&
        (target.journey
          ? !target.involvedContextRefs.includes(selectedScope)
          : target.primaryContextRef !== selectedScope)
      )
        setSelectedScope(null);
      setFlow(
        target?.flowId ?? null,
        step !== undefined
          ? step
          : target?.journey
            ? null
            : (target?.steps.find(({ origin }) => origin === 'local')
                ?.sequence ?? null),
      );
    },
    [localFlows, primary, selectedScope, setFlow, setSelectedScope],
  );
  useEffect(() => {
    const current = localFlows.find(({ flowId }) => flowId === selectedFlowId);
    if (
      primary &&
      (!current ||
        (current.source === 'structural' &&
          primary.source === 'authored' &&
          primary.primaryContextRef === current.primaryContextRef))
    )
      selectFlow(null);
    else if (!primary && selectedFlowId !== null) setFlow(null);
  }, [localFlows, primary, selectFlow, selectedFlowId, setFlow]);
  const onPositionChange = useCallback(
    (flowId: string, sequence: number) => {
      if (flowId === selectedFlowId) selectFlowStep(sequence);
      else selectFlow(flowId, sequence);
    },
    [selectedFlowId, selectFlow, selectFlowStep],
  );
  const canPlayStory = localFlows.some(({ steps }) => steps.length > 0);
  const story = useStoryPlayback({
    api: window.evidenceAPI.story,
    rootPath: project.rootPath,
    document: state.document,
    enabled:
      selectedFlowId !== null &&
      !ledgerActive &&
      state.persistence.kind !== 'conflict',
    flowId: selectedFlowId,
    stepSequence: activeFlowStep,
    onPositionChange,
  });
  const { openFlowsDrawer } = layout;
  const requestedPlayback = useRef<string | null>(null);
  const openStory = useCallback(
    (id: string) => {
      selectFlow(id);
      expandRightRail();
    },
    [selectFlow, expandRightRail],
  );
  const openFlow = useCallback(
    (autoplay = false) => {
      if (!primary || ledgerActive) return;
      requestedPlayback.current = autoplay ? primary.flowId : null;
      setStoryViewMode('playback');
      openFlowsDrawer();
      openStory(primary.flowId);
    },
    [primary, ledgerActive, openFlowsDrawer, openStory, setStoryViewMode],
  );
  const { ready, error, canPlay, isPlaying, togglePlaying } = story;
  useEffect(() => {
    if (requestedPlayback.current !== selectedFlowId || error)
      requestedPlayback.current = null;
    if (!requestedPlayback.current || !ready) return;
    requestedPlayback.current = null;
    if (canPlay && !isPlaying) {
      setStoryViewMode('playback');
      togglePlaying();
    }
  }, [
    selectedFlowId,
    ready,
    error,
    canPlay,
    isPlaying,
    togglePlaying,
    setStoryViewMode,
  ]);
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
  const { pause } = story;
  const { applyCanvasLens } = surfaces;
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
            stepSequence: activeFlowStep,
            viaLabel: history.viaLabel,
          }
        : undefined,
    [selectedFlowId, activeFlowStep, history.viaLabel],
  );
  const navigateStory = useCallback(
    (flowId: string, stepSequence?: number | null, viaLabel?: string) => {
      if (!localFlows.some((flow) => flow.flowId === flowId)) return;
      if (
        current &&
        (current.flowId !== flowId ||
          (stepSequence !== undefined && current.stepSequence !== stepSequence))
      )
        setHistory(({ past }) => ({
          past: [...past, current],
          future: [],
          viaLabel,
        }));
      pause();
      if (canvasLens !== 'business') applyCanvasLens('business');
      selectFlow(flowId, stepSequence);
      expandRightRail();
    },
    [
      localFlows,
      current,
      pause,
      canvasLens,
      applyCanvasLens,
      selectFlow,
      expandRightRail,
    ],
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
            past: [...history.past, current],
            future: from.slice(0, index),
            viaLabel: target.viaLabel,
          },
    );
    pause();
    if (canvasLens !== 'business') applyCanvasLens('business');
    selectFlow(target.flowId, target.stepSequence);
    expandRightRail();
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
  const togglePlayback = () => {
    setStoryViewMode('playback');
    story.togglePlaying();
  };
  const chooseStep = useCallback(
    (sequence: number | null) => {
      if (sequence !== null) {
        expandRightRail();
        setStoryViewMode('playback');
      }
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
      pause();
      selectFlowStep(sequence);
    },
    [
      activeFlowStep,
      blockedScenes,
      canvasLens,
      pause,
      selectFlowStep,
      expandRightRail,
      setStoryViewMode,
      localFlows,
      navigateStory,
      selectedFlowId,
    ],
  );
  const anchor = story.forkedFrom;
  const parent =
    anchor && story.flows.find((flow) => flow.flowId === anchor.storyId);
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
    isPlaying: story.isPlaying,
    canPlay: story.canPlay,
    speed: story.speed,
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
    onTogglePlaying: togglePlayback,
    onSpeedChange: story.setSpeed,
    onCameraModeChange: setCameraFollowMode,
    onPacingBonus: story.setPacingBonusMs,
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
    togglePlayback,
    openFlow,
    openStory,
    navigateStory,
    entityToStories,
    playCoreStory: () => openFlow(true),
    selectFlow,
    canPlayStory,
    localFlows,
    flowCount: localFlows.length,
  };
};

export type EditorPlayback = ReturnType<typeof useEditorPlayback>;
