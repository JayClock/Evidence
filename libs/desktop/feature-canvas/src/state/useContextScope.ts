import { useCallback, useMemo } from 'react';
import type { DomainGraph } from '@evidence/model-core';
import {
  buildCanvasSemanticIndex,
  computeContextMembership,
  placeContextScope,
  type CanvasSemanticIndex,
  type CollapsedContextProjection,
  type ContextMembership,
  type ContextScope,
  type DomainGraphLayout,
} from '@evidence/canvas-interaction';

export function useContextScope(
  graph: DomainGraph,
  full: CanvasSemanticIndex,
  {
    layout,
    projection,
  }: { layout: DomainGraphLayout; projection: CollapsedContextProjection },
  selectedScope: string | null,
): {
  membership: ContextMembership | null;
  scope: ContextScope | null;
  scopeFor: (id: string | null) => ContextMembership | null;
} {
  const hasScope = selectedScope !== null;
  const visible = useMemo(
    () =>
      hasScope && projection.graph !== graph
        ? buildCanvasSemanticIndex(
            projection.graph,
            projection.collapsedPlaceholderIds,
          )
        : full,
    [full, graph, hasScope, projection],
  );
  const membership = useMemo(
    () => computeContextMembership(visible, selectedScope),
    [visible, selectedScope],
  );
  const scope = useMemo(
    () => placeContextScope(membership, layout),
    [membership, layout],
  );
  const scopeFor = useCallback(
    (id: string | null) => computeContextMembership(full, id),
    [full],
  );
  return { membership, scope, scopeFor };
}
