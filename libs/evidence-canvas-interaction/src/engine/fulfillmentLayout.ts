import {
  orderContractContexts,
  stableTopologicalOrder,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import { isContractEntity } from '@evidence-poc/evidence-schema';
import {
  buildLayoutTree,
  signingRoleIds,
} from '../adapter/domainToLayoutTree.js';
import {
  isFulfillmentResultReference,
  localFulfillmentResultIds,
} from '../adapter/fulfillmentReferences.js';
import type { LayoutTreeNode } from '../adapter/layoutTree.js';
import { layoutTreeToGraph } from '../adapter/layoutTreeToGraph.js';
import {
  rect,
  rectBottom,
  rectCenter,
  rectRight,
  type Rect,
} from '../geometry.js';
import type { CanvasViewMode, DomainGraphLayout } from '../layout/types.js';
import { routeOrthogonalEdges } from './libavoidRouter.js';
import { getAvoidInstance } from './routerRuntime.js';

const GAP = 40;
const PAD = 24;
const HEADER = 60;
type Membership = { has(id: string): boolean };

/** Read prerequisites first, including when two requests share a result. */
function causalOrder(graph: DomainGraph) {
  const next = new Map(
    graph.entities().map(({ id }) => [id, new Set<string>()]),
  );
  for (const edge of graph.relationships()) {
    if (edge.kind === 'references' && next.has(edge.sourceRef))
      next.get(edge.targetRef)?.add(edge.sourceRef);
  }
  return new Map(
    stableTopologicalOrder(next, (a, b) => a.localeCompare(b)).map((id, i) => [
      id,
      i,
    ]),
  );
}

const placeRow = (
  cards: readonly LayoutTreeNode[],
  left: number,
  top: number,
) => {
  let x = left;
  let height = 0;
  for (const card of cards) {
    card.x = x;
    card.y = top;
    x += card.width + GAP;
    height = Math.max(height, card.height);
  }
  return rect(left, top, cards.length ? x - GAP - left : 0, height);
};

/** Place request rows first, then one column per successive shared result. */
function placeFulfillmentRows(
  remaining: Map<string, LayoutTreeNode>,
  graph: DomainGraph,
  left: number,
) {
  const rows = new Map<string, LayoutTreeNode[]>();
  const owners = new Map<string, LayoutTreeNode[]>();
  for (const request of remaining.values()) {
    const pair = graph.fulfillmentPair(request.id);
    if (!pair) continue;
    rows.set(request.id, [request]);
    for (const id of localFulfillmentResultIds(graph, pair)) {
      const requests = owners.get(id);
      if (requests) requests.push(request);
      else owners.set(id, [request]);
    }
  }

  if (!rows.size) return { right: 0, bottom: HEADER };
  const members = new Map<string, LayoutTreeNode>();
  const shared: LayoutTreeNode[] = [];
  // The remaining cards are in causal order, independent of model file order.
  for (const [id, card] of remaining) {
    const requests = owners.get(id);
    if (requests?.length === 1) rows.get(requests[0]!.id)!.push(card);
    else if (requests) shared.push(card);
    else if (!rows.has(id)) continue;
    members.set(id, card);
    remaining.delete(id);
  }

  let right = left;
  let bottom = HEADER;
  for (const row of rows.values()) {
    const box = placeRow(row, left, bottom);
    right = Math.max(right, rectRight(box));
    bottom = rectBottom(box) + GAP;
  }

  const depth = new Map<string, number>();
  const columns: { card: LayoutTreeNode; parents: LayoutTreeNode[] }[][] = [];
  for (const card of shared) {
    const parents = new Set<LayoutTreeNode>();
    let column = 0;
    for (const edge of graph.outgoing(card.id)) {
      const parent = members.get(edge.targetRef);
      if (!parent || !isFulfillmentResultReference(graph, edge)) continue;
      const parentDepth = depth.get(parent.id);
      // In cyclic drafts, use only already ordered predecessors.
      if (parent.y === undefined && parentDepth === undefined) continue;
      parents.add(parent);
      if (parentDepth !== undefined) column = Math.max(column, parentDepth + 1);
    }
    depth.set(card.id, column);
    (columns[column] ??= []).push({
      card,
      parents: parents.size ? [...parents] : owners.get(card.id)!,
    });
  }
  for (const column of columns) {
    const x = right + GAP;
    let nextY = HEADER;
    const targets = column
      .map(({ card, parents }) => {
        const sum = parents.reduce(
          (y, parent) => y + parent.y! + parent.height / 2,
          0,
        );
        return { card, y: sum / parents.length - card.height / 2 };
      })
      .sort((a, b) => a.y - b.y);
    for (const { card, y } of targets) {
      card.x = x;
      card.y = Math.max(y, nextY);
      nextY = card.y + card.height + GAP;
      right = Math.max(right, x + card.width);
    }
    bottom = Math.max(bottom, nextY);
  }
  return { right, bottom };
}

/** Place one context's contents in local coordinates. */
function placeContents(
  container: LayoutTreeNode,
  graph: DomainGraph,
  rank: ReadonlyMap<string, number>,
  placeholders?: Membership,
) {
  const context = graph.getEntity(container.id);
  const cards = (container.children ?? [])
    .filter((n) => !n.children)
    .sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
  const remaining = new Map(cards.map((card) => [card.id, card]));
  const take = (id: string) => {
    const card = remaining.get(id);
    remaining.delete(id);
    return card ? [card] : [];
  };
  const boundary = {
    left: [] as LayoutTreeNode[],
    right: [] as LayoutTreeNode[],
    bottom: [] as LayoutTreeNode[],
  };
  if (context?.kind === 'contract')
    for (const card of cards) {
      const role = graph.getEntity(card.id)!;
      if (role.category !== 'role' || role.kind === 'party') continue;
      // A collapsed provider delivering to a local evidence socket sits above it.
      const aboveSocket =
        placeholders?.has(role.id) &&
        graph
          .outgoing(role.id)
          .some(
            (edge) =>
              edge.kind === 'plays_role' &&
              graph.getEntity(edge.targetRef)?.kind === 'evidence',
          );
      const side =
        role.kind === 'evidence' || aboveSocket
          ? 'left'
          : role.kind === 'context'
            ? 'right'
            : 'bottom';
      boundary[side].push(...take(role.id));
      card.straddlesBoundary = true;
    }
  boundary.left.sort(
    (a, b) =>
      Number(!!placeholders?.has(b.id)) - Number(!!placeholders?.has(a.id)),
  );
  const halfWidth = (nodes: LayoutTreeNode[]) =>
    Math.max(0, ...nodes.map((n) => n.width / 2));
  const left = PAD + halfWidth(boundary.left);
  let right = left;
  let bottom = HEADER;
  // Stack each agreement between its signatories, to the left of its requests.
  const agreements = cards
    .map((n) => graph.getEntity(n.id))
    .filter(isContractEntity);
  for (const contract of agreements) {
    const signers = signingRoleIds(graph, contract).flatMap(take);
    const column = [
      ...signers.slice(0, 1),
      ...take(contract.id),
      ...signers.slice(1),
    ];
    const columnWidth = Math.max(...column.map((n) => n.width));
    for (const card of column) {
      card.x = left + (columnWidth - card.width) / 2;
      card.y = bottom;
      bottom += card.height + GAP;
      right = Math.max(right, left + card.width);
    }
  }
  const rows = placeFulfillmentRows(
    remaining,
    graph,
    agreements.length ? right + GAP : left,
  );
  right = Math.max(right, rows.right);
  bottom = Math.max(bottom, rows.bottom);
  if (context?.kind === 'pre_contract') {
    for (const { rfp, proposals } of graph.preContractPairs()) {
      if (!remaining.has(rfp.id)) continue;
      const members = [
        ...take(rfp.id),
        ...[...proposals]
          .sort((a, b) => a.id.localeCompare(b.id))
          .flatMap((p) => take(p.id)),
      ];
      const row = placeRow(members, left, bottom);
      right = Math.max(right, rectRight(row));
      bottom = rectBottom(row) + GAP;
    }
  }
  const loose = [...remaining.values()];
  for (let i = 0; i < loose.length; i += 3) {
    const row = placeRow(loose.slice(i, i + 3), left, bottom);
    right = Math.max(right, rectRight(row));
    bottom = rectBottom(row) + GAP;
  }
  const bottomRow = placeRow(boundary.bottom, left, 0);
  container.width = Math.max(
    260,
    Math.max(right, rectRight(bottomRow)) + PAD + halfWidth(boundary.right),
  );
  for (const side of ['left', 'right'] as const) {
    let y = HEADER;
    for (const card of boundary[side]) {
      card.x = (side === 'right' ? container.width : 0) - card.width / 2;
      card.y = y;
      y += card.height + GAP;
    }
    bottom = Math.max(bottom, y);
  }
  container.height = Math.max(96, bottom + bottomRow.height / 2);
  for (const card of boundary.bottom)
    card.y = container.height - card.height / 2;
  return {
    leftOverhang: halfWidth(boundary.left),
    rightOverhang: halfWidth(boundary.right),
    bottomOverhang: bottomRow.height / 2,
  };
}

export const computeFulfillmentLayout = (
  graph: DomainGraph,
  viewMode: CanvasViewMode = 'simplified',
  boundaryNodes?: Membership,
): DomainGraphLayout => {
  getAvoidInstance();
  const root = buildLayoutTree(graph, viewMode);
  const contexts: LayoutTreeNode[] = [];
  const collect = (node: LayoutTreeNode) => {
    for (const child of node.children ?? [])
      if (child.children) {
        contexts.push(child);
        collect(child);
      }
  };
  collect(root);
  const rank = causalOrder(graph);
  const parties = (root.children ?? [])
    .filter((n) => {
      const entity = graph.getEntity(n.id)!;
      return entity.category === 'participant' && entity.kind === 'party';
    })
    .sort((a, b) => a.id.localeCompare(b.id));
  const partyIds = new Set(parties.map((n) => n.id));
  // Orphan cards in a partial draft use the same rows and routes.
  const loose: LayoutTreeNode = {
    id: root.id,
    width: 0,
    height: 0,
    children: root.children!.filter((n) => !n.children && !partyIds.has(n.id)),
  };
  const panels = new Map(
    [...contexts, loose].map((n) => [
      n.id,
      placeContents(n, graph, rank, boundaryNodes),
    ]),
  );
  const boxes = new Map<string, Rect>();
  const cardIds = new Set<string>();
  let boardRight = GAP;
  let y =
    GAP +
    (parties.length ? Math.max(...parties.map((n) => n.height)) + GAP : 0);
  const placeBand = (items: LayoutTreeNode[]) => {
    let right = GAP;
    let bottom = y;
    for (const item of items) {
      const panel = panels.get(item.id)!;
      const x = right + panel.leftOverhang;
      if (item !== loose)
        boxes.set(item.id, rect(x, y, item.width, item.height));
      for (const card of item.children ?? [])
        if (!card.children) {
          const box = rect(x + card.x!, y + card.y!, card.width, card.height);
          boxes.set(card.id, box);
          cardIds.add(card.id);
          if (item === loose) Object.assign(card, { x: box.x, y: box.y });
        }
      right = x + item.width + panel.rightOverhang + GAP;
      bottom = Math.max(bottom, y + item.height + panel.bottomOverhang);
    }
    boardRight = Math.max(boardRight, right);
    if (items.length) y = bottom + GAP;
  };
  const contracts = orderContractContexts(graph);
  const reviewOrder = new Map(
    contracts.map(({ contextId }, i) => [contextId, i]),
  );
  const providers = new Map(
    contracts.map((c) => [c.contextId, new Set<string>()]),
  );
  // Two contracts can cite one another's evidence. The explicit contract
  // playing a consumer's context role establishes which is the provider.
  for (const edge of graph.relationships()) {
    const role = graph.getEntity(edge.targetRef);
    if (
      edge.kind === 'plays_role' &&
      providers.has(edge.sourceRef) &&
      role?.category === 'role' &&
      role.kind === 'context'
    )
      providers.get(role.contextRef)?.add(edge.sourceRef);
  }
  const contextOrder = new Map(
    stableTopologicalOrder(
      providers,
      (a, b) => reviewOrder.get(a)! - reviewOrder.get(b)!,
    ).map((id, i) => [id, i]),
  );
  const byOrder = (a: LayoutTreeNode, b: LayoutTreeNode) =>
    (contextOrder.get(a.id) ?? -1) - (contextOrder.get(b.id) ?? -1) ||
    a.id.localeCompare(b.id);
  contexts.sort(byOrder);
  placeBand(contexts.filter((c) => graph.getEntity(c.id)!.kind !== 'domain'));
  placeBand(contexts.filter((c) => graph.getEntity(c.id)!.kind === 'domain'));
  if (loose.children!.length) placeBand([loose]);

  // Keep signers aligned with their agreements even when they also play channel roles.
  const signerSlots = new Map(
    contracts.flatMap(({ contextId }) => {
      const contract = graph.rootContractOf(contextId);
      return contract
        ? signingRoleIds(graph, contract).map(
            (id, index) => [id, index] as const,
          )
        : [];
    }),
  );
  const partySlots = parties
    .map((card, i) => {
      const roles = graph
        .outgoing(card.id)
        .filter((e) => e.kind === 'plays_role' && boxes.has(e.targetRef))
        .map((e) => e.targetRef)
        .sort();
      const signingRoles = roles.filter((id) => signerSlots.has(id));
      const alignedRoles = signingRoles.length ? signingRoles : roles;
      const centers = alignedRoles.map((id) => rectCenter(boxes.get(id)!).x);
      const targetX = centers.length
        ? centers.reduce((a, b) => a + b, 0) / centers.length
        : GAP + card.width / 2;
      const [firstSigner] = signingRoles;
      const slot =
        firstSigner === undefined ? i : (signerSlots.get(firstSigner) ?? i);
      return { card, x: targetX - card.width / 2, band: slot % 2 };
    })
    .sort((a, b) => a.x - b.x || a.card.id.localeCompare(b.card.id));
  const bandEnds = [GAP, GAP];
  let boardBottom = y;
  for (const { card, x, band } of partySlots) {
    card.x = Math.max(bandEnds[band]!, x);
    card.y = band === 0 ? GAP : y;
    const box = rect(card.x, card.y, card.width, card.height);
    boxes.set(card.id, box);
    cardIds.add(card.id);
    bandEnds[band] = rectRight(box) + GAP;
    boardRight = Math.max(boardRight, bandEnds[band]!);
    boardBottom = Math.max(boardBottom, rectBottom(box) + GAP);
  }
  // Keep semantic nesting (scope, collapse, React Flow parentId) even though
  // the pre-contract frame is visually to the left of its parent contract.
  for (const item of contexts) {
    const box = boxes.get(item.id)!;
    const entity = graph.getEntity(item.id)!;
    const parent =
      entity.category === 'context' &&
      entity.parentContextRef &&
      graph.getEntity(entity.parentContextRef)?.category === 'context'
        ? boxes.get(entity.parentContextRef)
        : undefined;
    item.x = box.x - (parent?.x ?? 0);
    item.y = box.y - (parent?.y ?? 0);
  }
  root.width = Math.max(260, boardRight);
  root.height = Math.max(160, boardBottom);
  const business = root.edges ?? [];
  const architecture = root.architectureEdges ?? [];
  const routes = routeOrthogonalEdges({
    boxes,
    cards: cardIds,
    topControls: boundaryNodes,
    edges: [
      ...business.map((edge) => ({ ...edge, required: true })),
      ...architecture.map((edge) => ({ ...edge, required: false })),
    ],
  });
  for (const edge of [...business, ...architecture])
    edge.points = routes.get(edge.id);
  return layoutTreeToGraph(root, graph);
};
