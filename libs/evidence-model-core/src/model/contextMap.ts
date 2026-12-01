import {
  isAllowedPlaysRoleEndpoints,
  isAttributeSourceReference,
  isContextEntity,
  isContractContext,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  type ContextEntityAST,
} from '@evidence-poc/evidence-schema';
import type { DomainGraph } from './graph.js';
import { stableTopologicalOrder } from './topologicalOrder.js';

export const CONTEXT_MAP_LINK_LABELS = {
  capability: '能力供给',
  evidence: '凭证依赖',
  domain: '领域依赖',
  channel: '签约渠道',
} as const;

type LinkKind = keyof typeof CONTEXT_MAP_LINK_LABELS;
type ContextLink = {
  id: string;
  kind: LinkKind;
  sourceRef: string;
  targetRef: string;
  origins: Set<string>;
  sockets: Set<string>;
};

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Consumer → provider. Keep the evidence IDs needed to inspect every assertion. */
export function deriveContextMapGraph(graph: DomainGraph) {
  const contexts = graph
    .entities()
    .filter(isContextEntity)
    .sort((a, b) => compare(a.id, b.id));
  const contextIds = new Set(contexts.map(({ id }) => id));
  const links = new Map<string, ContextLink>();
  const add = (
    kind: LinkKind,
    sourceRef: string | undefined,
    targetRef: string | undefined,
    origins: string[],
    socket?: string,
  ) => {
    if (
      !sourceRef ||
      !targetRef ||
      sourceRef === targetRef ||
      !contextIds.has(sourceRef) ||
      !contextIds.has(targetRef)
    )
      return;
    const id = `${sourceRef}:${targetRef}:${kind}`;
    let edge = links.get(id);
    if (!edge) {
      edge = {
        id,
        kind,
        sourceRef,
        targetRef,
        origins: new Set(),
        sockets: new Set(),
      };
      links.set(id, edge);
    }
    for (const origin of origins) edge.origins.add(origin);
    if (socket) edge.sockets.add(socket);
  };
  const contextOf = (ref: string): ContextEntityAST | undefined => {
    const entity = graph.getEntity(ref);
    if (isContextEntity(entity)) return entity;
    const context =
      entity && 'contextRef' in entity && entity.contextRef
        ? graph.getEntity(entity.contextRef)
        : undefined;
    return isContextEntity(context) ? context : undefined;
  };
  const classify = (context: ContextEntityAST | undefined): LinkKind =>
    context?.kind === 'domain'
      ? 'domain'
      : context?.kind === 'pre_contract'
        ? 'channel'
        : 'evidence';

  for (const relationship of graph.relationships()) {
    const source = contextOf(relationship.sourceRef);
    const target = graph.getEntity(relationship.targetRef);
    if (relationship.kind === 'references') {
      const owner = contextOf(relationship.targetRef);
      add(classify(owner), source?.id, owner?.id, [relationship.id]);
      if (
        target?.category === 'role' &&
        target.kind === 'domain' &&
        source?.id === target.contextRef
      ) {
        for (const binding of graph.incoming(target.id)) {
          const player = graph.getEntity(binding.sourceRef);
          if (
            binding.kind === 'plays_role' &&
            player &&
            isAllowedPlaysRoleEndpoints(player, target)
          )
            add('domain', source.id, contextOf(player.id)?.id, [
              relationship.id,
              binding.id,
            ]);
        }
      }
    } else if (
      target?.category === 'role' &&
      target.kind === 'context' &&
      isContractContext(graph.getEntity(relationship.sourceRef))
    ) {
      add('capability', target.contextRef, relationship.sourceRef, [
        relationship.id,
      ]);
    }
  }
  for (const entity of graph.entities()) {
    for (const field of entity.attributes ?? []) {
      if (!isAttributeSourceReference(field.source)) continue;
      const target = contextOf(field.source.entityRef);
      add(classify(target), contextOf(entity.id)?.id, target?.id, [
        `${entity.id}#${field.name}`,
      ]);
    }
  }
  for (const rule of graph.rules()) {
    for (const binding of Object.values(rule.bindings)) {
      if (!('ref' in binding)) continue;
      const target = contextOf(binding.ref);
      add(classify(target), rule.contextRef, target?.id, [rule.id]);
    }
  }

  const clusters = contexts.map((context) => {
    if (context.kind === 'pre_contract')
      add('channel', context.parentContextRef, context.id, [context.id]);
    const members = graph.entitiesInContext(context.id);
    const root = graph.rootContractOf(context.id);
    const sockets = graph
      .socketRolesInContext(context.id)
      .map((socket) => {
        const { id, label } = socket;
        const inbound = graph.incoming(id);
        const consumers = inbound.filter(
          (edge) =>
            edge.kind === 'references' &&
            contextOf(edge.sourceRef)?.id === context.id,
        );
        const consumerRefs = consumers.map(({ id }) => id);
        const providers = new Set<string>();
        const placeholders = new Set<string>();
        for (const edge of inbound) {
          const provider = graph.getEntity(edge.sourceRef);
          if (
            edge.kind !== 'plays_role' ||
            !provider ||
            !isAllowedPlaysRoleEndpoints(provider, socket)
          )
            continue;
          if (provider.category === 'evidence') {
            providers.add(provider.id);
            add(
              'capability',
              context.id,
              provider.contextRef,
              [edge.id, ...consumerRefs],
              id,
            );
          } else if (provider.category === 'role') {
            placeholders.add(provider.id);
            for (const binding of graph.incoming(provider.id)) {
              if (
                binding.kind === 'plays_role' &&
                isContractContext(graph.getEntity(binding.sourceRef))
              )
                add(
                  'capability',
                  context.id,
                  binding.sourceRef,
                  [binding.id, edge.id, ...consumerRefs],
                  id,
                );
            }
          }
        }
        return {
          id,
          label,
          providerRefs: [...providers].sort(compare),
          placeholderContextRoleRefs: [...placeholders].sort(compare),
        };
      })
      .sort((a, b) => compare(a.id, b.id));
    const requests = members.filter(isFulfillmentRequest);
    return {
      id: context.id,
      label: context.label,
      kind: context.kind,
      rootRef: root?.id,
      partyLabels: (root?.roleRefs ?? []).flatMap(
        (ref) => graph.getEntity(ref)?.label ?? [],
      ),
      counts: {
        requests: requests.length,
        confirmations: members.filter(isFulfillmentConfirmation).length,
        pairs: requests.filter(({ id }) => {
          const pair = graph.fulfillmentPair(id);
          return (
            pair &&
            pair.confirmations.length + pair.confirmationRoles.length > 0
          );
        }).length,
        remedies: requests.reduce(
          (n, { id }) =>
            n +
            graph
              .breachOutcomesOf(id)
              .filter((branch) => branch.kind === 'terminal_escalation').length,
          0,
        ),
        subjects: members.filter(
          (entity) =>
            entity.category === 'participant' && entity.kind === 'thing',
        ).length,
        rules: graph.rulesInContext(context.id).length,
      },
      sockets,
    };
  });
  return {
    clusters,
    edges: [...links.values()]
      .sort((a, b) => compare(a.id, b.id))
      .map(({ origins, sockets, ...edge }) => ({
        ...edge,
        originRefs: [...origins].sort(compare),
        socketRefs: [...sockets].sort(compare),
      })),
  };
}

