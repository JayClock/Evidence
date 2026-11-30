import {
  orderContractContexts,
  stableTopologicalOrder,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import {
  isContractEntity,
  isEvidenceEntity,
  isFulfillmentConfirmation,
  type EvidenceEntityAST,
} from '@evidence-poc/evidence-schema';
import {
  buildLayoutTree,
  signingRoleIds,
} from '../adapter/domainToLayoutTree.js';
import type { LayoutTreeNode } from '../adapter/layoutTree.js';
import { layoutTreeToGraph } from '../adapter/layoutTreeToGraph.js';
import {
  rect,
  rectBottom,
  rectCenter,
  rectRight,
  translateRect,
  type Rect,
} from '../geometry.js';
import type {
  CanvasViewMode,
  DomainGraphLayout,
  FulfillmentGroupRegion,
  TimelineTrack,
} from '../layout/types.js';
import { createOrthogonalRouter } from './orthogonalRouter.js';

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

/** Place one context's contents in local coordinates. Each card has one
 * physical owner, even when multiple requests cite the same proof. */
function placeContents(
  container: LayoutTreeNode,
  graph: DomainGraph,
  rank: ReadonlyMap<string, number>,
  mode: CanvasViewMode,
  placeholders?: Membership,
) {
  const context = graph.getEntity(container.id);
  const contextId = context?.id ?? null;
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
  let contentX = left;
  const groups: FulfillmentGroupRegion[] = [];
  const timelines: TimelineTrack[] = [];
  const addTimeline = (row: Rect, members: LayoutTreeNode[]) => {
    if (mode === 'simplified') return;
    const last = members.at(-1)!;
    const moments = members.slice(1).map((n) => n.x! + n.width / 2);
    timelines.push({
      sourceId: members[0]!.id,
      nodeIds: members.map((n) => n.id),
      contextId,
      startX: row.x + 8,
      endX: (moments.at(-1) ?? last.x! + last.width - 24) + 16,
      y: rectBottom(row) + 12,
      momentXs: moments,
    });
  };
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
  if (agreements.length) contentX = right + GAP;
  let groupY = HEADER;
  const results = (entities: readonly EvidenceEntityAST[]) =>
    [...entities]
      .sort((a, b) => a.id.localeCompare(b.id))
      .flatMap((e) => take(e.id));
  // A confirmation on a compensation or escalation branch belongs in its
  // request's frame too. A terminal handoff stays a separate document.
  const citingEvidence = (id: string) =>
    graph
      .incoming(id)
      .filter((e) => e.kind === 'references' && !e.terminalRemedyKind)
      .map((e) => graph.getEntity(e.sourceRef))
      .filter(isEvidenceEntity);
  for (const card of cards) {
    const pair = graph.fulfillmentPair(card.id);
    if (!pair) continue;
    const citing = citingEvidence(card.id);
    const confirmations = citing.filter(isFulfillmentConfirmation);
    const proofs = [
      ...citing,
      ...confirmations.flatMap((c) => citingEvidence(c.id)),
    ].filter((e) => e.kind === 'other_evidence');
    const members = [
      ...take(card.id),
      ...results(confirmations),
      ...results(proofs),
    ];
    const row = placeRow(members, contentX + PAD, groupY + 32);
    const box = rect(
      contentX,
      groupY,
      row.width + 2 * PAD,
      row.height + 32 + (mode === 'simplified' ? 16 : 28),
    );
    const roles = [pair.request.responsibleRoleRef, pair.obligorRoleRef]
      .filter((id): id is string => !!id)
      .map((id) => graph.getEntity(id)?.label ?? id);
    groups.push({
      requestId: card.id,
      contextId,
      label: `权责履约：${pair.request.label}${roles.length === 2 ? `（${roles.join(' → ')}）` : ''}`,
      nodeIds: members.map((n) => n.id),
      box,
    });
    addTimeline(row, members);
    right = Math.max(right, rectRight(box));
    groupY = rectBottom(box) + GAP;
  }
  bottom = Math.max(bottom, groupY);
  if (context?.kind === 'pre_contract') {
    for (const { rfp, proposals } of graph.preContractPairs()) {
      if (!remaining.has(rfp.id)) continue;
      const members = [...take(rfp.id), ...results(proposals)];
      const row = placeRow(members, left, bottom);
      addTimeline(row, members);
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
    groups,
    timelines,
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
  // Orphan cards in a partial draft still get the same grouping and routes.
  const loose: LayoutTreeNode = {
    id: root.id,
    width: 0,
    height: 0,
    children: root.children!.filter((n) => !n.children && !partyIds.has(n.id)),
  };
  const panels = new Map(
    [...contexts, loose].map((n) => [
      n.id,
      placeContents(n, graph, rank, viewMode, boundaryNodes),
    ]),
  );
  const boxes = new Map<string, Rect>();
  const cardIds = new Set<string>();
  const fulfillmentGroups: FulfillmentGroupRegion[] = [];
  const timelines: TimelineTrack[] = [];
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
      fulfillmentGroups.push(
        ...panel.groups.map((g) => ({ ...g, box: translateRect(g.box, x, y) })),
      );
      timelines.push(
        ...panel.timelines.map((t) => ({
          ...t,
          y: t.y + y,
          startX: t.startX + x,
          endX: t.endX + x,
          momentXs: t.momentXs.map((mx) => mx + x),
        })),
      );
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

  // Align each free party with the roles it plays. Alternate the two signers
  // within a contract and keep parties on the same band clear of one another.
  const partySlots = parties
    .map((card, i) => {
      const roles = graph
        .outgoing(card.id)
        .filter((e) => e.kind === 'plays_role' && boxes.has(e.targetRef))
        .map((e) => e.targetRef)
        .sort();
      const centers = roles.map((id) => rectCenter(boxes.get(id)!).x);
      const targetX = centers.length
        ? centers.reduce((a, b) => a + b, 0) / centers.length
        : GAP + card.width / 2;
      const first = roles[0] && graph.getEntity(roles[0]);
      const contract =
        first && first.category === 'role'
          ? graph.rootContractOf(first.contextRef)
          : undefined;
      const signerIndex =
        first && contract && signingRoleIds(graph, contract).indexOf(first.id);
      const slot =
        typeof signerIndex === 'number' && signerIndex >= 0 ? signerIndex : i;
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
  const route = createOrthogonalRouter(boxes, cardIds, boundaryNodes);
  for (const edge of root.edges!)
    edge.points = route(edge.sourceId, edge.targetId);
  return { ...layoutTreeToGraph(root, graph), fulfillmentGroups, timelines };
};
