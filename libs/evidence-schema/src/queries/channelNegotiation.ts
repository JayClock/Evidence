import type { EntityAST, EvidenceEntityAST } from '../model/entity.js';
import type { CardinalityAST, RelationshipAST } from '../model/relationship.js';

export interface ChannelSubjectInput {
  name: string;
  targetRef: string;
  cardinality: CardinalityAST;
}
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

export function channelSigningBases(
  contractRef: string,
  contextRef: string,
  outgoing: readonly RelationshipAST[],
  resolve: (id: string) => EntityAST | undefined,
): readonly EvidenceEntityAST[] {
  const bases = new Set<EvidenceEntityAST>();
  for (const edge of outgoing) {
    if (
      edge.sourceRef !== contractRef ||
      edge.kind !== 'references' ||
      (edge.flowKind ?? 'primary') !== 'primary'
    )
      continue;
    const basis = resolve(edge.targetRef);
    if (isChannelEvidence(basis) && basis.contextRef === contextRef)
      bases.add(basis);
  }
  return [...bases];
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

/** Body fields for the participant references of a top-level entry. */
export function channelSubjectInputs(
  entry: EvidenceEntityAST,
  outgoing: readonly RelationshipAST[],
  entities: ReadonlyMap<string, EntityAST>,
): ChannelSubjectInput[] {
  if (
    !isChannelEvidence(entry) ||
    channelEntryHost(entry, outgoing, entities) ||
    outgoing.some(
      (edge) =>
        edge.sourceRef === entry.id &&
        isNegotiationReference(edge, (id) => entities.get(id)),
    )
  )
    return [];
  const key = (ref: string) => entities.get(ref)!.key;
  const used = new Set((entry.attributes ?? []).map(({ name }) => name));
  return channelParticipantReferences(entry, outgoing, entities)
    .sort(
      (a, b) =>
        key(a.targetRef).localeCompare(key(b.targetRef)) ||
        a.id.localeCompare(b.id),
    )
    .map(({ targetRef, targetCardinality }) => {
      const cardinality = targetCardinality ?? { min: 0, max: 1 };
      const noun = key(targetRef)
        .split('.')
        .at(-1)!
        .toLowerCase()
        .replace(/[^a-z0-9]+/gu, '_');
      const base = `${noun}_${cardinality.max === 1 ? 'id' : 'ids'}`;
      let name = base;
      for (let i = 2; used.has(name); i++) name = `${base}_${i}`;
      used.add(name);
      return { name, targetRef, cardinality };
    });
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
