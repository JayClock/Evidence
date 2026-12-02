import type { DomainGraph } from '@evidence-poc/evidence-model-core';
import type { DeliveryRoute } from './routes.js';

export type UnaddressedRoute = Omit<
  DeliveryRoute,
  | 'responseShape'
  | 'parameterEntityRefs'
  | 'shape'
  | 'itemPath'
  | 'allowedPartyRoleRefs'
  | 'allowedCallbackRoleRefs'
  | 'exposure'
  | 'outputFields'
  | 'examples'
  | 'rules'
>;

/** Read the child endpoint regardless of the relationship's arrow direction. */
export const childShape = (
  graph: DomainGraph,
  parent: string,
  child: string,
): 'singleton' | 'collection' => {
  const maxima = graph.relationships().flatMap((edge) => {
    if (edge.kind !== 'references') return [];
    if (edge.sourceRef === child && edge.targetRef === parent)
      return edge.sourceCardinality === undefined
        ? []
        : [edge.sourceCardinality.max];
    if (edge.targetRef === child && edge.sourceRef === parent)
      return edge.targetCardinality === undefined
        ? []
        : [edge.targetCardinality.max];
    return [];
  });
  // Unknown or contradictory quantities must never imply uniqueness.
  return maxima.length > 0 && maxima.every((max) => max === 1)
    ? 'singleton'
    : 'collection';
};

const isPlayedByParty = (graph: DomainGraph, roleRef: string): boolean =>
  graph.incoming(roleRef).some((edge) => {
    const player = graph.getEntity(edge.sourceRef);
    return (
      edge.kind === 'plays_role' &&
      player?.category === 'participant' &&
      player.kind === 'party'
    );
  });

const partyRoles = (graph: DomainGraph, refs: Iterable<string>): string[] =>
  [...new Set(refs)]
    .filter((ref) => {
      const role = graph.getEntity(ref);
      return (
        role?.category === 'role' &&
        role.kind === 'party' &&
        isPlayedByParty(graph, ref)
      );
    })
    .sort();

export const callerRoles = (
  graph: DomainGraph,
  route: UnaddressedRoute,
): string[] => {
  const entity = graph.getEntity(route.entityRef);
  const context = graph.getEntity(route.contextRef);
  if (context?.category === 'context' && context.kind === 'domain') {
    const actors = graph.document.stories.flatMap(({ steps }) =>
      steps
        .filter(({ workObjectRef }) => workObjectRef === route.entityRef)
        .map(({ actorRef }) => actorRef),
    );
    return partyRoles(graph, actors);
  }
  const contract =
    graph.rootContractOf(route.contextRef) ??
    (context?.category === 'context' && context.parentContextRef !== undefined
      ? graph.rootContractOf(context.parentContextRef)
      : undefined);
  const bound = contract?.roleRefs ?? [];
  if (route.method === 'GET') return partyRoles(graph, bound);

  const responsible =
    entity?.category === 'evidence' ? entity.responsibleRoleRef : undefined;
  if (responsible !== undefined)
    return partyRoles(
      graph,
      bound.filter((ref) => ref === responsible),
    );
  return ['sign', 'open', 'propose'].includes(route.purpose)
    ? partyRoles(graph, bound)
    : [];
};

/** Grant only confirmation writes to explicitly delegated third-party systems. */
export const callbackRoles = (
  graph: DomainGraph,
  route: UnaddressedRoute,
): string[] => {
  const entity = graph.getEntity(route.entityRef);
  if (
    route.method !== 'POST' ||
    route.purpose !== 'confirm' ||
    entity?.category !== 'evidence' ||
    entity.kind !== 'fulfillment_confirmation' ||
    entity.contextRef !== route.contextRef
  )
    return [];

  return [...new Set(entity.callbackRoleRefs ?? [])]
    .filter((ref) => {
      const role = graph.getEntity(ref);
      return (
        role?.category === 'role' &&
        role.kind === 'third_party' &&
        role.contextRef === entity.contextRef
      );
    })
    .sort();
};

export const allowedCallerRoleRefs = (
  route: Pick<
    DeliveryRoute,
    'allowedPartyRoleRefs' | 'allowedCallbackRoleRefs'
  >,
): readonly string[] => [
  ...route.allowedPartyRoleRefs,
  ...(route.allowedCallbackRoleRefs ?? []),
];
