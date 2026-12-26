import {
  createDomainGraph,
  type DomainGraph,
  isChannelEvidence,
  signingContextsOf,
} from '@evidence/model-core';
import {
  isContractContext,
  isPreContractContext,
  isFulfillmentRequest,
  type EntityAST,
  type RelationshipAST,
  type RoleEntityAST,
} from '@evidence/schema';

export interface CollapsedProjectionInput {
  readonly graph: DomainGraph;
  readonly collapsedContextIds: ReadonlySet<string>;
}

export interface CollapsedContextSummary {
  readonly contextId: string;
  readonly label: string;
  readonly requestCount: number;
  readonly negotiationCount?: number;
}

export interface CollapsedEdgeOrigins {
  readonly relationshipIds: readonly string[];
  readonly hiddenEntityRefs: readonly string[];
}

export interface CollapsedContextProjection {
  /** Transient input for layout and highlighting. Editing always uses the session graph. */
  readonly graph: DomainGraph;
  /** Only generated nodes, not existing context roles used as representatives. */
  readonly collapsedPlaceholderIds: ReadonlySet<string>;
  readonly placeholders: ReadonlyMap<
    string,
    readonly CollapsedContextSummary[]
  >;
  readonly hiddenOwners: ReadonlyMap<string, string>;
  readonly edgeOrigins: ReadonlyMap<string, CollapsedEdgeOrigins>;
}

const ownerOf = (entity: EntityAST) =>
  entity.category === 'context' ? entity.id : entity.contextRef;

