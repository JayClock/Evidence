import type { DomainModelDocument } from '../model/document.js';
import type {
  ContextEntityAST,
  ParticipantEntityAST,
} from '../model/entity.js';

/** A reference out of a root never changes its URI. Other same-domain references point to parents. */
export function domainHierarchy(
  document: DomainModelDocument,
  context: ContextEntityAST,
): {
  roots: ParticipantEntityAST[];
  parents: ReadonlyMap<string, ReadonlySet<string>>;
} {
  const members = document.entities.filter(
    (entity): entity is ParticipantEntityAST =>
      entity.category === 'participant' && entity.contextRef === context.id,
  );
  const membersById = new Map(members.map((entity) => [entity.id, entity]));
  const explicitRoots = new Set(context.rootRefs);
  const parents = new Map<string, Set<string>>();
  for (const edge of document.relationships) {
    if (
      edge.kind !== 'references' ||
      membersById.get(edge.sourceRef)?.kind !== 'thing' ||
      !membersById.has(edge.targetRef) ||
      explicitRoots.has(edge.sourceRef)
    )
      continue;
    const targets = parents.get(edge.sourceRef) ?? new Set<string>();
    targets.add(edge.targetRef);
    parents.set(edge.sourceRef, targets);
  }
  const roots = members.filter(({ id }) =>
    context.rootRefs === undefined ? !parents.has(id) : explicitRoots.has(id),
  );
  return { roots, parents };
}
