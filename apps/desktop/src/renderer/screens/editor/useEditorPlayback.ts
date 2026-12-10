import { useCallback, useEffect, useMemo, useRef } from 'react';
import type {
  FlowForkChip,
  FlowSimulationSnapshot,
} from '@evidence/canvas-interaction';
import type { FlowPlaybackControls } from '@evidence/desktop-feature-canvas';
import { projectModelStories } from '@evidence/model-core';
import { useStoryPlayback } from '@evidence/desktop-feature-story';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';

export const useEditorPlayback = (
  state: EditorSessionState,
  surfaces: EditorSurfaces,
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
      ({ kind, source }) => kind === 'primary' && source === 'authored',
    ) ?? localFlows[0];
  const selectFlow = useCallback(
    (id: string | null, step: number | null = null) => {
      const target = localFlows.find(({ flowId }) => flowId === id) ?? primary;
      if (
        target &&
        selectedScope &&
        !target.involvedContextRefs.includes(selectedScope)
      )
        setSelectedScope(null);
      setFlow(
        target?.flowId ?? null,
        step ??
          target?.steps.find(({ origin }) => origin === 'local')?.sequence ??
          null,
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
      openFlowsDrawer();
      openStory(primary.flowId);
    },
    [primary, ledgerActive, openFlowsDrawer, openStory],
  );
  const { ready, error, canPlay, isPlaying, togglePlaying } = story;
  useEffect(() => {
    if (requestedPlayback.current !== selectedFlowId || error)
      requestedPlayback.current = null;
    if (!requestedPlayback.current || !ready) return;
    requestedPlayback.current = null;
    if (canPlay && !isPlaying) togglePlaying();
  }, [selectedFlowId, ready, error, canPlay, isPlaying, togglePlaying]);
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
  const selectFork = useCallback(
    (fork: FlowForkChip) => {
      pause();
      selectFlow(fork.flowId, fork.step);
    },
    [pause, selectFlow],
  );
  const chooseStep = useCallback(
    (sequence: number | null) => {
      if (sequence !== null) expandRightRail();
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
    ],
  );
  const anchor = story.forkedFrom;
  const parent =
    anchor && story.flows.find((flow) => flow.flowId === anchor.storyId);
  const parentStep = parent?.steps.find(
    (step) => step.storyId === anchor?.storyId && step.stepId === anchor.stepId,
  );
  const controls: FlowPlaybackControls = {
    isPlaying: story.isPlaying,
    canPlay: story.canPlay,
    speed: story.speed,
    cameraMode: cameraFollowMode,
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
    onTogglePlaying: story.togglePlaying,
    onSpeedChange: story.setSpeed,
    onCameraModeChange: setCameraFollowMode,
    onPacingBonus: story.setPacingBonusMs,
    onSelectFork: selectFork,
    onRetry: story.retry,
  };
  return {
    story,
    controls,
    simulation,
    chooseStep,
    openFlow,
    openStory,
    playCoreStory: () => openFlow(true),
    selectFlow,
    canPlayStory,
    localFlows,
    flowCount: localFlows.length,
  };
};

export type EditorPlayback = ReturnType<typeof useEditorPlayback>;
