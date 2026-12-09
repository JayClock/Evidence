import { stableTopologicalOrder, type DomainGraph } from '@evidence/model-core';
import { isContractEntity } from '@evidence/schema';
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
import { rect, rectBottom, rectRight, type Rect } from '../geometry.js';
import type { CanvasViewMode, DomainGraphLayout } from '../layout/types.js';
import type { CollapsedContextProjection } from './collapseContextProjection.js';
import { routeOrthogonalEdges } from './libavoidRouter.js';
import { getAvoidInstance } from './routerRuntime.js';
import { layoutFreeRects, type FreeLayoutEdge } from './webcolaFreeLayout.js';

const GAP = 40;
// Also clears the router's 36 px of top controls plus two 12 px buffers.
const MACRO_GAP = 64;
const PAD = 24;
const HEADER = 60;
type LayoutProjection = Pick<
  CollapsedContextProjection,
  'collapsedPlaceholderIds' | 'placeholders'
>;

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
  placeholders?: LayoutProjection['placeholders'],
) {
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
  if (
    container.nodeType === 'context.contract' ||
    container.nodeType === 'context.pre_contract'
  )
    for (const card of cards) {
      const contextRole =
        card.nodeType === 'role.context' ||
        card.nodeType === 'virtual.collapsed_context';
      const evidenceRole = card.nodeType === 'role.evidence';
      if (
        !contextRole &&
        !evidenceRole &&
        card.nodeType !== 'role.domain' &&
        card.nodeType !== 'role.third_party'
      )
        continue;
      // A collapsed provider delivering to a local evidence socket sits above it.
      const aboveSocket =
        placeholders?.has(card.id) &&
        graph
          .outgoing(card.id)
          .some(
            (edge) =>
              edge.kind === 'plays_role' &&
              graph.getEntity(edge.targetRef)?.kind === 'evidence',
          );
      const side =
        evidenceRole || aboveSocket ? 'left' : contextRole ? 'right' : 'bottom';
      boundary[side].push(...take(card.id));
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
  if (container.nodeType === 'context.pre_contract') {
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
    container.width,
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

/** Project directed relationships onto weighted, undirected layout links. */
function collectFreeEdges(
  root: LayoutTreeNode,
  ownerOf: ReadonlyMap<string, string>,
): FreeLayoutEdge[] {
  const pairs = new Map<
    string,
    { sourceId: string; targetId: string; weight: number }
  >();
  for (const edge of root.edges ?? []) {
    const from = ownerOf.get(edge.sourceId);
    const to = ownerOf.get(edge.targetId);
    if (from === undefined || to === undefined || from === to) continue;
    const [sourceId, targetId] = from < to ? [from, to] : [to, from];
    const key = JSON.stringify([sourceId, targetId]);
    const existing = pairs.get(key);
    if (existing) existing.weight++;
    else pairs.set(key, { sourceId, targetId, weight: 1 });
  }
  return [...pairs.values()];
}

function placeDomainContents(ctx: LayoutTreeNode, root: LayoutTreeNode) {
  const cards = ctx.children!;
  const members = new Map(cards.map(({ id }) => [id, id]));
  const result = layoutFreeRects(cards, collectFreeEdges(root, members), {
    gap: GAP,
    offsetX: PAD,
    offsetY: HEADER,
  });
  for (const card of cards) Object.assign(card, result.positions.get(card.id)!);
  ctx.width = Math.max(ctx.width, result.width + PAD * 2);
  ctx.height = Math.max(96, HEADER + result.height + PAD);
  return { leftOverhang: 0, rightOverhang: 0, bottomOverhang: 0 };
}

export const computeFulfillmentLayout = (
  graph: DomainGraph,
  viewMode: CanvasViewMode = 'simplified',
  projection?: LayoutProjection,
): DomainGraphLayout => {
  getAvoidInstance();
  const root = buildLayoutTree(
    graph,
    viewMode,
    projection?.collapsedPlaceholderIds,
  );
  const topLevel = root.children!;
  const rank = causalOrder(graph);
  const ownerOf = new Map<string, string>();
  const panels = new Map<string, ReturnType<typeof placeContents>>();
  const macroNodes = topLevel.map((node) => {
    ownerOf.set(node.id, node.id);
    if (!node.children?.length) return node;
    for (const card of node.children) ownerOf.set(card.id, node.id);
    const panel =
      node.nodeType === 'context.domain'
        ? placeDomainContents(node, root)
        : placeContents(node, graph, rank, projection?.placeholders);
    panels.set(node.id, panel);
    return {
      id: node.id,
      width: node.width + panel.leftOverhang + panel.rightOverhang,
      height: node.height + panel.bottomOverhang,
    };
  });
  const { positions } = layoutFreeRects(
    macroNodes,
    collectFreeEdges(root, ownerOf),
    {
      gap: MACRO_GAP,
      offsetX: GAP,
      offsetY: GAP,
    },
  );

  const boxes = new Map<string, Rect>();
  const cardIds = new Set<string>();
  for (const node of topLevel) {
    const { x, y } = positions.get(node.id)!;
    node.x = x + (panels.get(node.id)?.leftOverhang ?? 0);
    node.y = y;
    boxes.set(node.id, rect(node.x, node.y, node.width, node.height));
    if (!node.children) cardIds.add(node.id);
    for (const card of node.children ?? []) {
      boxes.set(
        card.id,
        rect(node.x + card.x!, node.y + card.y!, card.width, card.height),
      );
      cardIds.add(card.id);
    }
  }
  const business = root.edges ?? [];
  const routes = routeOrthogonalEdges({
    boxes,
    cards: cardIds,
    topControls: projection?.placeholders,
    edges: business.map((edge) => ({ ...edge, required: true })),
  });
  let right = 0;
  let bottom = 0;
  for (const box of boxes.values()) {
    right = Math.max(right, rectRight(box));
    bottom = Math.max(bottom, rectBottom(box));
  }
  let left = 0;
  let top = 0;
  for (const points of routes.values()) {
    for (const { x, y } of points) {
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  // A route can take a detour around the outside of the placed rectangles.
  if (left < 0 || top < 0) {
    for (const node of topLevel) {
      node.x! -= left;
      node.y! -= top;
    }
  }
  for (const edge of business) {
    const points = routes.get(edge.id);
    edge.points =
      left || top
        ? points?.map(({ x, y }) => ({ x: x - left, y: y - top }))
        : points;
  }
  root.width = Math.max(260, right - left + GAP);
  root.height = Math.max(160, bottom - top + GAP);
  return layoutTreeToGraph(root, graph);
};
