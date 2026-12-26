import { useMemo } from 'react';
import type { DomainGraph } from '@evidence/model-core';
import {
  computeFulfillmentLayout,
  type CollapsedContextProjection,
  EMPTY_GRAPH_LAYOUT,
  type DomainGraphLayout,
} from '@evidence/canvas-interaction';

const EMPTY_LAYOUT: DomainGraphLayout = {
  ...EMPTY_GRAPH_LAYOUT,
  nodes: [],
  contextGroups: [],
  nodeById: new Map(),
  contextGroupById: new Map(),
  edgeById: new Map(),
};

const placeGraph = (
  graph: DomainGraph,
  projection?: CollapsedContextProjection,
) => {
  try {
    return {
      layout: computeFulfillmentLayout(graph, projection),
      layoutError: null,
    };
  } catch (error) {
    return {
      layout: EMPTY_LAYOUT,
      layoutError: error instanceof Error ? error.message : String(error),
    };
  }
};

/** Lens, selection and playback updates must not recompute journey geometry. */
export const useGraphLayout = (
  graph: DomainGraph,
  generation = 0,
  projection?: CollapsedContextProjection,
) =>
  useMemo(() => {
    void generation;
    return placeGraph(graph, projection);
  }, [graph, generation, projection]);
