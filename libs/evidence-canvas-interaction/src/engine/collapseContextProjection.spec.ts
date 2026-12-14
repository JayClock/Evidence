import { describe, expect, it } from 'vitest';
import {
  createDomainGraph,
  parseModelSourceFiles,
  type DomainGraph,
} from '@evidence/model-core';
import { createEmptyDomainModel, type RelationshipAST } from '@evidence/schema';
import { collapseContextProjection } from './collapseContextProjection.js';
import { computeFulfillmentLayout } from './fulfillmentLayout.js';

const link = (
  id: string,
  kind: RelationshipAST['kind'],
  sourceRef: string,
  targetRef: string,
): RelationshipAST => ({
  type: 'relationship',
  id,
  kind,
  sourceRef,
  targetRef,
  label: id,
});
const project = (graph: DomainGraph, ...ids: string[]) =>
  collapseContextProjection({ graph, collapsedContextIds: new Set(ids) });
function model() {
  const doc = createEmptyDomainModel({ entryContextRefs: ['buyer'] });
  for (const [id, name, label] of [
    ['buyer', 'Buyer', '买方'],
    ['bank', 'Bank', '银行'],
    ['seller', 'Seller', '卖方'],
  ] as const) {
    doc.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'contract',
        id,
        key: id,
        name,
        label,
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'fulfillment_request',
        id: `${id}.request`,
        key: `${id}.request`,
        name: 'Request',
        label: '请求',
        contextRef: id,
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'other_evidence',
        id:
          id === 'bank'
            ? '073ca38f-11e4-5b94-a582-729c8cfea130'
            : `${id}.receipt`,
        key: `${id}.receipt`,
        name: 'Receipt',
        label: '回执',
        contextRef: id,
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'evidence',
        id: `${id}.socket`,
        key: `${id}.socket`,
        name: 'Voucher',
        label: '凭单',
        contextRef: id,
      },
    );
  }
  doc.entities.push({
    type: 'entity',
    category: 'role',
    kind: 'context',
    id: 'b4dbd04b-5c0d-5298-a16b-b7f8c3b43567',
    key: 'custodian',
    name: 'Escrow',
    label: '托管',
    contextRef: 'buyer',
  });
  doc.relationships.push(
    link('bound', 'plays_role', 'bank', 'b4dbd04b-5c0d-5298-a16b-b7f8c3b43567'),
    link(
      'placeholder',
      'plays_role',
      'b4dbd04b-5c0d-5298-a16b-b7f8c3b43567',
      'buyer.socket',
    ),
    link(
      'receipt',
      'plays_role',
      '073ca38f-11e4-5b94-a582-729c8cfea130',
      'buyer.socket',
    ),
    link(
      'internal',
      'references',
      '073ca38f-11e4-5b94-a582-729c8cfea130',
      'bank.request',
    ),
    link(
      'direct',
      'references',
      'buyer.request',
      '073ca38f-11e4-5b94-a582-729c8cfea130',
    ),
  );
  return doc;
}

