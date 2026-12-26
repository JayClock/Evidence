import { useMemo } from 'react';
import type { DomainGraph } from '@evidence/model-core';
import {
  buildCanvasSemanticIndex,
  businessCanvasGraph,
  collapseContextProjection,
} from '@evidence/canvas-interaction';
import { useGraphLayout } from './useGraphLayout';

export function useCanvasProjection(
  graph: DomainGraph,
  collapsedContextIds: ReadonlySet<string>,
  generation = 0,
) {
  const semantics = useMemo(() => buildCanvasSemanticIndex(graph), [graph]);
  const business = useMemo(() => businessCanvasGraph(graph), [graph]);
  const projection = useMemo(
    () => collapseContextProjection({ graph: business, collapsedContextIds }),
    [business, collapsedContextIds],
  );
  const placement = useGraphLayout(
    projection.graph,
    generation,
    projection.placeholders.size ? projection : undefined,
  );
  const canvas = useMemo(
    () => ({ projection, ...placement }),
    [projection, placement],
  );
  return { semantics, canvas };
}
