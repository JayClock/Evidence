import type { DomainModelDocument } from '../model/document.js';
import {
  isParticipantEntity,
  type ContextEntityAST,
  type ParticipantEntityAST,
} from '../model/entity.js';
import type { RelationshipAST } from '../model/relationship.js';

export interface DomainHierarchy {
  roots: readonly ParticipantEntityAST[];
  parents: ReadonlyMap<string, ReadonlySet<string>>;
}

/** A Thing root may identify its owner through one required local Party. */
export function indexAggregateOwnerParties(document: DomainModelDocument) {
  const entities = new Map(
    document.entities.map((entity) => [entity.id, entity]),
  );
  const parties = new Map<string, Set<string>>();
  for (const edge of document.relationships) {
    if (
      edge.kind !== 'references' ||
      edge.targetCardinality?.min !== 1 ||
      edge.targetCardinality.max !== 1
    )
      continue;
    const source = entities.get(edge.sourceRef);
    const target = entities.get(edge.targetRef);
    if (
      source?.category !== 'participant' ||
      source.kind !== 'thing' ||
      target?.category !== 'participant' ||
      target.kind !== 'party' ||
      source.contextRef !== target.contextRef
    )
      continue;
    const candidates = parties.get(source.id) ?? new Set<string>();
    candidates.add(target.id);
    parties.set(source.id, candidates);
  }
  return new Map(
    [...parties].flatMap(([ref, candidates]) =>
      candidates.size === 1
        ? [[ref, candidates.values().next().value!] as const]
        : [],
    ),
  );
}

function hierarchyOf(
  members: readonly ParticipantEntityAST[],
  references: readonly RelationshipAST[],
  context: ContextEntityAST,
): DomainHierarchy {
  const membersById = new Map(members.map((entity) => [entity.id, entity]));
  const explicitRoots = new Set(context.rootRefs);
  const parents = new Map<string, Set<string>>();
  for (const edge of references) {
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

/** A reference out of a root never changes its URI. Other same-domain references point to parents. */
export function domainHierarchy(
  document: DomainModelDocument,
  context: ContextEntityAST,
): DomainHierarchy {
  return hierarchyOf(
    document.entities.filter(
      (entity): entity is ParticipantEntityAST =>
        isParticipantEntity(entity) && entity.contextRef === context.id,
    ),
    document.relationships,
    context,
  );
}

/** Partition once for repeated queries on an immutable model. */
export function indexDomainHierarchies(document: DomainModelDocument) {
  const members = document.entities.filter(isParticipantEntity);
  const byContext = Map.groupBy(members, ({ contextRef }) => contextRef);
  const contextsById = new Map<string, Set<string>>();
  for (const { id, contextRef } of members) {
    if (contextRef === undefined) continue;
    const contexts = contextsById.get(id) ?? new Set<string>();
    contexts.add(contextRef);
    contextsById.set(id, contexts);
  }
  const references = new Map<string, RelationshipAST[]>();
  for (const edge of document.relationships) {
    if (edge.kind !== 'references') continue;
    const targets = contextsById.get(edge.targetRef);
    if (!targets) continue;
    for (const contextRef of contextsById.get(edge.sourceRef) ?? []) {
      if (!targets.has(contextRef)) continue;
      const edges = references.get(contextRef) ?? [];
      edges.push(edge);
      references.set(contextRef, edges);
    }
  }
  const cache = new WeakMap<ContextEntityAST, DomainHierarchy>();
  return (context: ContextEntityAST): DomainHierarchy => {
    const cached = cache.get(context);
    if (cached) return cached;
    const hierarchy = hierarchyOf(
      byContext.get(context.id) ?? [],
      references.get(context.id) ?? [],
      context,
    );
    cache.set(context, hierarchy);
    return hierarchy;
  };
}

export const aggregatePaths = (
  document: DomainModelDocument,
  context: ContextEntityAST,
) => rootedAggregatePaths(domainHierarchy(document, context));

export interface RootedParticipant {
  rootRef: string;
  parentRef?: string;
}

/** Keep one record per rooted participant, with each parent before its children. */
export function rootedAggregateRefs({ roots, parents }: DomainHierarchy) {
  const rooted = new Map<string, RootedParticipant>(
    roots.map(({ id }) => [id, { rootRef: id }]),
  );
  const unrooted = new Set<string>();
  for (const id of parents.keys()) {
    const chain = new Set<string>();
    let cursor = id;
    while (!rooted.has(cursor) && !unrooted.has(cursor) && !chain.has(cursor)) {
      chain.add(cursor);
      const candidates = parents.get(cursor);
      if (candidates?.size !== 1) break;
      cursor = candidates.values().next().value!;
    }
    const rootRef = rooted.get(cursor)?.rootRef;
    if (rootRef === undefined) {
      for (const ref of chain) unrooted.add(ref);
      continue;
    }
    for (const ref of [...chain].reverse()) {
      rooted.set(ref, { rootRef, parentRef: cursor });
      cursor = ref;
    }
  }
  return rooted;
}

/** Materialize full paths only for callers that use every ancestor. */
export function rootedAggregatePaths(hierarchy: DomainHierarchy) {
  const paths = new Map<string, string[]>();
  for (const [id, { parentRef }] of rootedAggregateRefs(hierarchy))
    paths.set(
      id,
      parentRef === undefined ? [id] : [...paths.get(parentRef)!, id],
    );
  return paths;
}
