import type { DomainGraph } from '@evidence/model-core';
import {
  isContractEntity,
  isPartyRole,
  type EvidenceEntityAST,
  type RelationshipAST,
} from '@evidence/schema';
import {
  getNodeDescriptor,
  resolveEntityNodeType,
} from '../layout/nodeDescriptors.js';
import type { LayoutEdgeKind, ResponsibilityLink } from '../layout/types.js';
import type { LayoutTreeNode } from './layoutTree.js';

// Internal ids cannot collide with ids authored in a document.
export const relationshipEdgeId = (id: string) => `relationship:${id}`;
export const pairEdgeId = (request: string, result: string) =>
  `pair:${JSON.stringify([request, result])}`;

type CanvasRelationship = Pick<
  RelationshipAST,
  'id' | 'sourceRef' | 'targetRef' | 'label' | 'flowKind'
> & { kind: LayoutEdgeKind };

export const signingRoleIds = (
  graph: DomainGraph,
  contract: EvidenceEntityAST,
) =>
  [...new Set(contract.roleRefs)].filter((id) => {
    const role = graph.getEntity(id);
    return isPartyRole(role) && role.contextRef === contract.contextRef;
  });

export const canvasRelationships = (
  graph: DomainGraph,
): CanvasRelationship[] => [
  ...graph.relationships(),
  ...graph
    .entities()
    .filter(isContractEntity)
    .flatMap((contract) =>
      signingRoleIds(graph, contract).map((roleId) => ({
        id: `role_refs:${JSON.stringify([contract.id, roleId])}`,
        kind: 'role_refs' as const,
        sourceRef: contract.id,
        targetRef: roleId,
        label: '签约方',
      })),
    ),
];

export function collectResponsibilityLinks(
  graph: DomainGraph,
  nodes: ReadonlyMap<string, unknown>,
): ResponsibilityLink[] {
  const links: ResponsibilityLink[] = [];
  for (const entity of graph.entities()) {
    if (entity.category !== 'evidence') continue;
    if (entity.kind === 'contract') {
      for (const roleId of signingRoleIds(graph, entity)) {
        links.push({
          sourceRef: entity.id,
          roleId,
          kind: 'contract_party',
        });
      }
    }
    if (
      entity.responsibleRoleRef !== undefined &&
      nodes.has(entity.responsibleRoleRef)
    ) {
      links.push({
        sourceRef: entity.id,
        roleId: entity.responsibleRoleRef,
        kind: 'responsibility',
      });
    }
  }
  return links;
}

/** Construct a fresh compound tree without changing the document or indexes. */
export const buildLayoutTree = (
  graph: DomainGraph,
  collapsedPlaceholderIds?: ReadonlySet<string>,
): LayoutTreeNode => {
  const nodes = new Map<string, LayoutTreeNode>();
  for (const entity of graph.entities()) {
    const nodeType = resolveEntityNodeType(entity, {
      virtualCollapsed: collapsedPlaceholderIds?.has(entity.id) ?? false,
    });
    const descriptor = getNodeDescriptor(nodeType);
    nodes.set(entity.id, {
      id: entity.id,
      nodeType,
      ...descriptor.size,
      ...(descriptor.isContainer && { children: [] }),
    });
  }
  const root: LayoutTreeNode = {
    id: '__evidence_layout_root__',
    width: 0,
    height: 0,
    children: [],
    edges: [],
  };
  // The synthetic root is not a business node; its id must also be unique.
  while (nodes.has(root.id)) root.id += '_';
  for (const entity of graph.entities()) {
    const owner =
      entity.category !== 'context' && entity.contextRef
        ? nodes.get(entity.contextRef)
        : undefined;
    (owner?.children ?? root.children!).push(nodes.get(entity.id)!);
  }
  const addEdge = (id: string, source: string, target: string) => {
    // Invalid references are reported by schema validation; they must not
    // prevent the valid part of a draft from being drawn.
    if (!nodes.has(source) || !nodes.has(target)) return;
    root.edges!.push({ id, sourceId: source, targetId: target });
  };
  for (const relationship of canvasRelationships(graph)) {
    addEdge(
      relationshipEdgeId(relationship.id),
      relationship.sourceRef,
      relationship.targetRef,
    );
  }
  for (const pair of graph.fulfillmentPairs()) {
    for (const result of [...pair.confirmations, ...pair.proofs]) {
      addEdge(
        pairEdgeId(pair.request.id, result.id),
        pair.request.id,
        result.id,
      );
    }
  }
  return root;
};
