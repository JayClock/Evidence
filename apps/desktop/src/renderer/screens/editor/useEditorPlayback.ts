import { useCallback, useMemo } from 'react';
import type {
  FlowForkChip,
  FlowSimulationSnapshot,
} from '@evidence-poc/evidence-canvas-interaction';
import type { FlowPlaybackControls } from '@evidence-poc/desktop-feature-canvas';
import {
  isBusinessStory,
  recordBreachOutcomeMutator,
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
  const { ai, agent, patchReview } = modeling;
  const { record: recordPatch } = patchReview;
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
      agent.running || patchReview.review || externalConflict
        ? undefined
        : (input, before) => {
            if (state.session.getDocument() !== before)
              throw new Error('模型已变化，请重新推演后再提交。');
            const rationale = `${input.outcome.kind === 'compensation_pair' ? '约定履约补救' : '启动终极救济'} · ${input.condition}`;
            state.session.mutate(
              (draft) => recordBreachOutcomeMutator(draft, input),
              rationale,
            );
            const after = state.session.getDocument();
            recordPatch({
              source: 'story',
              rationale,
              commands: ['record_breach_outcome'],
              before,
              after,
              focusNodeId: input.requestRef,
            });
            return after;
          },
  });
  const { openLeftDrawer } = layout;
  const openFlow = useCallback(() => {
    const first =
      businessStories.find((s) => s.kind === 'primary') ?? businessStories[0];
    if (!first || ledgerActive) return;
    openLeftDrawer('flows');
    selectFlow(first.id, 1);
  }, [businessStories, ledgerActive, openLeftDrawer, selectFlow]);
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
    selectFlow,
    canPlayStory,
    flowCount: businessStories.length,
  };
};

export type EditorPlayback = ReturnType<typeof useEditorPlayback>;
