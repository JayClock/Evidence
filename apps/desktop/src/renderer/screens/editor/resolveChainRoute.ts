import type {
  DeliveryReviewRoute,
  LiveDeliveryPreview,
} from '@evidence/desktop-contracts/delivery';

export interface ResolvedEngineeringRoute {
  route?: DeliveryReviewRoute;
  selectedForExport: boolean;
  readinessKind:
    | 'executable'
    | 'beyond_frontier'
    | 'uncompiled_story'
    | 'structural_only';
}

function routeForEntity<Route extends DeliveryReviewRoute>(
  routes: readonly Route[] | undefined,
  entityId: string | undefined,
) {
  if (!entityId) return undefined;
  return (
    routes?.find(
      ({ entityRef, method }) => entityRef === entityId && method !== 'GET',
    ) ?? routes?.find(({ entityRef }) => entityRef === entityId)
  );
}

export function resolveChainRoute({
  analysis,
  step,
  flowStepRoute,
  targetEntityId,
  flowId,
  readiness,
}: {
  analysis: Pick<
    LiveDeliveryPreview,
    'candidateRoutes' | 'reviewRoutes'
  > | null;
  step?: { routeId: string };
  flowStepRoute?: { routeId: string | null };
  targetEntityId?: string;
  flowId?: string;
  readiness?: { compiledPrefixLength: number };
}): ResolvedEngineeringRoute {
  const readinessKind = step
    ? 'executable'
    : flowId === undefined
      ? 'structural_only'
      : readiness?.compiledPrefixLength === 0
        ? 'uncompiled_story'
        : 'beyond_frontier';
  const reviewed = analysis?.reviewRoutes;
  const candidates = analysis?.candidateRoutes;
  const boundRoute = flowStepRoute?.routeId;
  const selected =
    reviewed?.find(({ id }) => id === step?.routeId) ??
    reviewed?.find(({ id }) => id === boundRoute);
  if (selected)
    return { route: selected, selectedForExport: true, readinessKind };
  const boundCandidate = candidates?.find(({ id }) => id === boundRoute);
  if (boundCandidate)
    return {
      route: boundCandidate,
      selectedForExport: boundCandidate.activatedByStories.length > 0,
      readinessKind,
    };
  const forEntity = routeForEntity(reviewed, targetEntityId);
  if (forEntity)
    return { route: forEntity, selectedForExport: true, readinessKind };
  const candidate = routeForEntity(candidates, targetEntityId);
  return {
    route: candidate,
    selectedForExport: Boolean(candidate?.activatedByStories.length),
    readinessKind,
  };
}
