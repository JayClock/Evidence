import {
  isEvidenceEntity,
  isRoleEntity,
  type CapabilityOperationAST,
  type EvidenceEntityAST,
  type RelationshipAST,
  type RoleEntityAST,
} from '@evidence/schema';
import type { DomainGraph } from '../model/graph.js';

interface Linked<T> {
  readonly entity: T;
  readonly edgeIds: readonly string[];
}

export interface StepSupportingContext {
  readonly supportingEvidences: readonly (Linked<EvidenceEntityAST> & {
    readonly sources: readonly Linked<RoleEntityAST>[];
  })[];
  readonly referencedEvidenceRoles: readonly (Linked<RoleEntityAST> & {
    readonly providers: readonly Linked<RoleEntityAST | EvidenceEntityAST>[];
  })[];
  readonly playedEvidenceRoles: readonly RoleEntityAST[];
  readonly thirdPartyCollaborations: readonly (Linked<RoleEntityAST> & {
    readonly evidence: EvidenceEntityAST;
    readonly operations: readonly CapabilityOperationAST[];
    readonly callback: boolean;
  })[];
  /** Internal implementation dependencies are for the canvas, not the prose. */
  readonly domainRoleDependencies: readonly Linked<RoleEntityAST>[];
}

type EntityLookup<T> = (ref: string) => T | undefined;

/** Keep the authored order, preserving parallel relationships without repeating labels. */
function linkedEntities<T>(
  edges: Iterable<RelationshipAST>,
  endpoint: 'sourceRef' | 'targetRef',
  lookup: EntityLookup<T>,
): Linked<T>[] {
  return [...Map.groupBy(edges, (edge) => edge[endpoint])].flatMap(
    ([ref, links]) => {
      const entity = lookup(ref);
      return entity === undefined
        ? []
        : [{ entity, edgeIds: links.map(({ id }) => id) }];
    },
  );
}

/** Collect only the authored support of this work object, not a traversal of its story. */
export function collectStepSupportingContext(
  graph: DomainGraph,
  entityId: string,
): StepSupportingContext {
  const roleOf = (ref: string, ...kinds: RoleEntityAST['kind'][]) => {
    const role = graph.getEntity(ref);
    return isRoleEntity(role) && kinds.includes(role.kind) ? role : undefined;
  };
  const evidenceOf = (ref: string) => {
    const entity = graph.getEntity(ref);
    return isEvidenceEntity(entity) ? entity : undefined;
  };
  const supportOf = (ref: string) => {
    const evidence = evidenceOf(ref);
    return evidence?.kind === 'other_evidence' ? evidence : undefined;
  };
  const referencesFrom = (ref: string) =>
    graph.outgoing(ref).filter(({ kind }) => kind === 'references');
  const outgoing = referencesFrom(entityId);
  const stepEvidence = evidenceOf(entityId);
  const supportLinks = [
    ...linkedEntities(
      graph.incoming(entityId).filter(({ kind }) => kind === 'references'),
      'sourceRef',
      supportOf,
    ),
    // A step can also point directly to a supporting document it relies on.
    ...linkedEntities(outgoing, 'targetRef', supportOf),
  ];
  const supportingEvidences = [
    ...Map.groupBy(supportLinks, ({ entity }) => entity).entries(),
  ].flatMap(([entity, links]) =>
    entity.id === entityId
      ? []
      : [
          {
            entity,
            edgeIds: links.flatMap(({ edgeIds }) => edgeIds),
            sources: linkedEntities(
              referencesFrom(entity.id),
              'targetRef',
              (id) => roleOf(id, 'context', 'third_party'),
            ),
          },
        ],
  );
  const referencedEvidenceRoles = linkedEntities(outgoing, 'targetRef', (id) =>
    roleOf(id, 'evidence'),
  ).map((link) => ({
    ...link,
    providers: linkedEntities(
      graph
        .incoming(link.entity.id)
        .filter(({ kind }) => kind === 'plays_role'),
      'sourceRef',
      (id) => roleOf(id, 'context') ?? evidenceOf(id),
    ),
  }));
  const thirdPartyCollaborations: StepSupportingContext['thirdPartyCollaborations'][number][] =
    [];
  const domainRoles = new Map<RoleEntityAST, Set<string>>();
  for (const evidence of [
    stepEvidence,
    ...supportingEvidences.map(({ entity }) => entity),
  ]) {
    if (!evidence) continue;
    const references =
      evidence.id === entityId ? outgoing : referencesFrom(evidence.id);
    const byRole = Map.groupBy(references, ({ targetRef }) => targetRef);
    const sources = Map.groupBy(
      (evidence.attributes ?? []).flatMap(({ source }) =>
        source?.kind === 'capability-output' ? [source] : [],
      ),
      ({ roleRef }) => roleRef,
    );
    const callbacks = new Set(evidence.callbackRoleRefs);
    for (const id of new Set([...sources.keys(), ...callbacks])) {
      const role = roleOf(id, 'third_party');
      if (!role) continue;
      const operations = new Set(
        sources.get(id)?.map(({ operation }) => operation),
      );
      thirdPartyCollaborations.push({
        entity: role,
        evidence,
        operations: (role.capabilities ?? []).filter(({ name }) =>
          operations.has(name),
        ),
        callback: callbacks.has(id),
        edgeIds: byRole.get(id)?.map(({ id }) => id) ?? [],
      });
    }
    for (const id of new Set([...byRole.keys(), ...sources.keys()])) {
      const role = roleOf(id, 'domain');
      if (!role) continue;
      const edges = domainRoles.get(role) ?? new Set<string>();
      for (const edge of byRole.get(id) ?? []) edges.add(edge.id);
      domainRoles.set(role, edges);
    }
  }
  return {
    supportingEvidences,
    referencedEvidenceRoles,
    playedEvidenceRoles: graph.playedEvidenceRolesOf(entityId),
    thirdPartyCollaborations,
    domainRoleDependencies: [...domainRoles].map(([entity, ids]) => ({
      entity,
      edgeIds: [...ids],
    })),
  };
}
