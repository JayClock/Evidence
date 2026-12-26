import { rootedAggregatePaths } from './aggregatePaths.js';
import {
  indexAggregateOwnerParties,
  indexDomainHierarchies,
} from '../queries/domainHierarchy.js';
import {
  isContextEntity,
  isRoleEntity,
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
  hierarchyOf?: ReturnType<typeof indexDomainHierarchies>,
) {
  const nodes = new Map<string, AggregateNode>();
  const contexts = document.entities
    .filter(isContextEntity)
    .filter(
      ({ kind, id }) => kind === 'domain' && (!contextRef || id === contextRef),
    );
  if (!contexts.length) return nodes;
  hierarchyOf ??= indexDomainHierarchies(document);
  const byId = new Map(document.entities.map((entity) => [entity.id, entity]));
  const roles = document.entities
    .filter(isRoleEntity)
    .filter(({ kind }) => kind === 'party');
  const rolesByContext = Map.groupBy(roles, ({ contextRef }) => contextRef);
  const rolesById = Map.groupBy(roles, ({ id }) => id);
  const ownerParties = indexAggregateOwnerParties(document);
  const playersByContext = new Map<string, typeof document.relationships>();
  for (const edge of document.relationships) {
    if (edge.kind !== 'plays_role') continue;
    const contexts = new Set(
      rolesById.get(edge.targetRef)?.map(({ contextRef }) => contextRef),
    );
    for (const owner of contexts) {
      if (owner === undefined) continue;
      const players = playersByContext.get(owner) ?? [];
      players.push(edge);
      playersByContext.set(owner, players);
    }
  }
  for (const context of contexts) {
    const players = playersByContext.get(context.id) ?? [];
    const occupied = new Set(players.map(({ targetRef }) => targetRef));
    const globalRoleRefs = (rolesByContext.get(context.id) ?? [])
      .map(({ id }) => id)
      .filter((id) => !occupied.has(id));
    const rolesByPlayer = Map.groupBy(players, ({ sourceRef }) => sourceRef);
    const hierarchy = hierarchyOf(context);
    const ownersByRoot = new Map<string, string[]>();
    for (const root of hierarchy.roots) {
      const owner = ownerParties.get(root.id) ?? root.id;
      ownersByRoot.set(
        root.id,
        rolesByPlayer.get(owner)?.map(({ targetRef }) => targetRef) ?? [],
      );
    }
    for (const [id, path] of rootedAggregatePaths(hierarchy)) {
      const entity = byId.get(id);
      if (entity?.category !== 'participant') continue;
      const rootRef = path[0]!;
      nodes.set(id, {
        entity,
        path,
        rootRef,
        parentRef: path.at(-2),
        globalRoleRefs,
        ownerRoleRefs: ownersByRoot.get(rootRef) ?? [],
      });
    }
  }
  return nodes;
}
