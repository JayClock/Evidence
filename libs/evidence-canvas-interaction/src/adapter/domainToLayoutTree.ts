import type { DomainGraph } from '@evidence-poc/evidence-model-core';
import {
  isContractEntity,
  isPartyRole,
  type EntityAST,
  type EvidenceEntityAST,
  type RelationshipAST,
} from '@evidence-poc/evidence-schema';
import type { CanvasViewMode, LayoutEdgeKind } from '../layout/types.js';
import { domainRuleDependencies } from '../overlay/domainRuleDependencies.js';
import type { LayoutTreeNode } from './layoutTree.js';

/** Match the card's density without measuring UI content. */
const measureNodeSize = (mode: CanvasViewMode, entity: EntityAST) => {
  if (
    mode === 'simplified' &&
    (entity.category === 'participant' ||
      (entity.category === 'role' && entity.kind !== 'evidence'))
  )
    return { width: 180, height: 54 };
  return {
    width: 220,
    height: mode === 'simplified' ? 82 : 156,
  };
};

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

/** Construct a fresh compound tree without changing the document or indexes. */
export const buildLayoutTree = (
  graph: DomainGraph,
  viewMode: CanvasViewMode = 'standard',
): LayoutTreeNode => {
  const nodes = new Map<string, LayoutTreeNode>();
  for (const entity of graph.entities()) {
    nodes.set(
      entity.id,
      entity.category === 'context'
        ? {
            id: entity.id,
            children: [],
            // Empty Contexts are still meaningful boundaries.
            width: 260,
            height: 84,
          }
        : { id: entity.id, ...measureNodeSize(viewMode, entity) },
    );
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
  root.architectureEdges = domainRuleDependencies(graph).map(
    ({ id, sourceRef, targetRef }) => ({
      id,
      sourceId: sourceRef,
      targetId: targetRef,
    }),
  );
  return root;
};
