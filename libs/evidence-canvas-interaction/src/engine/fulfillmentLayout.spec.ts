import {
  createDomainGraph,
  parseModelSourceFiles,
} from '@evidence-poc/evidence-model-core';
import {
  computeFulfillmentLayout,
  rectBottom,
  rectCenter,
  rectContainsPoint,
  rectContainsRect,
  rectRight,
  rectsIntersect,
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
const crosses = (a: Point, b: Point, box: Rect) =>
  Math.max(a.x, b.x) > box.x &&
  Math.min(a.x, b.x) < rectRight(box) &&
  Math.max(a.y, b.y) > box.y &&
  Math.min(a.y, b.y) < rectBottom(box);

describe('fulfillment topology', () => {
  it.each(['simplified', 'standard', 'expanded'] as const)(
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
        expect(edge.dashed).toBe(edge.kind === 'plays_role');
        expect(edge.arrow).toBe(edge.kind === 'plays_role');
      }
      expect(layout.fulfillmentGroups).toHaveLength(5);
      for (const group of layout.fulfillmentGroups) {
        expect(rectContainsRect(context(group.contextId!), group.box)).toBe(
          true,
        );
        expect(
          group.nodeIds.every((id) => rectContainsRect(group.box, node(id))),
        ).toBe(true);
        expect(
          layout.fulfillmentGroups.some(
            (other) => other !== group && rectsIntersect(group.box, other.box),
          ),
        ).toBe(false);
      }
      expect(layout.timelines).toHaveLength(mode === 'simplified' ? 0 : 6);
      for (const [request, ...results] of [
        ['req-advance-payment', 'conf-advance-payment'],
        [
          'req-equipment-delivery',
          'conf-equipment-delivery',
          'doc-sgs-inspection-cert',
        ],
        ['req-breach-penalty', 'conf-breach-settlement'],
        ['req-escrow-freeze', 'conf-escrow-freeze'],
        ['req-escrow-release', 'conf-escrow-release'],
      ] as const) {
        const group = layout.fulfillmentGroups.find(
          (g) => g.requestId === request,
        );
        expect(group?.nodeIds).toEqual([request, ...results]);
        if (mode !== 'simplified') {
          const track = layout.timelines.find((t) => t.sourceId === request)!;
          expect(track.momentXs).toEqual(
            results.map((id) => rectCenter(node(id)).x),
          );
          expect(track.y).toBeGreaterThan(rectBottom(node(request)));
        }
      }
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

  it('places shared results once, retains open requests and preserves both references', () => {
    const doc = createFixtureDocument();
    const request = doc.entities.find(
      (e) => e.id === 'evidence.delivery-request',
    )!;
    doc.entities.push(
      { ...request, id: 'request.second' },
      { ...request, id: 'request.open' },
    );
    doc.relationships.push({
      ...doc.relationships.find(
        (r) => r.sourceRef === 'evidence.delivery-confirmation',
      )!,
      id: 'shared',
      targetRef: 'request.second',
    });
    const layout = computeFulfillmentLayout(createDomainGraph(doc));
    expect(layout.fulfillmentGroups).toHaveLength(3);
    expect(
      layout.fulfillmentGroups
        .flatMap((g) => g.nodeIds)
        .filter((id) => id === 'evidence.delivery-confirmation'),
    ).toHaveLength(1);
    expect(
      layout.fulfillmentGroups.find((g) => g.requestId === 'request.open')
        ?.nodeIds,
    ).toEqual(['request.open']);
    expect(
      layout.fulfillmentPairs.filter(
        (p) => p.confirmationId === 'evidence.delivery-confirmation',
      ),
    ).toHaveLength(2);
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
      'role.supplier',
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
    const group = clean.fulfillmentGroups[0]!;
    expect(layout.fulfillmentGroups).toMatchObject([
      { requestId: group.requestId, nodeIds: group.nodeIds, box: group.box },
    ]);
    expect(layout.timelines).toEqual(clean.timelines);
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
      id: 'empty',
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
    expect(empty.fulfillmentGroups).toEqual([]);
    expect(empty.bounds.width).toBeGreaterThan(0);
    const context = doc.entities.find((e) => e.category === 'context')!;
    context.parentContextRef = context.id;
    expect(() => computeFulfillmentLayout(createDomainGraph(doc))).toThrow(
      'Cyclic Context',
    );
  });
});
