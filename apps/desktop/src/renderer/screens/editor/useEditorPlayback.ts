import { useCallback, useEffect, useMemo, useRef } from 'react';
import type {
  FlowForkChip,
  FlowSimulationSnapshot,
} from '@evidence-poc/evidence-canvas-interaction';
import type { FlowPlaybackControls } from '@evidence-poc/desktop-feature-canvas';
import { isBusinessStory } from '@evidence-poc/evidence-model-core';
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
  const { ai, modelActionsBlocked } = modeling;
  const {
    ledgerActive,
    selectedFlowId,
    activeFlowStep,
    selectFlow: setFlow,
    selectFlowStep,
    setStoryTab,
    expandRightRail,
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
  const externalConflict = state.persistence.kind === 'conflict';
  const canPlayStory = businessStories.length > 0;
  const story = useStoryPlayback({
    api: window.evidenceAPI.story,
    rootPath: project.rootPath,
    document: state.document,
    enabled: selectedFlowId !== null && !ledgerActive,
    flowId: selectedFlowId,
    stepSequence: activeFlowStep,
    onPositionChange,
    aiConfigured: ai?.aiConfigured,
    onRecordBreachOutcome:
      modelActionsBlocked || externalConflict
        ? undefined
        : (input, before) => {
            if (state.session.getDocument() !== before)
              throw new Error('模型已变化，请重新推演后再提交。');
            return state.session.dispatch(
              { operator: 'record_breach_outcome', input },
              {
                review: {
                  turnId: crypto.randomUUID(),
                  focusNodeId: input.requestRef,
                },
              },
            );
          },
  });
  const { openLeftDrawer } = layout;
  const requestedPlayback = useRef<string | null>(null);
  const openFlow = useCallback(
    (autoplay = false) => {
      const first =
        businessStories.find((s) => s.kind === 'primary') ?? businessStories[0];
      if (!first || ledgerActive) return;
      requestedPlayback.current = autoplay ? first.id : null;
      openLeftDrawer('flows');
      selectFlow(first.id, 1);
    },
    [businessStories, ledgerActive, openLeftDrawer, selectFlow],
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
              actionPhrase,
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
      actionPhrase,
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
      setStoryTab('sandbox');
      expandRightRail();
    },
    onRetry: story.retry,
    onRetryNarration: story.narration.incomplete
      ? story.narration.retry
      : undefined,
    onConfigureAi: ai?.aiConfigured === false ? ai.openSettings : undefined,
  };
  return {
    story,
    controls,
    simulation,
    chooseStep,
    openFlow,
    playCoreStory: () => openFlow(true),
    selectFlow,
    canPlayStory,
    flowCount: businessStories.length,
  };
};

export type EditorPlayback = ReturnType<typeof useEditorPlayback>;
