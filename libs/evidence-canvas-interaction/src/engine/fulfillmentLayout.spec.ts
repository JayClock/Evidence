import {
  createDomainGraph,
  parseModelSourceFiles,
} from '@evidence-poc/evidence-model-core';
import type { RelationshipAST } from '@evidence-poc/evidence-schema';
import {
  computeFulfillmentLayout,
  rectBottom,
  rectCenter,
  rectContainsPoint,
  rectContainsRect,
  rectRight,
  rectsIntersect,
  type DomainGraphLayout,
  type Point,
  type Rect,
} from '../index.js';
import { createFixtureDocument } from '../../tests/support/fixtureModel.js';

const files = import.meta.glob<string>(
  '../../../evidence-model-core/tests/fixtures/models/multi-context-procurement/.evidence/model/**/*.json',
  { eager: true, query: '?raw', import: 'default' },
);
const model = parseModelSourceFiles(
  Object.entries(files).map(([path, content]) => ({
    path: path.split('/.evidence/model/')[1]!,
    content,
  })),
).document;
const graph = createDomainGraph(model);
const reference = (sourceRef: string, targetRef: string): RelationshipAST => ({
  type: 'relationship',
  kind: 'references',
  id: `${sourceRef}-${targetRef}`,
  label: '引用',
  sourceRef,
  targetRef,
});
const expectRow = (layout: DomainGraphLayout, ...ids: string[]) => {
  const boxes = ids.map((id) => layout.nodeById.get(id)!.worldBox);
  for (const [i, box] of boxes.entries()) {
    expect(rectCenter(box).y, ids[i]).toBe(rectCenter(boxes[0]!).y);
    if (i > 0) expect(box.x, ids[i]).toBeGreaterThan(rectRight(boxes[i - 1]!));
  }
};
const crosses = (a: Point, b: Point, box: Rect) =>
  Math.max(a.x, b.x) > box.x &&
  Math.min(a.x, b.x) < rectRight(box) &&
  Math.max(a.y, b.y) > box.y &&
  Math.min(a.y, b.y) < rectBottom(box);

