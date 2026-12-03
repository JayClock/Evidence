import { useCallback, useEffect, useMemo, useRef } from 'react';
import type {
  FlowForkChip,
  FlowSimulationSnapshot,
} from '@evidence-poc/evidence-canvas-interaction';
import type { FlowPlaybackControls } from '@evidence-poc/desktop-feature-canvas';
import {
  businessStorySteps,
  isBusinessStory,
  resolveStorySteps,
} from '@evidence-poc/evidence-model-core';
import { useStoryPlayback } from '@evidence-poc/desktop-feature-story';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';
import type { EditorModeling } from './useEditorModeling';

export const useEditorPlayback = (
  state: EditorSessionState,
  surfaces: EditorSurfaces,
  modeling: EditorModeling,
) => {
  const { project } = state;
  const { ai } = modeling;
  const {
    ledgerActive,
    selectedFlowId,
    activeFlowStep,
    selectFlow: setFlow,
    selectFlowStep,
    openWhatIf,
    layout,
    cameraFollowMode,
    setCameraFollowMode,
  } = surfaces;
  const businessStories = useMemo(
    () => state.document.stories.filter(isBusinessStory),
    [state.document.stories],
  );
  const selectFlow = useCallback(
    (id: string | null, step: number | null = null) => {
      if (businessStories.some((story) => story.id === id)) setFlow(id, step);
      else setFlow(null);
    },
    [businessStories, setFlow],
  );
  const onPositionChange = useCallback(
    (flowId: string, sequence: number) => {
      if (flowId === selectedFlowId) selectFlowStep(sequence);
      else selectFlow(flowId, sequence);
    },
    [selectedFlowId, selectFlow, selectFlowStep],
  );
  const canPlayStory = businessStories.length > 0;
  const story = useStoryPlayback({
    api: window.evidenceAPI.story,
    rootPath: project.rootPath,
    document: state.document,
    enabled: selectedFlowId !== null && !ledgerActive,
    flowId: selectedFlowId,
    stepSequence: activeFlowStep,
    onPositionChange,
    aiConfigured: ai?.builtinConfigured,
  });
  const { openLeftDrawer } = layout;
  const requestedPlayback = useRef<string | null>(null);
  const openStory = useCallback(
    (id: string) => {
      try {
        const steps = businessStorySteps(
          resolveStorySteps(state.document, id),
          state.document.stories,
        );
        const start = steps.find((step) => !step.inherited) ?? steps[0];
        selectFlow(id, start?.sequence ?? null);
      } catch {
        selectFlow(id);
      }
    },
    [selectFlow, state.document],
  );
  const openFlow = useCallback(
    (autoplay = false) => {
      const first =
        businessStories.find((s) => s.kind === 'primary') ?? businessStories[0];
      if (!first || ledgerActive) return;
      requestedPlayback.current = autoplay ? first.id : null;
      openLeftDrawer('flows');
      openStory(first.id);
    },
    [businessStories, ledgerActive, openLeftDrawer, openStory],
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
  const actionPhrase = story.scene?.activity.actionPhrase;
  const canExploreRelatedStep =
    story.whatIfCapability?.status === 'not_applicable' &&
    story.whatIfCapability.target !== undefined;
  const triggeredRuleCount = story.journeyPreview?.triggeredRuleIds.length ?? 0;
  const simulation = useMemo<FlowSimulationSnapshot>(
    () => ({
      activeStep: activeFlowStep,
      blockedScenes,
      breachedStep: story.breachedStep ?? null,
      triggeredRuleCount,
      forksByStep,
      activeStepMeta:
        story.ready && story.step
          ? {
              inherited: story.step.inherited,
              canExploreStep: story.step.entityKind === 'fulfillment_request',
              canExploreRelatedStep,
              actionPhrase,
              deadline: story.deadline,
            }
          : undefined,
    }),
    [
      activeFlowStep,
      blockedScenes,
      story.breachedStep,
      triggeredRuleCount,
      forksByStep,
      story.ready,
      story.step,
      story.deadline,
      actionPhrase,
      canExploreRelatedStep,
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
      if (sequence !== null && blockedScenes.has(sequence)) return;
      pause();
      selectFlowStep(sequence);
    },
    [blockedScenes, pause, selectFlowStep],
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
    skipAi: story.skipAi,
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
    onSkipAiChange: story.setSkipAi,
    onCameraModeChange: setCameraFollowMode,
    onPacingBonus: story.setPacingBonusMs,
    onSelectFork: selectFork,
    onExploreStep: () => {
      pause();
      openWhatIf();
    },
    onRetry: story.retry,
    onRetryNarration: story.narration.incomplete
      ? story.narration.retry
      : undefined,
    onConfigureAi:
      ai?.builtinConfigured === false ? ai.openBuiltinSettings : undefined,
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
    flowCount: businessStories.length,
  };
};

export type EditorPlayback = ReturnType<typeof useEditorPlayback>;
