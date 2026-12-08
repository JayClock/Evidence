import type { DomainGraph } from '@evidence-poc/evidence-model-core';
import type { EvidenceKind } from '@evidence-poc/evidence-schema';
import type { ModelDelivery } from './modelDelivery.js';
import { reviewExamplesOf } from '../openapi/contractBuilder.js';
import { allowedCallerRoleRefs } from './addressing.js';
import type { CandidateRouteEntry } from './routeSelection.js';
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
  readonly locked: boolean;
  readonly selected: boolean;
  readonly allowedRoleLabels: readonly string[];
}

export function projectCandidateReviewRoutes(
  graph: DomainGraph,
  {
    hypermedia,
    affordances,
    hypermediaFormat: format,
  }: Pick<ModelDelivery, 'hypermedia' | 'affordances' | 'hypermediaFormat'>,
  candidateRoutes: readonly CandidateRouteEntry[],
): DeliveryCandidateRoute[] {
  return candidateRoutes.map(({ route, locked, selected }) => {
    const entity = graph.getEntity(route.entityRef);
    const anchorEntityRef =
      entity?.category === 'evidence' &&
      (entity.kind === 'rfp' || entity.kind === 'proposal')
        ? entity.anchorRef
        : undefined;
    return {
      ...route,
      locked,
      selected,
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
      examples: reviewExamplesOf(
        route,
        { links: hypermedia, affordances },
        format,
      ),
    };
  });
}
