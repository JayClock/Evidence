import type { EvidenceKind } from '@evidence-poc/evidence-schema';
import type { DeliveryRoute } from './routes.js';

export type RouteLifecycleStage = 'pre_contract' | 'signing' | 'fulfillment';

export const routeRequestRefs = (
  route: Pick<DeliveryRoute, 'requestRef' | 'requestRefs'>,
): readonly string[] =>
  route.requestRefs ?? (route.requestRef ? [route.requestRef] : []);

type DetailAddress = Pick<
  DeliveryRoute,
  'method' | 'path' | 'itemPath' | 'responseShape'
>;

export const isCanonicalDetailRoute = (route: DetailAddress): boolean =>
  route.method === 'GET' &&
  route.path === route.itemPath &&
  route.responseShape === 'item';

export const findCanonicalDetailRoute = <
  T extends DetailAddress & Pick<DeliveryRoute, 'entityRef'>,
>(
  routes: readonly T[],
  entityRef: string,
): T | undefined =>
  routes.find(
    (route) => route.entityRef === entityRef && isCanonicalDetailRoute(route),
  );

export const routeLifecycleStageOf = (
  { purpose }: Pick<DeliveryRoute, 'purpose'>,
  evidenceKind?: EvidenceKind,
): RouteLifecycleStage => {
  if (
    purpose === 'open' ||
    purpose === 'propose' ||
    evidenceKind === 'rfp' ||
    evidenceKind === 'proposal'
  )
    return 'pre_contract';
  return purpose === 'sign' || evidenceKind === 'contract'
    ? 'signing'
    : 'fulfillment';
};