export function collapseContextProjection({
  graph,
  collapsedContextIds,
}: CollapsedProjectionInput): CollapsedContextProjection {
  const collapsedPlaceholderIds = new Set<string>();
  const placeholders = new Map<string, CollapsedContextSummary[]>();
  const hiddenOwners = new Map<string, string>();
  const edgeOrigins = new Map<string, CollapsedEdgeOrigins>();
  const summaries = new Map<string, CollapsedContextSummary>();
  for (const id of [...collapsedContextIds].sort()) {
    const context = graph.getEntity(id);
    if (!isPreContractContext(context) && !isContractContext(context)) continue;
    summaries.set(id, {
      contextId: id,
      label: context.label,
      ...(isPreContractContext(context) && {
        negotiationCount: graph.negotiationRounds(id).length,
      }),
      requestCount: graph.entitiesInContext(id).filter(isFulfillmentRequest)
        .length,
    });
    hiddenOwners.set(id, id);
    for (const member of graph.entitiesInContext(id))
      hiddenOwners.set(member.id, id);
  }
  if (!summaries.size)
    return {
      graph,
      collapsedPlaceholderIds,
      placeholders,
      hiddenOwners,
      edgeOrigins,
    };

  const virtualRoles = new Map<string, RoleEntityAST>();
  const represented = new Set<string>();
  const mark = (roleId: string, summary: CollapsedContextSummary) => {
    const contexts = placeholders.get(roleId) ?? [];
    contexts.push(summary);
    placeholders.set(roleId, contexts);
    represented.add(summary.contextId);
  };
  const boundRoles = new Map<string, RoleEntityAST[]>();
  const entry = graph.document.manifest.entryContextRefs.find(
    (id) => !hiddenOwners.has(id) && isContractContext(graph.getEntity(id)),
  );
  for (const summary of summaries.values()) {
    const roles = graph
      .outgoing(summary.contextId)
      .flatMap((edge) => {
        const role = graph.getEntity(edge.targetRef);
        return edge.kind === 'plays_role' &&
          role?.category === 'role' &&
          role.kind === 'context' &&
          !hiddenOwners.has(role.id)
          ? [role]
          : [];
      })
      .sort((a, b) => a.id.localeCompare(b.id));
    boundRoles.set(summary.contextId, roles);
    for (const role of roles) mark(role.id, summary);
  }

  const placeholderFor = (contextId: string, peer?: EntityAST): string => {
    const roles = boundRoles.get(contextId)!;
    const owner = peer && ownerOf(peer);
    const context = owner ? graph.getEntity(owner) : undefined;
    const consumer =
      owner &&
      !hiddenOwners.has(owner) &&
      context?.category === 'context' &&
      (context.kind === 'contract' || context.kind === 'pre_contract')
        ? owner
        : undefined;
    const local = consumer
      ? roles.filter((role) => role.contextRef === consumer)
      : roles;
    // A contract may play several roles in the same consumer. Prefer the one already linked to this socket or evidence.
    const linked =
      peer && local.find((role) => graph.relatedIds(role.id).includes(peer.id));
    const existing = linked ?? local[0];
    if (existing) return existing.id;

    // A shared channel has one independent card, even when it signs several contracts.
    const host = isPreContractContext(graph.getEntity(contextId))
      ? undefined
      : (consumer ?? entry);
    const id = `__collapsed_ctx:${host ?? ''}:${contextId}`;
    if (!virtualRoles.has(id)) {
      const summary = summaries.get(contextId)!;
      // With no visible consumer, the missing owner places the summary at the canvas root.
      virtualRoles.set(id, {
        type: 'entity',
        category: 'role',
        kind: 'context',
        id,
        key: graph.getEntity(contextId)!.key,
        name: graph.getEntity(contextId)!.name,
        label: summary.label,
        contextRef: host ?? contextId,
      });
      collapsedPlaceholderIds.add(id);
      mark(id, summary);
    }
    return id;
  };

  type EdgeGroup = {
    sourceRef: string;
    targetRef: string;
    originals: RelationshipAST[];
    hidden: Set<string>;
  };
  const groups = new Map<string, EdgeGroup>();
  for (const edge of graph.relationships()) {
    const sourceOwner = hiddenOwners.get(edge.sourceRef);
    const targetOwner = hiddenOwners.get(edge.targetRef);
    if (sourceOwner && sourceOwner === targetOwner) continue;
    const source = graph.getEntity(edge.sourceRef);
    const target = graph.getEntity(edge.targetRef);
    if (!source || !target) continue;
    if (
      (sourceOwner || targetOwner) &&
      edge.kind === 'plays_role' &&
      !(target.category === 'role' && target.kind === 'evidence')
    )
      continue;
    const sourceRef = sourceOwner
      ? placeholderFor(sourceOwner, target)
      : source.id;
    const targetRef = targetOwner
      ? placeholderFor(
          targetOwner,
          signingContextsOf(edge, graph.getEntity) ? undefined : source,
        )
      : target.id;
    if (sourceRef === targetRef) continue;
    const key = [
      edge.kind,
      edge.flowKind ?? 'primary',
      edge.terminalRemedyKind ?? '',
      sourceRef,
      targetRef,
    ].join('|');
    const group = groups.get(key) ?? {
      sourceRef,
      targetRef,
      originals: [],
      hidden: new Set<string>(),
    };
    group.originals.push(edge);
    if (sourceOwner) group.hidden.add(source.id);
    if (targetOwner) group.hidden.add(target.id);
    groups.set(key, group);
  }
  for (const id of summaries.keys())
    if (!represented.has(id)) placeholderFor(id);

  const relationships: RelationshipAST[] = [];
  for (const [key, group] of groups) {
    if (!group.hidden.size) {
      relationships.push(...group.originals);
      continue;
    }
    const id = `__collapsed_edge:${key}`;
    const first = group.originals[0]!;
    relationships.push({
      type: 'relationship',
      id,
      kind: first.kind,
      flowKind: first.flowKind ?? 'primary',
      terminalRemedyKind: first.terminalRemedyKind,
      sourceRef: group.sourceRef,
      targetRef: group.targetRef,
      label: group.originals.every(
        (edge) =>
          isChannelEvidence(graph.getEntity(edge.sourceRef)) &&
          graph.classifyRelationshipSemantic(edge) === 'subjectMatter',
      )
        ? '标的物'
        : first.kind === 'signs'
          ? '签约创建'
          : first.kind === 'references'
            ? '引用'
            : '扮演',
    });
    edgeOrigins.set(id, {
      relationshipIds: group.originals.map((edge) => edge.id).sort(),
      hiddenEntityRefs: [...group.hidden].sort(),
    });
  }
  const projected = createDomainGraph({
    ...graph.document,
    entities: [
      ...graph.entities().filter((entity) => !hiddenOwners.has(entity.id)),
      ...virtualRoles.values(),
    ],
    relationships,
    rules: graph
      .rules()
      .filter((rule) => !hiddenOwners.has(rule.contextRef ?? '')),
  });
  return {
    graph: projected,
    collapsedPlaceholderIds,
    placeholders,
    hiddenOwners,
    edgeOrigins,
  };
}