export type ContextMapGraph = ReturnType<typeof deriveContextMapGraph>;

export const isContractDependency = (
  graph: DomainGraph,
  edge: ContextMapGraph['edges'][number],
): boolean =>
  (edge.kind === 'capability' || edge.kind === 'evidence') &&
  isContractContext(graph.getEntity(edge.sourceRef)) &&
  isContractContext(graph.getEntity(edge.targetRef));

export interface OrderedContractContext {
  readonly contextId: string;
  readonly contractRef: string | null;
  readonly label: string;
  readonly isEntry: boolean;
  readonly dependsOnContextIds: readonly string[];
}

/** Business review starts with the consuming contract and then visits its providers. */
export function orderContractContexts(
  graph: DomainGraph,
): readonly OrderedContractContext[] {
  const contracts = graph.entities().filter(isContractContext);
  const providers = new Map(contracts.map(({ id }) => [id, new Set<string>()]));
  if (contracts.length > 1) {
    for (const edge of deriveContextMapGraph(graph).edges)
      if (isContractDependency(graph, edge))
        providers.get(edge.sourceRef)!.add(edge.targetRef);
  }

  const entries = new Set(graph.document.manifest.entryContextRefs);
  const ordered = stableTopologicalOrder(
    providers,
    (a, b) => Number(entries.has(b)) - Number(entries.has(a)) || compare(a, b),
  );
  return ordered.map((contextId) => ({
    contextId,
    contractRef: graph.rootContractOf(contextId)?.id ?? null,
    label: graph.getEntity(contextId)!.label,
    isEntry: entries.has(contextId),
    dependsOnContextIds: [...providers.get(contextId)!].sort(compare),
  }));
}
