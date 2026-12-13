import type { DeliveryContract } from '../openapi/contractBuilder.js';
import {
  deriveContextMapGraph,
  orderContractContexts,
  type DomainGraph,
  type OrderedContractContext,
} from '@evidence/model-core';
import {
  isContextEntity,
  isParticipantEntity,
  rootedAggregateRefs,
} from '@evidence/schema';

export interface DeliveryDomainResourceMeta {
  readonly entityRef: string;
  readonly label: string;
  readonly entityKind: 'party' | 'thing';
  /** The same-context aggregate parent, if one is modeled. */
  readonly parentEntityRef: string | null;
  /** Same-context references to resources in a different aggregate. */
  readonly relatedEntityRefs: readonly string[];
}

export interface DeliveryDomainContextMeta {
  readonly contextId: string;
  readonly label: string;
  readonly resources: readonly DeliveryDomainResourceMeta[];
}

export interface DeliveryContractFlowMeta extends OrderedContractContext {
  readonly preContractContextIds: readonly string[];
}

export function projectDomainContexts(
  graph: DomainGraph,
): DeliveryDomainContextMeta[] {
  return graph
    .entities()
    .filter(isContextEntity)
    .filter(({ kind }) => kind === 'domain')
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((context) => {
      const hierarchy = graph.domainHierarchyOf(context);
      const rooted = rootedAggregateRefs(hierarchy);
      const resources = graph
        .entitiesInContext(context.id)
        .filter(isParticipantEntity)
        .sort((a, b) => a.id.localeCompare(b.id))
        .map(({ id, kind, label }) => {
          const root = rooted.get(id)?.rootRef;
          const parents = hierarchy.parents.get(id);
          const related = new Set<string>();
          if (root !== undefined) {
            for (const edge of graph.outgoing(id)) {
              if (edge.kind !== 'references') continue;
              const targetRoot = rooted.get(edge.targetRef)?.rootRef;
              if (targetRoot !== undefined && targetRoot !== root)
                related.add(edge.targetRef);
            }
          }
          return {
            entityRef: id,
            label,
            entityKind: kind,
            parentEntityRef:
              parents?.size === 1
                ? (parents.values().next().value ?? null)
                : null,
            relatedEntityRefs: [...related].sort(),
          };
        });
      return { contextId: context.id, label: context.label, resources };
    });
}

export function projectContractFlows(
  graph: DomainGraph,
): DeliveryContractFlowMeta[] {
  const contextMap = deriveContextMapGraph(graph);
  const channelsByContract = new Map<string, string[]>();
  for (const edge of contextMap.edges) {
    if (edge.kind !== 'channel') continue;
    // Context map edges point from the consuming contract to its signing channel.
    const channels = channelsByContract.get(edge.sourceRef) ?? [];
    channels.push(edge.targetRef);
    channelsByContract.set(edge.sourceRef, channels);
  }
  return orderContractContexts(graph, contextMap).map((flow) => ({
    ...flow,
    preContractContextIds: (
      channelsByContract.get(flow.contextId) ?? []
    ).sort(),
  }));
}

export interface DeliveryFuzzReadiness {
  readonly ready: boolean;
  readonly errorSchemaDeclared: boolean;
  readonly badRequestDeclared: boolean;
  readonly recommendedCommand: string;
}

export function fuzzReadinessOf(
  openapi: DeliveryContract,
): DeliveryFuzzReadiness {
  const errorSchemaDeclared = Object.hasOwn(
    openapi.components.schemas,
    'ProblemDetails',
  );
  const writes = Object.values(openapi.paths).flatMap(({ post }) => post ?? []);
  const badRequestDeclared =
    writes.length > 0 &&
    writes.every(
      ({ responses }) =>
        responses !== undefined && Object.hasOwn(responses, '400'),
    );
  return {
    ready: errorSchemaDeclared && badRequestDeclared,
    errorSchemaDeclared,
    badRequestDeclared,
    recommendedCommand:
      'uvx schemathesis run .evidence/delivery/release/openapi.json --url http://localhost:3000',
  };
}