describe('fulfillment topology', () => {
  it.each(['simplified', 'standard'] as const)(
    'places the procurement topology and routes every edge clear of every card in %s mode',
    (mode) => {
      const layout = computeFulfillmentLayout(graph, mode);
      const context = (id: string) => layout.contextGroupById.get(id)!.worldBox;
      const node = (id: string) => layout.nodeById.get(id)!.worldBox;
      const channel = context('ctx-sourcing');
      const main = context('ctx-main-procurement');
      const bank = context('ctx-escrow-settlement');
      expect(rectRight(channel)).toBeLessThan(main.x);
      expect(rectRight(main)).toBeLessThan(bank.x);
      expect(main.y).toBe(bank.y);
      const domains = layout.contextGroups.filter(
        (c) => c.entity.kind === 'domain',
      );
      expect(new Set(domains.map((c) => c.worldBox.y)).size).toBe(1);
      expect(
        domains.every(
          (c) => c.worldBox.y > Math.max(rectBottom(main), rectBottom(bank)),
        ),
      ).toBe(true);
      const top = node('party-buyer-corp');
      const bottom = node('party-supplier-apex');
      expect(rectBottom(top)).toBeLessThan(main.y);
      expect(bottom.y).toBeGreaterThan(rectBottom(main));
      expect(rectCenter(bottom).x).toBe(rectCenter(node('role-seller')).x);
      expect(rectCenter(top).x).toBe(
        (rectCenter(node('role-buyer')).x +
          rectCenter(node('role-escrow-depositor')).x) /
          2,
      );
      for (const [id, side] of [
        ['role-escrow-custody', 'right'],
        ['role-collateral-voucher', 'left'],
        ['role-clearing-engine', 'bottom'],
        ['role-technical-inspector', 'bottom'],
      ] as const) {
        const placed = layout.nodeById.get(id)!;
        expect(placed.straddlesBoundary).toBe(true);
        const center = rectCenter(placed.worldBox);
        const host = context(placed.contextId!);
        expect(side === 'bottom' ? center.y : center.x).toBe(
          side === 'bottom'
            ? rectBottom(host)
            : side === 'left'
              ? host.x
              : rectRight(host),
        );
      }
      for (const [i, n] of layout.nodes.entries()) {
        expect(rectContainsRect(layout.bounds, n.worldBox)).toBe(true);
        if (n.contextId) {
          const owner = context(n.contextId);
          expect(n.box.x + owner.x).toBe(n.worldBox.x);
          expect(n.box.y + owner.y).toBe(n.worldBox.y);
          expect(rectContainsRect(owner, n.worldBox)).toBe(
            !n.straddlesBoundary,
          );
        }
        expect(
          layout.nodes
            .slice(i + 1)
            .filter((other) => rectsIntersect(n.worldBox, other.worldBox))
            .map((o) => o.nodeId),
          n.nodeId,
        ).toEqual([]);
      }
      for (const e of [...layout.edges, ...layout.fulfillmentPairs]) {
        expect(e.points.length).toBeGreaterThanOrEqual(2);
        for (const [i, p] of e.points.entries()) {
          expect(rectContainsPoint(layout.bounds, p)).toBe(true);
          if (!i) continue;
          const prev = e.points[i - 1]!;
          expect(prev.x === p.x || prev.y === p.y).toBe(true);
          expect(
            layout.nodes
              .filter((n) => crosses(prev, p, n.worldBox))
              .map((n) => n.nodeId),
            `${'relationshipId' in e ? e.relationshipId : e.id} ${i}`,
          ).toEqual([]);
        }
      }
      expect(layout.edges.filter((e) => e.kind === 'role_refs')).toHaveLength(
        4,
      );
      for (const edge of layout.edges) {
        expect(edge.dashed).toBe(
          edge.kind === 'plays_role' || edge.crossContext,
        );
        expect(edge.arrow).toBe(edge.kind === 'plays_role');
      }
      for (const row of [
        ['req-advance-payment', 'conf-advance-payment'],
        [
          'req-equipment-delivery',
          'conf-equipment-delivery',
          'doc-sgs-inspection-cert',
        ],
        ['req-breach-penalty', 'conf-breach-settlement'],
        ['req-escrow-freeze', 'conf-escrow-freeze'],
        ['req-escrow-release', 'conf-escrow-release'],
      ])
        expectRow(layout, ...row);
    },
  );

  it('is stable under file reordering and leaves the source untouched', () => {
    const original = structuredClone(model);
    const layout = computeFulfillmentLayout(graph);
    expect(model).toEqual(original);
    original.entities.reverse();
    original.relationships.reverse();
    const other = computeFulfillmentLayout(createDomainGraph(original));
    for (const n of layout.nodes)
      expect(other.nodeById.get(n.nodeId)?.worldBox).toEqual(n.worldBox);
    for (const e of layout.edges)
      expect(other.edgeById.get(e.relationshipId)?.points).toEqual(e.points);
  });

  it('keeps successive exclusive confirmations and their proof on the request row', () => {
    const doc = createFixtureDocument();
    const first = doc.entities.find(
      (e) => e.id === 'evidence.delivery-confirmation',
    )!;
    const second = { ...first, id: 'e29538a9-84a8-5333-ab61-23bc77d7665c' };
    doc.entities.push(second);
    doc.relationships.find(
      (r) => r.sourceRef === '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
    )!.targetRef = second.id;
    doc.relationships.push(reference(second.id, first.id));
    const layout = computeFulfillmentLayout(createDomainGraph(doc));
    expectRow(
      layout,
      'evidence.delivery-request',
      first.id,
      second.id,
      '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
    );
  });

  it('centres a directly shared confirmation between its requests, even with an open request', () => {
    const doc = createFixtureDocument();
    const request = doc.entities.find(
      (e) => e.id === 'evidence.delivery-request',
    )!;
    doc.entities.push(
      { ...request, id: '5e3bc1db-47fd-5d64-a134-d97689a17011' },
      { ...request, id: '40bdc987-1022-5641-a23e-c8c95c5a61b9' },
    );
    doc.relationships.push({
      ...doc.relationships.find(
        (r) => r.sourceRef === 'evidence.delivery-confirmation',
      )!,
      id: 'shared',
      targetRef: '5e3bc1db-47fd-5d64-a134-d97689a17011',
    });
    const layout = computeFulfillmentLayout(createDomainGraph(doc));
    const box = (id: string) => layout.nodeById.get(id)!.worldBox;
    const first = box(request.id);
    const second = box('request.second');
    const open = box('request.open');
    const shared = box('evidence.delivery-confirmation');
    expect(open.x).toBe(first.x);
    expect(new Set([open.y, first.y, second.y]).size).toBe(3);
    expect(shared.x).toBeGreaterThan(
      Math.max(rectRight(first), rectRight(second)),
    );
    expect(rectCenter(shared).y).toBe(
      (rectCenter(first).y + rectCenter(second).y) / 2,
    );
    expectRow(
      layout,
      'evidence.delivery-confirmation',
      '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
    );
    expect(
      layout.fulfillmentPairs.filter(
        (p) => p.confirmationId === 'evidence.delivery-confirmation',
      ),
    ).toHaveLength(2);
  });

  it('places shared follow-ups by hop, avoiding collisions before centring their proofs', () => {
    const doc = createFixtureDocument();
    const request = doc.entities.find(
      (e) => e.id === 'evidence.delivery-request',
    )!;
    const first = doc.entities.find(
      (e) => e.id === 'evidence.delivery-confirmation',
    )!;
    const second = { ...first, id: 'b9748120-e64f-574b-a62f-cfe8ad1b903a' };
    const reviews = ['review.interim', 'review.final'];
    doc.entities.push(
      { ...request, id: '5e3bc1db-47fd-5d64-a134-d97689a17011' },
      second,
      ...reviews.map((id) => ({ ...first, id })),
      { ...first, id: '14b11eba-0a08-540f-abb8-ec963bc5f380' },
    );
    doc.relationships.push(
      reference(second.id, 'request.second'),
      ...reviews.flatMap((id) => [
        reference(id, first.id),
        reference(id, second.id),
        reference('review.accepted', id),
      ]),
    );
    doc.relationships.find(
      (r) => r.sourceRef === '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
    )!.targetRef = 'review.accepted';
    const layout = computeFulfillmentLayout(createDomainGraph(doc));
    expectRow(layout, request.id, first.id);
    expectRow(layout, 'request.second', second.id);
    const box = (id: string) => layout.nodeById.get(id)!.worldBox;
    const [upper, lower] = reviews.map(box).sort((a, b) => a.y - b.y) as [
      Rect,
      Rect,
    ];
    const gap = box(first.id).x - rectRight(box(request.id));
    expect(upper.x).toBe(
      Math.max(rectRight(box(first.id)), rectRight(box(second.id))) + gap,
    );
    expect(rectCenter(upper).y).toBe(
      (rectCenter(box(first.id)).y + rectCenter(box(second.id)).y) / 2,
    );
    expect(lower.x).toBe(upper.x);
    expect(lower.y).toBeGreaterThanOrEqual(rectBottom(upper) + gap);
    const accepted = box('review.accepted');
    expect(accepted.x).toBeGreaterThan(rectRight(lower));
    expect(rectCenter(accepted).y).toBe(
      (rectCenter(upper).y + rectCenter(lower).y) / 2,
    );
    expectRow(
      layout,
      'review.accepted',
      '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
    );
    for (const id of [
      ...reviews,
      'review.accepted',
      '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
    ]) {
      expect(layout.nodes.filter((n) => n.nodeId === id)).toHaveLength(1);
      expect(
        rectContainsRect(
          layout.contextGroupById.get('b42f9151-623d-5450-b4a0-8d9713d923bf')!
            .worldBox,
          box(id),
        ),
      ).toBe(true);
    }
    doc.entities.reverse();
    doc.relationships.reverse();
    const reordered = computeFulfillmentLayout(createDomainGraph(doc));
    for (const node of layout.nodes)
      expect(reordered.nodeById.get(node.nodeId)!.worldBox).toEqual(
        node.worldBox,
      );
  });

  it('routes a request directly to its evidence role on the contract boundary', () => {
    const doc = createFixtureDocument();
    const contextId = 'b42f9151-623d-5450-b4a0-8d9713d923bf';
    const roleId = 'role.delivery-receipt';
    const requestId = 'evidence.delivery-request';
    doc.entities.push({
      type: 'entity',
      category: 'role',
      kind: 'evidence',
      contextRef: contextId,
      id: roleId,
      key: roleId,
      name: 'Delivery Receipt',
      label: '交付凭证',
    });
    doc.relationships = doc.relationships.filter(
      (r) => r.sourceRef !== 'evidence.delivery-confirmation',
    );
    const edge = reference(requestId, roleId);
    doc.relationships.push(edge);
    const layout = computeFulfillmentLayout(createDomainGraph(doc));
    const role = layout.nodeById.get(roleId)!;
    const request = layout.nodeById.get(requestId)!.worldBox;
    const context = layout.contextGroupById.get(contextId)!.worldBox;
    expect(role.straddlesBoundary).toBe(true);
    expect(rectCenter(role.worldBox).x).toBe(context.x);
    expect(rectContainsRect(context, request)).toBe(true);
    const points = layout.edgeById.get(edge.id)!.points;
    expect(rectContainsPoint(request, points[0]!)).toBe(true);
    expect(rectContainsPoint(role.worldBox, points.at(-1)!)).toBe(true);
    for (const [i, p] of points.entries()) {
      if (!i) continue;
      const prev = points[i - 1]!;
      expect(prev.x === p.x || prev.y === p.y).toBe(true);
      expect(layout.nodes.some((n) => crosses(prev, p, n.worldBox))).toBe(
        false,
      );
    }
  });

  it('keeps misplaced parent and signing references in a draft from moving cards or consuming requests', () => {
    const doc = createFixtureDocument();
    const channel = doc.entities.find(
      (e) => e.category === 'context' && e.kind === 'pre_contract',
    );
    const agreement = doc.entities.find(
      (e) => e.category === 'evidence' && e.kind === 'contract',
    );
    if (channel?.category !== 'context' || agreement?.category !== 'evidence')
      throw new Error('missing procurement fixture');
    delete channel.parentContextRef;
    const clean = computeFulfillmentLayout(createDomainGraph(doc), 'standard');
    channel.parentContextRef = agreement.id;
    agreement.roleRefs = [
      agreement.id,
      'evidence.delivery-request',
      ...(agreement.roleRefs ?? []),
      'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
    ];
    const layout = computeFulfillmentLayout(createDomainGraph(doc), 'standard');
    const placed = layout.contextGroupById.get(channel.id)!;
    expect(placed.parentContextId).toBeNull();
    expect(placed.worldBox).toEqual(
      clean.contextGroupById.get(channel.id)?.worldBox,
    );
    expect(layout.nodes.map((n) => n.worldBox)).toEqual(
      clean.nodes.map((n) => n.worldBox),
    );
    expectRow(
      layout,
      'evidence.delivery-request',
      'evidence.delivery-confirmation',
      '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
    );
    expect(layout.edges).toEqual(clean.edges);
    expect(layout.responsibilityLinks).toEqual(clean.responsibilityLinks);
  });

  it('keeps empty contexts and orphan cards in partial drafts, and rejects cyclic ownership', () => {
    const doc = createFixtureDocument();
    doc.entities = doc.entities.filter((e) => e.category !== 'context');
    doc.entities.push({
      type: 'entity',
      category: 'context',
      kind: 'domain',
      id: 'abd88864-9827-5370-a984-026bdeebbd06',
      key: 'empty',
      name: 'Empty',
      label: '空',
    });
    doc.relationships.push({
      ...doc.relationships[0]!,
      id: 'dangling',
      targetRef: 'missing',
    });
    const layout = computeFulfillmentLayout(createDomainGraph(doc));
    expect(layout.contextGroups).toHaveLength(1);
    expect(layout.nodes.every((n) => n.contextId === null)).toBe(true);
    expect(layout.edgeById.has('dangling')).toBe(false);
    const empty = computeFulfillmentLayout(
      createDomainGraph({ ...doc, entities: [], relationships: [] }),
    );
    expect(empty.nodes).toEqual([]);
    expect(empty.bounds.width).toBeGreaterThan(0);
    const context = doc.entities.find((e) => e.category === 'context')!;
    context.parentContextRef = context.id;
    expect(() => computeFulfillmentLayout(createDomainGraph(doc))).toThrow(
      'Cyclic Context',
    );
  });
});
