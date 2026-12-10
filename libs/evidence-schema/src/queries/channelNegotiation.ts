import type { EntityAST, EvidenceEntityAST } from '../model/entity.js';
import type { RelationshipAST } from '../model/relationship.js';
import { isDomainParticipant } from './domainParticipant.js';

export function isChannelEvidence(
  entity: EntityAST | undefined,
): entity is EvidenceEntityAST & { kind: 'rfp' | 'proposal' } {
  return (
    entity?.category === 'evidence' &&
    (entity.kind === 'rfp' || entity.kind === 'proposal')
  );
}

export function isNegotiationReference(
  edge: RelationshipAST,
  resolve: (id: string) => EntityAST | undefined,
): boolean {
  if (edge.kind !== 'references' || (edge.flowKind ?? 'primary') !== 'primary')
    return false;
  const source = resolve(edge.sourceRef);
  const target = resolve(edge.targetRef);
  return (
    isChannelEvidence(source) &&
    isChannelEvidence(target) &&
    source.kind !== target.kind &&
    source.contextRef === target.contextRef
  );
}

/** Routing uses all participant references; subject matter itself is limited to Things. */
export function channelParticipantReferences(
  entry: EvidenceEntityAST,
  outgoing: readonly RelationshipAST[],
  entities: ReadonlyMap<string, EntityAST>,
): RelationshipAST[] {
  return outgoing.filter(
    (edge) =>
      edge.sourceRef === entry.id &&
      edge.kind === 'references' &&
      (edge.flowKind ?? 'primary') === 'primary' &&
      isDomainParticipant(entities.get(edge.targetRef), entities),
  );
}

export function channelEntryHost(
  entry: EvidenceEntityAST,
  outgoing: readonly RelationshipAST[],
  entities: ReadonlyMap<string, EntityAST>,
): string | undefined {
  if (
    !isChannelEvidence(entry) ||
    entry.entryPlacement === 'top_level' ||
    outgoing.some(
      (edge) =>
        edge.sourceRef === entry.id &&
        isNegotiationReference(edge, (id) => entities.get(id)),
    )
  )
    return;
  const subjects = channelParticipantReferences(entry, outgoing, entities);
  const [subject] = subjects;
  return subjects.length === 1 &&
    subject?.targetCardinality?.min === 1 &&
    subject.targetCardinality.max === 1
    ? subject.targetRef
    : undefined;
}
