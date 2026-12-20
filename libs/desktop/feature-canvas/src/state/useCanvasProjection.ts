import { useMemo } from 'react';
import type { DomainGraph } from '@evidence/model-core';
import {
  businessCanvasGraph,
  collapseContextProjection,
} from '@evidence/canvas-interaction';
import { placeGraph, useGraphLayout } from './useGraphLayout';

export function useCanvasProjection(
  graph: DomainGraph,
  collapsedContextIds: ReadonlySet<string>,
  generation = 0,
) {
  const placement = useGraphLayout(graph, generation);
  const canvas = useMemo(() => {
    const projection = collapseContextProjection({
      graph: businessCanvasGraph(graph),
      collapsedContextIds,
    });
    const visible =
      projection.graph === graph
        ? placement
        : placeGraph(projection.graph, projection);
    return { projection, ...visible };
  }, [graph, collapsedContextIds, placement]);
  return { placement, canvas };
}
