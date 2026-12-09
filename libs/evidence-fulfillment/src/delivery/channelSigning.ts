import type { DomainGraph } from '@evidence/model-core';
import { isEvidenceEntity, isPartyRole } from '@evidence/schema';
import type { RouteAddress } from './routeAddressing.js';

export function signingProposalRef(
  route: Pick<RouteAddress, 'id' | 'entityRef' | 'purpose'>,
): string | undefined {
  const prefix = 'route.sign-from-';
  const suffix = `.${route.entityRef}`;
  return route.purpose === 'sign' &&
    route.id.startsWith(prefix) &&
    route.id.endsWith(suffix)
    ? route.id.slice(prefix.length, -suffix.length)
    : undefined;
}

/** A proposal is accepted by the other played channel parties, if any. */
export function channelSigningRoles(
  graph: DomainGraph,
  contextRef: string,
  proposalRef: string,
): string[] {
  const proposal = graph.getEntity(proposalRef);
  if (
    !isEvidenceEntity(proposal) ||
    proposal.kind !== 'proposal' ||
    proposal.contextRef !== contextRef
  )
    return [];
  const parties = graph
    .entitiesInContext(contextRef)
    .filter(isPartyRole)
    .filter(({ id }) => graph.partiesOfRole(id).length > 0)
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(({ id }) => id);
  const accepting = parties.filter(
    (ref) => ref !== proposal.responsibleRoleRef,
  );
  return accepting.length ? accepting : parties;
}
