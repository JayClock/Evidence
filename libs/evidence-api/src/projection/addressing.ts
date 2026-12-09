import type { DomainGraph } from '@evidence/model-core';
import {
  channelSigningRoles,
  signingProposalRef,
  type RouteAddress,
} from '@evidence/fulfillment';
import {
  isRoleEntity,
  isContextEntity,
  isEvidenceEntity,
  isPartyRole,
} from '@evidence/schema';
import type { DeliveryRoute } from './routes.js';

const partyRoles = (
  graph: DomainGraph,
  refs: Iterable<string>,
  contextRef?: string,
): string[] =>
  [...new Set(refs)]
    .filter((ref) => {
      const role = graph.getEntity(ref);
      return (
        isPartyRole(role) &&
        (contextRef === undefined || role.contextRef === contextRef) &&
        graph.partiesOfRole(ref).length > 0
      );
    })
    .sort((a, b) =>
      graph.getEntity(a)!.key.localeCompare(graph.getEntity(b)!.key),
    );

export const callerRoles = (
  graph: DomainGraph,
  route: Pick<
    RouteAddress,
    'id' | 'entityRef' | 'contextRef' | 'method' | 'purpose'
  >,
): string[] => {
  const entity = graph.getEntity(route.entityRef);
  const context = graph.getEntity(route.contextRef);
  if (!isContextEntity(context) || context.kind === 'domain') return [];
  const proposalRef = signingProposalRef(route);
  if (context.kind === 'pre_contract' && proposalRef !== undefined)
    return channelSigningRoles(graph, context.id, proposalRef);
  const refs =
    context.kind === 'pre_contract'
      ? graph
          .entitiesInContext(context.id)
          .filter(isPartyRole)
          .map(({ id }) => id)
      : (graph.rootContractOf(context.id)?.roleRefs ?? []);
  if (route.method === 'GET') return partyRoles(graph, refs, context.id);

  const responsible = isEvidenceEntity(entity)
    ? entity.responsibleRoleRef
    : undefined;
  if (responsible !== undefined)
    return partyRoles(
      graph,
      refs.filter((ref) => ref === responsible),
      context.id,
    );
  return ['sign', 'open', 'propose'].includes(route.purpose)
    ? partyRoles(graph, refs, context.id)
    : [];
};

/** Grant only confirmation writes to explicitly delegated third-party systems. */
export const callbackRoles = (
  graph: DomainGraph,
  route: Pick<RouteAddress, 'entityRef' | 'contextRef' | 'method' | 'purpose'>,
): string[] => {
  const entity = graph.getEntity(route.entityRef);
  if (
    route.method !== 'POST' ||
    route.purpose !== 'confirm' ||
    !isEvidenceEntity(entity) ||
    entity.kind !== 'fulfillment_confirmation' ||
    entity.contextRef !== route.contextRef
  )
    return [];

  return [...new Set(entity.callbackRoleRefs ?? [])]
    .filter((ref) => {
      const role = graph.getEntity(ref);
      return (
        isRoleEntity(role) &&
        role.kind === 'third_party' &&
        role.contextRef === entity.contextRef
      );
    })
    .sort((a, b) =>
      graph.getEntity(a)!.key.localeCompare(graph.getEntity(b)!.key),
    );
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
