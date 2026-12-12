import {
  aggregatePaths,
  type DomainModelDocument,
  type ParticipantEntityAST,
} from '@evidence/schema';

export interface AggregateNode {
  entity: ParticipantEntityAST;
  path: readonly string[];
  rootRef: string;
  parentRef?: string;
  ownerRoleRefs: readonly string[];
  globalRoleRefs: readonly string[];
}

/** A domain party role with no local player has global authority where granted. */
export function aggregateTree(
  document: DomainModelDocument,
  contextRef?: string,
) {
  const nodes = new Map<string, AggregateNode>();
  const byId = new Map(document.entities.map((entity) => [entity.id, entity]));
  for (const context of document.entities) {
    if (
      context.category !== 'context' ||
      context.kind !== 'domain' ||
      (contextRef && context.id !== contextRef)
    )
      continue;
    const roles = document.entities
      .filter(
        (entity) =>
          entity.category === 'role' &&
          entity.kind === 'party' &&
          entity.contextRef === context.id,
      )
      .map((entity) => entity.id);
    const players = document.relationships.filter(
      (edge) => edge.kind === 'plays_role' && roles.includes(edge.targetRef),
    );
    const globalRoleRefs = roles.filter(
      (id) => !players.some((edge) => edge.targetRef === id),
    );
    for (const [id, path] of aggregatePaths(document, context)) {
      const entity = byId.get(id);
      if (entity?.category !== 'participant') continue;
      const rootRef = path[0]!;
      nodes.set(id, {
        entity,
        path,
        rootRef,
        parentRef: path.at(-2),
        globalRoleRefs,
        ownerRoleRefs: players
          .filter((edge) => edge.sourceRef === rootRef)
          .map((edge) => edge.targetRef),
      });
    }
  }
  return nodes;
}
