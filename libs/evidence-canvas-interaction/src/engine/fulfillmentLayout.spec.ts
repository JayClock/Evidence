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
  it('places channel roles on the same boundaries as contract roles', () => {
    const doc = createFixtureDocument();
    const channel = doc.entities.find(
      (entity) => entity.kind === 'pre_contract',
    )!;
    for (const kind of [
      'evidence',
      'context',
      'domain',
      'third_party',
      'party',
    ] as const) {
      doc.entities.push({
        type: 'entity',
        category: 'role',
        kind,
        contextRef: channel.id,
        id: `role.${kind}`,
        key: `role.${kind}`,
        name: kind,
        label: kind,
      });
    }
    const layout = computeFulfillmentLayout(createDomainGraph(doc));
    const host = layout.contextGroupById.get(channel.id)!.worldBox;
    const center = (kind: string) => {
      const node = layout.nodeById.get(`role.${kind}`)!;
      expect(node.straddlesBoundary).toBe(true);
      return rectCenter(node.worldBox);
    };
    expect(center('evidence').x).toBe(host.x);
    expect(center('context').x).toBe(rectRight(host));
    expect(center('domain').y).toBe(rectBottom(host));
    expect(center('third_party').y).toBe(rectBottom(host));
    expect(
      rectContainsRect(host, layout.nodeById.get('role.party')!.worldBox),
    ).toBe(true);
  });

  it.each(['simplified', 'standard'] as const)(
    'places the procurement topology and routes every edge clear of every card in %s mode',
    (mode) => {
      const layout = computeFulfillmentLayout(graph, mode);
      const context = (id: string) => layout.contextGroupById.get(id)!.worldBox;
      const node = (id: string) => layout.nodeById.get(id)!.worldBox;
      const channel = context('0af03ba9-e29b-5f67-b4b7-36f434f17a5c');
      const main = context('a61db0cc-296c-553a-8614-66972d4c340a');
      const bank = context('361a1a86-fd12-54ab-94b2-31aba914b6e7');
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
      const top = node('53399625-f37d-5aaf-a4fe-01ff55635f6c');
      const bottom = node('5c25be2a-e787-564d-98e0-cbc6ad654b6a');
      expect(rectBottom(top)).toBeLessThan(main.y);
      expect(bottom.y).toBeGreaterThan(rectBottom(main));
      expect(rectCenter(bottom).x).toBe(
        rectCenter(node('cc200709-d1f7-567e-b2c6-1f37e64be6fe')).x,
      );
      expect(rectCenter(top).x).toBe(
        (rectCenter(node('b56e5141-d902-5a05-a3f8-c809ad9b0c88')).x +
          rectCenter(node('2acaf861-6307-539c-983a-3c7704345c3a')).x) /
          2,
      );
      for (const [id, side] of [
        ['96254122-7a47-55f3-988a-ea59058a9ef8', 'right'],
        ['2948f16a-e867-5918-8953-f33479fd795e', 'left'],
        ['b960a758-93f4-564c-bcdc-453180463cc0', 'bottom'],
        ['6e8e4c02-d565-5017-924a-489c12e30653', 'bottom'],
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
        [
          'b851034d-a82f-5901-b364-25158d819df6',
          '2494b2a8-bbed-5cff-805e-016471be8400',
        ],
        [
          '71b1c7b5-ecf9-58b5-bad3-6e3593bb3f7d',
          '51f1ebfe-e665-56b2-8099-f86eaa23bf53',
          '58e3b3d7-1505-556a-b5f1-fd1b86e5d899',
        ],
        [
          'e0525193-1cd8-5e45-bb4b-2e1ccd5814c5',
          'ab4beebf-056e-5ae7-861a-4c1cc86e7eaf',
        ],
        [
          '32b3582c-a7d1-550b-9161-da2a03f4647a',
          'c692afc5-959d-54f3-abb7-4fbbce248213',
        ],
        [
          '64406d9e-7a06-5a59-8317-c95c75e1096c',
          '771bdaaa-13ed-5bf4-bad4-5e4f05a713db',
        ],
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
      (e) => e.id === '6b402d90-a772-5e64-a301-e5b2404b8ef3',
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
      '6ac6863c-9d02-5af7-a463-9c4021c495f4',
      first.id,
      second.id,
      '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
    );
  });

  it('centres a directly shared confirmation between its requests, even with an open request', () => {
    const doc = createFixtureDocument();
    const request = doc.entities.find(
      (e) => e.id === '6ac6863c-9d02-5af7-a463-9c4021c495f4',
    )!;
    doc.entities.push(
      { ...request, id: '5e3bc1db-47fd-5d64-a134-d97689a17011' },
      { ...request, id: '40bdc987-1022-5641-a23e-c8c95c5a61b9' },
    );
    doc.relationships.push({
      ...doc.relationships.find(
        (r) => r.sourceRef === '6b402d90-a772-5e64-a301-e5b2404b8ef3',
      )!,
      id: 'shared',
      targetRef: '5e3bc1db-47fd-5d64-a134-d97689a17011',
    });
    const layout = computeFulfillmentLayout(createDomainGraph(doc));
    const box = (id: string) => layout.nodeById.get(id)!.worldBox;
    const first = box(request.id);
    const second = box('5e3bc1db-47fd-5d64-a134-d97689a17011');
    const open = box('40bdc987-1022-5641-a23e-c8c95c5a61b9');
    const shared = box('6b402d90-a772-5e64-a301-e5b2404b8ef3');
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
      '6b402d90-a772-5e64-a301-e5b2404b8ef3',
      '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
    );
    expect(
      layout.fulfillmentPairs.filter(
        (p) => p.confirmationId === '6b402d90-a772-5e64-a301-e5b2404b8ef3',
      ),
    ).toHaveLength(2);
  });

  it('places shared follow-ups by hop, avoiding collisions before centring their proofs', () => {
    const doc = createFixtureDocument();
    const request = doc.entities.find(
      (e) => e.id === '6ac6863c-9d02-5af7-a463-9c4021c495f4',
    )!;
    const first = doc.entities.find(
      (e) => e.id === '6b402d90-a772-5e64-a301-e5b2404b8ef3',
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
      reference(second.id, '5e3bc1db-47fd-5d64-a134-d97689a17011'),
      ...reviews.flatMap((id) => [
        reference(id, first.id),
        reference(id, second.id),
        reference('14b11eba-0a08-540f-abb8-ec963bc5f380', id),
      ]),
    );
    doc.relationships.find(
      (r) => r.sourceRef === '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
    )!.targetRef = '14b11eba-0a08-540f-abb8-ec963bc5f380';
    const layout = computeFulfillmentLayout(createDomainGraph(doc));
    expectRow(layout, request.id, first.id);
    expectRow(layout, '5e3bc1db-47fd-5d64-a134-d97689a17011', second.id);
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
    const accepted = box('14b11eba-0a08-540f-abb8-ec963bc5f380');
    expect(accepted.x).toBeGreaterThan(rectRight(lower));
    expect(rectCenter(accepted).y).toBe(
      (rectCenter(upper).y + rectCenter(lower).y) / 2,
    );
    expectRow(
      layout,
      '14b11eba-0a08-540f-abb8-ec963bc5f380',
      '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
    );
    for (const id of [
      ...reviews,
      '14b11eba-0a08-540f-abb8-ec963bc5f380',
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
    const requestId = '6ac6863c-9d02-5af7-a463-9c4021c495f4';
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
      (r) => r.sourceRef !== '6b402d90-a772-5e64-a301-e5b2404b8ef3',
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

  it('places a shared channel before the earliest contract that cites it', () => {
    const doc = structuredClone(model);
    const channel = '0af03ba9-e29b-5f67-b4b7-36f434f17a5c';
    const main = 'a61db0cc-296c-553a-8614-66972d4c340a';
    const bank = '361a1a86-fd12-54ab-94b2-31aba914b6e7';
    const quote = graph
      .entitiesInContext(channel)
      .find(({ kind }) => kind === 'proposal')!;
    const bankContract = graph.rootContractOf(bank)!;
    const mainContract = graph.rootContractOf(main)!;
    const channelMembers = new Set(
      graph.entitiesInContext(channel).map(({ id }) => id),
    );
    doc.relationships = doc.relationships.filter(
      (edge) =>
        edge.sourceRef !== mainContract.id ||
        !channelMembers.has(edge.targetRef),
    );
    doc.relationships.push(reference(bankContract.id, quote.id));
    const frame = (layout: DomainGraphLayout, id: string) =>
      layout.contextGroupById.get(id)!.worldBox;
    const bankOnly = computeFulfillmentLayout(createDomainGraph(doc));
    expect(rectRight(frame(bankOnly, main))).toBeLessThan(
      frame(bankOnly, channel).x,
    );
    expect(rectRight(frame(bankOnly, channel))).toBeLessThan(
      frame(bankOnly, bank).x,
    );
    doc.relationships.push(reference(mainContract.id, quote.id));
    const shared = computeFulfillmentLayout(createDomainGraph(doc));
    for (const contract of [main, bank])
      expect(rectRight(frame(shared, channel))).toBeLessThan(
        frame(shared, contract).x,
      );
  });

  it('keeps misplaced signing references in a draft from moving cards or consuming requests', () => {
    const doc = createFixtureDocument();
    const channel = doc.entities.find(
      (e) => e.category === 'context' && e.kind === 'pre_contract',
    );
    const agreement = doc.entities.find(
      (e) => e.category === 'evidence' && e.kind === 'contract',
    );
    if (channel?.category !== 'context' || agreement?.category !== 'evidence')
      throw new Error('missing procurement fixture');
    const clean = computeFulfillmentLayout(createDomainGraph(doc), 'standard');
    agreement.roleRefs = [
      agreement.id,
      '6ac6863c-9d02-5af7-a463-9c4021c495f4',
      ...(agreement.roleRefs ?? []),
      'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
    ];
    const layout = computeFulfillmentLayout(createDomainGraph(doc), 'standard');
    const placed = layout.contextGroupById.get(channel.id)!;
    expect(placed.worldBox).toEqual(
      clean.contextGroupById.get(channel.id)?.worldBox,
    );
    expect(layout.nodes.map((n) => n.worldBox)).toEqual(
      clean.nodes.map((n) => n.worldBox),
    );
    expectRow(
      layout,
      '6ac6863c-9d02-5af7-a463-9c4021c495f4',
      '6b402d90-a772-5e64-a301-e5b2404b8ef3',
      '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
    );
    expect(layout.edges).toEqual(clean.edges);
    expect(layout.responsibilityLinks).toEqual(clean.responsibilityLinks);
  });

  it('keeps empty contexts and orphan cards in partial drafts', () => {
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
  });
});
