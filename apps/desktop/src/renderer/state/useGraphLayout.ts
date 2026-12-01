import { useMemo } from 'react';
import type { DomainGraph } from '@evidence-poc/evidence-model-core';
import {
  computeFulfillmentLayout,
  type CollapsedContextProjection,
  EMPTY_GRAPH_LAYOUT,
  type CanvasViewMode,
  type DomainGraphLayout,
} from '@evidence-poc/evidence-canvas-interaction';

const EMPTY_LAYOUT: DomainGraphLayout = {
  ...EMPTY_GRAPH_LAYOUT,
  nodes: [],
  contextGroups: [],
  architectureEdges: [],
  nodeById: new Map(),
  contextGroupById: new Map(),
  edgeById: new Map(),
};

export const placeGraph = (
  graph: DomainGraph,
  viewMode: CanvasViewMode,
  placeholders?: CollapsedContextProjection['placeholders'],
) => {
  try {
    return {
      layout: computeFulfillmentLayout(graph, viewMode, placeholders),
      layoutError: null,
    };
  } catch (error) {
    return {
      layout: EMPTY_LAYOUT,
      layoutError: error instanceof Error ? error.message : String(error),
    };
  }
};

/** Selection and playback updates must not recompute journey geometry. */
export const useGraphLayout = (graph: DomainGraph, viewMode: CanvasViewMode) =>
  useMemo(() => placeGraph(graph, viewMode), [graph, viewMode]);
