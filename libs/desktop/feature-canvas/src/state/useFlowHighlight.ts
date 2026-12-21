import { useMemo } from 'react';
import {
  applySimulationToFlowHighlight,
  computeFlowHighlight,
  type FlowSimulationSnapshot,
  type DomainGraphLayout,
  type CollapsedContextProjection,
} from '@evidence/canvas-interaction';
import {
  resolveStorySteps,
  resolveJourney,
  type FlowScenarioTrace,
  type DomainGraph,
} from '@evidence/model-core';

export function useFlowHighlight({
  graph,
  canvas,
  selectedFlowId,
  localFlows,
  currentFlows,
  simulation,
}: {
  graph: DomainGraph;
  canvas: { layout: DomainGraphLayout; projection: CollapsedContextProjection };
  selectedFlowId: string | null;
  localFlows: readonly FlowScenarioTrace[];
  currentFlows: readonly FlowScenarioTrace[];
  simulation: FlowSimulationSnapshot;
}) {
  const { document } = graph;
  const resolvedFlow = useMemo(() => {
    const local = localFlows.find(({ flowId }) => flowId === selectedFlowId);
    if (!local) return null;
    const trace =
      currentFlows.find(
        ({ flowId, traceDigest }) =>
          flowId === local.flowId && traceDigest === local.traceDigest,
      ) ?? local;
    const story = document.stories.find((s) => s.id === selectedFlowId);
    if (story)
      return {
        story,
        trace,
        resolvedSteps: resolveStorySteps(document, story.id),
        localOnly: true,
      };
    if (trace.journey) {
      const journey = document.journeys.find(({ id }) => id === selectedFlowId);
      const root = document.stories.find(
        ({ id }) => id === journey?.rootStoryId,
      );
      if (journey && root)
        return {
          trace,
          story: { ...root, id: journey.id, title: journey.title },
          resolvedSteps: resolveJourney(document, journey.id).steps,
        };
    }
    if (trace.source !== 'structural') return null;
    const resolvedSteps = trace.steps.map((step) => ({
      ...step,
      id: step.stepId,
      workObjectRef: step.entityId,
      basedOn: [...step.basedOn],
      observations: step.observations && [...step.observations],
      values: { ...step.values },
    }));
    return {
      trace,
      resolvedSteps,
      story: {
        type: 'story' as const,
        kind: trace.kind,
        id: trace.flowId,
        title: trace.flowTitle,
        primaryContextRef: trace.primaryContextRef ?? '',
        steps: resolvedSteps,
      },
    };
  }, [document, selectedFlowId, localFlows, currentFlows]);
  const baseHighlight = useMemo(
    () =>
      resolvedFlow &&
      computeFlowHighlight({
        ...resolvedFlow,
        graph,
        layout: canvas.layout,
        projection: canvas.projection,
      }),
    [resolvedFlow, graph, canvas.layout, canvas.projection],
  );
  const flowHighlight = useMemo(
    () =>
      baseHighlight &&
      applySimulationToFlowHighlight(baseHighlight, simulation),
    [baseHighlight, simulation],
  );
  const firstLocalStep =
    resolvedFlow?.resolvedSteps.find(({ origin }) => origin === 'local')
      ?.sequence ?? null;
  return { flowHighlight, firstLocalStep };
}