describe('collapsed context projection', () => {
  it('places the hidden provider at the consuming channel socket, even when another contract binds it', () => {
    const doc = model();
    doc.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'pre_contract',
        id: 'channel',
        key: 'channel',
        name: 'Sourcing',
        label: '询价渠道',
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'evidence',
        id: 'channel.socket',
        key: 'channel.socket',
        contextRef: 'channel',
        name: 'Guarantee',
        label: '保函',
      },
    );
    doc.relationships.push(
      link(
        'guarantee',
        'plays_role',
        '073ca38f-11e4-5b94-a582-729c8cfea130',
        'channel.socket',
      ),
    );
    const projected = project(createDomainGraph(doc), 'bank');
    const [supply] = projected.graph.incoming('channel.socket');
    const placeholder = supply!.sourceRef;
    expect(projected.collapsedPlaceholderIds).toEqual(new Set([placeholder]));
    expect(projected.graph.getEntity(placeholder)).toMatchObject({
      kind: 'context',
      contextRef: 'channel',
    });
    expect(projected.placeholders.get(placeholder)).toMatchObject([
      { contextId: 'bank' },
    ]);
    expect(projected.edgeOrigins.get(supply!.id)?.relationshipIds).toEqual([
      'guarantee',
    ]);
  });

  it('reuses the declared role, merges its socket bindings, and restores every original edge on expansion', () => {
    const doc = model();
    const before = structuredClone(doc);
    const graph = createDomainGraph(doc);
    const projected = project(graph, 'bank');
    const roleId = 'b4dbd04b-5c0d-5298-a16b-b7f8c3b43567';
    expect(projected.collapsedPlaceholderIds).toEqual(new Set());
    const layout = computeFulfillmentLayout(projected.graph, projected);
    expect(layout.nodeById.get(roleId)).toMatchObject({
      nodeType: 'role.context',
      box: { width: 180, height: 64 },
    });
    expect(
      projected.placeholders.get('b4dbd04b-5c0d-5298-a16b-b7f8c3b43567'),
    ).toEqual([
      {
        contextId: 'bank',
        label: '银行',
        requestCount: 1,
      },
    ]);
    expect(projected.graph.getEntity('bank')).toBeUndefined();
    expect(projected.graph.getEntity('bank.request')).toBeUndefined();
    expect(projected.graph.getRelationship('internal')).toBeUndefined();
    const plays = projected.graph.incoming('buyer.socket');
    expect(plays).toMatchObject([
      { sourceRef: 'b4dbd04b-5c0d-5298-a16b-b7f8c3b43567', kind: 'plays_role' },
    ]);
    expect(projected.edgeOrigins.get(plays[0]!.id)).toEqual({
      relationshipIds: ['placeholder', 'receipt'],
      hiddenEntityRefs: ['073ca38f-11e4-5b94-a582-729c8cfea130'],
    });
    expect(projected.graph.outgoing('buyer.request')).toMatchObject([
      { targetRef: 'b4dbd04b-5c0d-5298-a16b-b7f8c3b43567', kind: 'references' },
    ]);
    expect(project(graph).graph).toBe(graph);
    expect(doc).toEqual(before);
  });

  it('groups parallel references by consumer, direction and flow, retaining all hidden evidence', () => {
    const doc = model();
    doc.entities.push({
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      id: '1abd80cc-3759-55b4-a4f4-3566aca3488b',
      key: 'bank.slip',
      name: 'Bank Slip',
      label: '水单',
      contextRef: 'bank',
    });
    doc.relationships.push(
      link(
        'r1',
        'references',
        'seller.request',
        '1abd80cc-3759-55b4-a4f4-3566aca3488b',
      ),
      link(
        'r2',
        'references',
        'seller.request',
        '073ca38f-11e4-5b94-a582-729c8cfea130',
      ),
      {
        ...link(
          'r3',
          'references',
          'seller.request',
          '1abd80cc-3759-55b4-a4f4-3566aca3488b',
        ),
        flowKind: 'escalation',
      },
      link('reverse', 'references', 'bank.request', 'seller.receipt'),
    );
    const graph = createDomainGraph(doc);
    const check = (projection: ReturnType<typeof project>) => {
      const [id] = projection.collapsedPlaceholderIds;
      expect(projection.collapsedPlaceholderIds.size).toBe(1);
      if (!id) throw new Error('Missing generated placeholder');
      expect(projection.graph.getEntity(id)).toMatchObject({
        category: 'role',
        kind: 'context',
        contextRef: 'seller',
      });
      const refs = projection.graph.outgoing('seller.request');
      expect(refs).toHaveLength(2);
      expect(refs.every((edge) => edge.targetRef === id)).toBe(true);
      const primary = refs.find((edge) => edge.flowKind === 'primary')!;
      expect(projection.edgeOrigins.get(primary.id)).toEqual({
        relationshipIds: ['r1', 'r2'],
        hiddenEntityRefs: [
          '073ca38f-11e4-5b94-a582-729c8cfea130',
          '1abd80cc-3759-55b4-a4f4-3566aca3488b',
        ],
      });
      expect(projection.graph.incoming('seller.receipt')).toMatchObject([
        { sourceRef: id },
      ]);
      const layout = computeFulfillmentLayout(projection.graph, projection);
      const node = layout.nodeById.get(id)!;
      expect(node).toMatchObject({
        nodeType: 'virtual.collapsed_context',
        box: { width: 220, height: 104 },
      });
      const box = node.worldBox;
      const owner = layout.contextGroupById.get('seller')!.worldBox;
      expect(box.x + box.width / 2).toBe(owner.x + owner.width);
      return primary.id;
    };
    const key = check(project(graph, 'bank'));
    doc.entities.reverse();
    doc.relationships.reverse();
    expect(check(project(createDomainGraph(doc), 'bank'))).toBe(key);
  });

  it('keeps a shared signing channel visible when one or all contracts collapse', () => {
    const doc = model();
    doc.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'pre_contract',
        id: '996d1987-b6dd-59bd-a595-5b2cdb1a123a',
        key: 'channel',
        name: 'Inquiry',
        label: '询价',
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'proposal',
        id: 'db5fb09e-9249-5ca1-a1e5-9110bef369b0',
        key: 'proposal',
        name: 'Inquiry',
        label: '报价单',
        contextRef: '996d1987-b6dd-59bd-a595-5b2cdb1a123a',
      },
    );
    const proposalId = 'db5fb09e-9249-5ca1-a1e5-9110bef369b0';
    for (const id of ['buyer', 'seller']) {
      doc.entities.push({
        type: 'entity',
        category: 'evidence',
        kind: 'contract',
        id: `${id}.contract`,
        key: `${id}.contract`,
        name: 'Agreement',
        label: '合同',
        contextRef: id,
      });
      doc.relationships.push(
        link(`${id}.signs`, 'signs', proposalId, `${id}.contract`),
      );
    }
    const graph = createDomainGraph(doc);
    const folded = project(graph, '996d1987-b6dd-59bd-a595-5b2cdb1a123a');
    const [channel] = folded.collapsedPlaceholderIds;
    expect(folded.graph.getEntity(proposalId)).toBeUndefined();
    expect(folded.collapsedPlaceholderIds.size).toBe(1);
    const edges = computeFulfillmentLayout(folded.graph, folded).edges.filter(
      ({ kind }) => kind === 'signs',
    );
    expect(edges.map(({ targetRef }) => targetRef).sort()).toEqual([
      'buyer.contract',
      'seller.contract',
    ]);
    for (const edge of edges)
      expect(edge).toMatchObject({
        sourceRef: channel,
        arrow: true,
        dashed: true,
        label: '签约创建',
      });
    expect(project(graph, proposalId, 'absent').graph).toBe(graph);
    const partial = project(graph, 'buyer');
    expect(partial.graph.getEntity(proposalId)).toEqual(
      graph.getEntity(proposalId),
    );
    expect(partial.graph.getRelationship('seller.signs')).toEqual(
      graph.getRelationship('seller.signs'),
    );
    const projection = project(graph, 'buyer', 'bank', 'seller');
    expect(projection.hiddenOwners.has(proposalId)).toBe(false);
    const layout = computeFulfillmentLayout(projection.graph, projection);
    expect(layout.contextGroups.map(({ contextId }) => contextId)).toEqual([
      '996d1987-b6dd-59bd-a595-5b2cdb1a123a',
    ]);
    expect(layout.nodeById.has(proposalId)).toBe(true);
    expect(
      layout.nodes.filter((n) => projection.placeholders.has(n.nodeId)),
    ).toHaveLength(3);
    expect(
      layout.edges.every(
        (e) =>
          layout.nodeById.has(e.sourceRef) && layout.nodeById.has(e.targetRef),
      ),
    ).toBe(true);
  });

  it('preserves the direction of the procurement confirmation supplying the escrow voucher', () => {
    const files = import.meta.glob<string>(
      '../../../evidence-model-core/tests/fixtures/models/multi-context-procurement/.evidence/model/**/*.json',
      { eager: true, query: '?raw', import: 'default' },
    );
    const graph = createDomainGraph(
      parseModelSourceFiles(
        Object.entries(files).map(([path, content]) => ({
          path: path.split('/.evidence/model/')[1]!,
          content,
        })),
      ).document,
    );
    const bank = project(graph, '361a1a86-fd12-54ab-94b2-31aba914b6e7');
    expect(
      bank.graph.outgoing('51f1ebfe-e665-56b2-8099-f86eaa23bf53'),
    ).toContainEqual(
      expect.objectContaining({
        kind: 'plays_role',
        targetRef: '96254122-7a47-55f3-988a-ea59058a9ef8',
      }),
    );
    const core = project(graph, 'a61db0cc-296c-553a-8614-66972d4c340a');
    const supply = core.graph
      .incoming('2948f16a-e867-5918-8953-f33479fd795e')
      .find(
        (edge) =>
          edge.kind === 'plays_role' &&
          core.collapsedPlaceholderIds.has(edge.sourceRef),
      );
    expect(supply).toBeDefined();
    expect(core.graph.getEntity(supply!.sourceRef)).toMatchObject({
      contextRef: '361a1a86-fd12-54ab-94b2-31aba914b6e7',
    });
    for (const p of [bank, core]) {
      const layout = computeFulfillmentLayout(p.graph, p);
      const edge = layout.edges.find(
        (e) => p.edgeOrigins.has(e.relationshipId) && e.kind === 'plays_role',
      )!;
      for (const [id, point] of [
        [edge.sourceRef, edge.route.startPoint],
        [edge.targetRef, edge.route.endPoint],
      ] as const) {
        const { worldBox: box, straddlesBoundary } = layout.nodeById.get(id)!;
        expect(
          point.x === box.x ||
            point.x === box.x + box.width ||
            point.y === box.y ||
            point.y === box.y + box.height,
        ).toBe(true);
        if (p.placeholders.has(id)) expect(straddlesBoundary).toBe(true);
      }
    }
  });
});
