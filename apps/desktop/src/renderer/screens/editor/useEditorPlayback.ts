import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type {
  FlowForkChip,
  FlowSimulationSnapshot,
} from '@evidence/canvas-interaction';
import type { FlowPlaybackControls } from '@evidence/desktop-feature-canvas';
import {
  storyActKeyOf,
  type EntityStoryRef,
  type FlowScenarioTrace,
} from '@evidence/model-core';
import { canonicalStepRef, type ContextKind } from '@evidence/schema';
import {
  useStoryPlayback,
  type StoryPlaybackOptions,
  type StoryLocation,
} from '@evidence/desktop-feature-story';
import { storyRoleOf } from '@evidence/desktop-ui-kit';
import { createActor, type ActorRefFrom, type SnapshotFrom } from 'xstate';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';
import {
  editorStoryNavigationMachine,
  exactStoryStep,
  storyNavigationModel,
  type StoryNavigationChange,
} from './editorStoryNavigationMachine';

function includesScope(flow: FlowScenarioTrace, scope: string | null) {
  return (
    scope === null ||
    (flow.journey
      ? flow.involvedContextRefs.includes(scope)
      : flow.primaryContextRef === scope)
  );
}

export const useEditorPlayback = (
  state: EditorSessionState,
  surfaces: EditorSurfaces,
  contextKinds: ReadonlyMap<string, ContextKind>,
  terminalWorkObjectRefs: ReadonlySet<string>,
  analysis: StoryPlaybackOptions['analysis'],
) => {
  const { project, document, persistenceId, session } = state;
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
  const {
    canvasLens,
    setCanvasLens,
    storyLocation,
    clearStoryLocation,
    selectedFlowId,
    activeFlowStep: surfaceStep,
    selectFlow: setFlow,
    selectFlowStep,
    enterStoryReview,
    cameraFollowMode,
    setCameraFollowMode,
    setSelectedScope,
  } = surfaces;
  const localFlows = state.flows;
  const deliveryFlows = analysis?.kind === 'ready' ? analysis.flows : undefined;
  const analyzedFlows = useMemo(() => {
    if (!deliveryFlows?.length) return localFlows;
    const byFlow = new Map(deliveryFlows.map((entry) => [entry.flowId, entry]));
    return localFlows.map((flow) => {
      const result = byFlow.get(flow.flowId);
      if (
        !result ||
        result.prefixProgress.modelingReadyPrefixLength === undefined
      )
        return flow;
      const byRef = new Map(
        result.steps.map((step) => [step.stepRef, step.acceptanceStatus]),
      );
      return {
        ...flow,
        prefixProgress: result.prefixProgress,
        gapSlots: result.gapSlots,
        steps: flow.steps.map((step) => {
          const acceptanceStatus = byRef.get(step.ref);
          return acceptanceStatus === undefined
            ? step
            : { ...step, acceptanceStatus };
        }),
      };
    });
  }, [localFlows, deliveryFlows]);
  const selectedFlow = localFlows.find(
    ({ flowId }) => flowId === selectedFlowId,
  );
  const revision = state.persistenceRevision;
  const scope = useMemo(
    () => ({ rootPath: workspace, persistenceId, revision }),
    [workspace, persistenceId, revision],
  );
  const model = useMemo(
    () => storyNavigationModel(scope, localFlows, document),
    [scope, localFlows, document],
  );
  const actor = useRef<ActorRefFrom<typeof editorStoryNavigationMachine>>(null);
  const [navigation, setNavigation] =
    useState<SnapshotFrom<typeof editorStoryNavigationMachine>['context']>();
  useLayoutEffect(() => {
    const next = createActor(editorStoryNavigationMachine);
    const subscription = next.subscribe(({ context }) =>
      setNavigation(context),
    );
    actor.current = next.start();
    return () => {
      actor.current = null;
      subscription.unsubscribe();
      next.stop();
    };
  }, []);
  const apply = useCallback(
    (change: StoryNavigationChange) => {
      switch (change.type) {
        case 'clear':
          setFlow(null);
          break;
        case 'clearRequest':
          clearStoryLocation();
          break;
        case 'step':
          selectFlowStep(change.sequence);
          break;
        case 'locate': {
          const { flow, sequence, request, reviewLens, restoreLens } = change;
          if (reviewLens)
            enterStoryReview(flow.flowId, sequence, reviewLens, request);
          else {
            setSelectedScope((scope) =>
              includesScope(flow, scope) ? scope : null,
            );
            setFlow(flow.flowId, sequence, request);
          }
          if (restoreLens) setCanvasLens(restoreLens);
          break;
        }
      }
    },
    [
      clearStoryLocation,
      enterStoryReview,
      selectFlowStep,
      setCanvasLens,
      setFlow,
      setSelectedScope,
    ],
  );
  const canReuse =
    !!selectedFlow &&
    includesScope(selectedFlow, surfaces.selectedScope) &&
    surfaces.stageView.kind === 'story' &&
    !surfaces.glossaryOpen &&
    !surfaces.deliveryOpen;
  useLayoutEffect(() => {
    actor.current?.send({
      type: 'SYNC',
      model,
      apply,
      view: {
        flowId: selectedFlowId,
        sequence: surfaceStep,
        request: storyLocation,
        lens: canvasLens,
        canReuse,
      },
    });
  }, [
    apply,
    canReuse,
    canvasLens,
    model,
    selectedFlowId,
    storyLocation,
    surfaceStep,
    surfaces.stepFocusVersion,
  ]);

  const currentActor = useCallback(() => {
    const current = actor.current;
    return current?.getSnapshot().context.model === model &&
      session.revision() === revision
      ? current
      : undefined;
  }, [model, revision, session]);
  const cursor = navigation?.cursor;
  const pinnedStep =
    cursor &&
    cursor.entry.flowId === selectedFlowId &&
    selectedFlow &&
    navigation?.model?.workspace.rootPath === workspace
      ? exactStoryStep(model, selectedFlow, cursor.entry.stepKey)
      : undefined;
  const activeFlowStep =
    cursor &&
    navigation?.model !== model &&
    cursor.entry.flowId === selectedFlowId
      ? (pinnedStep?.sequence ?? null)
      : surfaceStep;
  const locate = useCallback(
    (location: StoryLocation, explicitNull = false) => {
      let located = false;
      currentActor()?.send({
        type: 'LOCATE',
        model,
        location,
        explicitNull,
        apply,
        accepted: () => {
          located = true;
        },
      });
      return located;
    },
    [apply, currentActor, model],
  );
  const commitStep = useCallback(
    (
      flowId: string,
      stepRef: string | null,
      options?: { followFlow?: boolean; focus?: boolean },
    ) => {
      let committed = false;
      currentActor()?.send({
        type: 'STEP',
        model,
        from: cursor,
        flowId,
        stepRef,
        ...options,
        apply,
        accepted: () => {
          committed = true;
        },
      });
      return committed;
    },
    [apply, currentActor, cursor, model],
  );
  const onPositionChange = useCallback(
    (flowId: string, stepRef: string | null) => {
      commitStep(flowId, stepRef, { followFlow: true });
    },
    [commitStep],
  );
  const story = useStoryPlayback({
    api: window.evidenceAPI.story,
    handle: state.runtimeConnected ? state.persistenceId : undefined,
    rootPath: project.rootPath,
    document,
    graph: state.graph,
    flows: localFlows,
    analysis,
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
  const selectBySequence = useCallback(
    (
      flowId: string | null,
      sequence: number | null | undefined,
      source: StoryLocation['source'],
      viaLabel?: string,
    ) => {
      const flow =
        flowId === null
          ? model.primary
          : localFlows.find((flow) => flow.flowId === flowId);
      if (!flow) return;
      const step = flow.steps.find((step) => step.sequence === sequence);
      if (typeof sequence === 'number' && !step) return;
      locate(
        { flowId: flow.flowId, stepKey: step?.ref, source, viaLabel },
        sequence === null,
      );
    },
    [locate, localFlows, model.primary],
  );
  const selectFlow = (id: string | null, sequence?: number | null) =>
    selectBySequence(id, sequence, 'tree');
  const navigateStory = useCallback(
    (id: string, sequence?: number | null, viaLabel?: string) =>
      selectBySequence(id, sequence, 'graph', viaLabel),
    [selectBySequence],
  );
  const restore = (direction: 'past' | 'future', index: number) => {
    const entry = navigation?.[direction][index];
    if (entry)
      currentActor()?.send({
        type: 'RESTORE',
        model,
        from: cursor,
        direction,
        entry,
        apply,
      });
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
      if (cursor && currentActor()?.getSnapshot().context.cursor === cursor)
        navigateStory(fork.flowId, fork.step, fork.title);
    },
    [currentActor, cursor, navigateStory],
  );
  const chooseStep = useCallback(
    (sequence: number | null) => {
      const current = currentActor();
      if (
        !selectedFlow ||
        !cursor ||
        current?.getSnapshot().context.cursor !== cursor
      )
        return;
      const fact = selectedFlow.steps.find(
        (step) => step.sequence === sequence,
      );
      if (!selectedFlow.journey && fact && fact.origin !== 'local') {
        const owner = localFlows.find(({ flowId }) => flowId === fact.storyId);
        const authored = owner?.steps.find(
          ({ origin, stepId }) => origin === 'local' && stepId === fact.stepId,
        );
        if (owner && authored)
          navigateStory(owner.flowId, authored.sequence, '前置事实');
        return;
      }
      if (sequence !== null && blockedScenes.has(sequence)) {
        if (canvasLens === 'business')
          commitStep(selectedFlow.flowId, cursor.entry.stepKey ?? null, {
            focus: true,
          });
        return;
      }
      if (sequence === null || fact)
        commitStep(selectedFlow.flowId, fact?.ref ?? null);
    },
    [
      blockedScenes,
      canvasLens,
      commitStep,
      currentActor,
      cursor,
      localFlows,
      navigateStory,
      selectedFlow,
    ],
  );
  const anchor = selectedFlow?.forkedFrom;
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
    error: story.error ?? story.stepError,
    journeyPreview: story.journeyPreview,
    onCameraModeChange: setCameraFollowMode,
    onSelectFork: selectFork,
    onRetry: story.retry,
    navigation: {
      breadcrumbs:
        navigation?.past.map((entry, index) => ({
          title:
            localFlows.find(({ flowId }) => flowId === entry.flowId)
              ?.flowTitle ?? entry.flowId,
          viaLabel: entry.viaLabel,
          onSelect: () => restore('past', index),
        })) ?? [],
      back: navigation?.past.length
        ? () => restore('past', navigation.past.length - 1)
        : undefined,
      forward: navigation?.future.length
        ? () => restore('future', navigation.future.length - 1)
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
    activeStepRef: pinnedStep?.ref,
    chooseStep,
    commitStep,
    navigateStory,
    locate,
    entityToStories,
    selectFlow,
    localFlows,
    analyzedFlows,
    favorites,
    toggleFavorite,
  };
};

export type EditorPlayback = ReturnType<typeof useEditorPlayback>;
