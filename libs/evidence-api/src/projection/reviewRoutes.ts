import type { DomainGraph } from '@evidence/model-core';
import type { EvidenceKind } from '@evidence/schema';
import type { ModelDelivery } from './modelDelivery.js';
import { reviewExamplesOf } from '../openapi/contractBuilder.js';
import { allowedCallerRoleRefs } from './addressing.js';

import type { DeliveryRoute } from './routes.js';

export interface DeliveryReviewRoute extends Readonly<DeliveryRoute> {
  readonly entityLabel: string;
  readonly evidenceKind?: EvidenceKind;
  readonly anchorEntityRef?: string;
  readonly anchorEntityLabel?: string;
  readonly examples: readonly (DeliveryRoute['examples'][number] & {
    readonly requestBody?: Record<string, unknown>;
    readonly responseBody: unknown;
  })[];
}

export interface DeliveryCandidateRoute extends DeliveryReviewRoute {
  readonly activatedByStories: readonly string[];
  readonly allowedRoleLabels: readonly string[];
}

export function projectCandidateReviewRoutes(
  graph: DomainGraph,
  {
    hypermedia,
    affordances,
    routes,
  }: Pick<ModelDelivery, 'hypermedia' | 'affordances' | 'routes'>,
  gaps: readonly DeliveryRoute[] = [],
): DeliveryCandidateRoute[] {
  return [...routes, ...gaps].map((route) => {
    const entity = graph.getEntity(route.entityRef);
    const anchorEntityRef = graph.channelEntryHost(route.entityRef);
    return {
      ...route,
      activatedByStories: route.activatedByStories ?? [],
      allowedRoleLabels: [
        ...new Set(
          allowedCallerRoleRefs(route).map(
            (ref) => graph.getEntity(ref)?.label ?? ref,
          ),
        ),
      ],
      entityLabel: entity?.label ?? route.entityRef,
      ...(entity?.category === 'evidence' && { evidenceKind: entity.kind }),
      ...(anchorEntityRef !== undefined && {
        anchorEntityRef,
        anchorEntityLabel:
          graph.getEntity(anchorEntityRef)?.label ?? anchorEntityRef,
      }),
      examples: reviewExamplesOf(route, { links: hypermedia, affordances }),
    };
  });
}
