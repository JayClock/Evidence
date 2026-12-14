import type { DomainGraph } from '@evidence/model-core';
import { isEvidenceEntity, isPartyRole } from '@evidence/schema';
import type { RouteAddress } from './routeAddressing.js';

export function signingEvidenceRef(
  route: Pick<RouteAddress, 'purpose' | 'channelBasisRef'>,
): string | undefined {
  return route.purpose === 'sign' ? route.channelBasisRef : undefined;
}

/** The terminal proposal is accepted by the other played channel parties. */
export function channelSigningRoles(
  graph: DomainGraph,
  contextRef: string,
  evidenceRef: string,
): string[] {
  const evidence = graph.getEntity(evidenceRef);
  if (
    !isEvidenceEntity(evidence) ||
    evidence.kind !== 'proposal' ||
    evidence.contextRef !== contextRef
  )
    return [];
  const parties = graph
    .entitiesInContext(contextRef)
    .filter(isPartyRole)
    .filter(({ id }) => graph.partiesOfRole(id).length > 0)
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(({ id }) => id);
  const accepting = parties.filter(
    (ref) => ref !== evidence.responsibleRoleRef,
  );
  return accepting.length ? accepting : parties;
}
