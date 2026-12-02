import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import {
  computeFulfillmentLayout,
  computeHighlight,
  emptyHighlight,
  isContextDimmed,
  isEdgeDimmed,
  isNodeDimmed,
} from '../index.js';
import {
  createFixtureDocument,
  createFixtureModel,
} from '../../tests/support/fixtureModel.js';

const { graph, layout } = createFixtureModel();

describe('computeHighlight', () => {
  it('leaves nodes, edges and contexts undimmed without a selection', () => {
    const highlight = computeHighlight({ graph, layout, activeNodeId: null });

    expect(highlight).toEqual(emptyHighlight());
    expect(
      isNodeDimmed(highlight, '6ac6863c-9d02-5af7-a463-9c4021c495f4'),
    ).toBe(false);
    expect(isEdgeDimmed(highlight, 'relation.buyer-plays-role')).toBe(false);
    expect(
      isContextDimmed(highlight, 'b42f9151-623d-5450-b4a0-8d9713d923bf'),
    ).toBe(false);
  });

  it('emphasises a request’s confirmation chain alongside its immediate neighbours', () => {
    const highlight = computeHighlight({
      graph,
      layout,
      activeNodeId: '6ac6863c-9d02-5af7-a463-9c4021c495f4',
    });

    expect(highlight.dimmed).toBe(true);
    expect([...highlight.nodeIds].sort()).toEqual([
      '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
      '6ac6863c-9d02-5af7-a463-9c4021c495f4',
      '6b402d90-a772-5e64-a301-e5b2404b8ef3',
      'd1c8d619-49b7-5bbf-ab3e-c51a2d6f9182',
      'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
    ]);
    expect([...highlight.edgeIds].sort()).toEqual([
      'relation.confirmation-references-request',
      'relation.note-references-confirmation',
      'relation.request-references-product',
    ]);
    expect([...highlight.contextIds]).toEqual([
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
    ]);
    expect(
      isNodeDimmed(highlight, 'c9cbf8ff-62f8-579e-a7cb-78fd6930cd79'),
    ).toBe(true);
    expect(
      isEdgeDimmed(highlight, 'relation.note-references-confirmation'),
    ).toBe(false);
  });

  it('traces both request rows from a shared follow-up, its evidence role or either request', () => {
    const doc = createFixtureDocument();
    const first = '6b402d90-a772-5e64-a301-e5b2404b8ef3';
    const request = '6ac6863c-9d02-5af7-a463-9c4021c495f4';
    const role = '77c39b00-c635-5e6f-aa78-f8a9bedaa92d';
    doc.entities.push(
      {
        ...doc.entities.find((e) => e.id === request)!,
        id: '5e3bc1db-47fd-5d64-a134-d97689a17011',
      },
      {
        ...doc.entities.find((e) => e.id === first)!,
        id: '4fe3b07e-74fb-5c83-aff2-9dfa0daa66c8',
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'evidence',
        id: role,
        key: role,
        name: 'Receipt',
        label: '回执',
        contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
      },
    );
    for (const [sourceRef, targetRef] of [
      ['4fe3b07e-74fb-5c83-aff2-9dfa0daa66c8', first],
      [
        '4fe3b07e-74fb-5c83-aff2-9dfa0daa66c8',
        '5e3bc1db-47fd-5d64-a134-d97689a17011',
      ],
      [request, role],
      ['c9cbf8ff-62f8-579e-a7cb-78fd6930cd79', first], // Evidence in a different context cites this chain.
    ] as const)
      doc.relationships.push({
        type: 'relationship',
        kind: 'references',
        label: '引用',
        id: `${sourceRef}-${targetRef}`,
        sourceRef,
        targetRef,
      });
    const graph = createDomainGraph(doc);
    const layout = computeFulfillmentLayout(graph);
    for (const activeNodeId of [
      request,
      '5e3bc1db-47fd-5d64-a134-d97689a17011',
      '4fe3b07e-74fb-5c83-aff2-9dfa0daa66c8',
      role,
    ]) {
      const { nodeIds, edgeIds } = computeHighlight({
        graph,
        layout,
        activeNodeId,
      });
      for (const id of [
        request,
        first,
        '4fe3b07e-74fb-5c83-aff2-9dfa0daa66c8',
        '5e3bc1db-47fd-5d64-a134-d97689a17011',
        role,
        '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
      ])
        expect(nodeIds.has(id)).toBe(true);
      for (const id of [
        'relation.confirmation-references-request',
        `4fe3b07e-74fb-5c83-aff2-9dfa0daa66c8-${first}`,
        '4fe3b07e-74fb-5c83-aff2-9dfa0daa66c8-5e3bc1db-47fd-5d64-a134-d97689a17011',
        `${request}-${role}`,
      ])
        expect(edgeIds.has(id)).toBe(true);
      expect(nodeIds.has('c9cbf8ff-62f8-579e-a7cb-78fd6930cd79')).toBe(false);
      expect(edgeIds.has(`evidence.rfp-${first}`)).toBe(false);
    }
  });

  it('treats a responsibility badge as the role it points at', () => {
    const highlight = computeHighlight({
      graph,
      layout,
      activeNodeId: '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
    });

    expect(highlight.nodeIds.has('bab41fd4-d764-53a0-a8a0-5c0daca7879c')).toBe(
      true,
    );
    expect(highlight.nodeIds.has('4eb82518-e7e4-562a-a62b-694d6ed9f940')).toBe(
      true,
    );
    expect(highlight.nodeIds.has('6b402d90-a772-5e64-a301-e5b2404b8ef3')).toBe(
      true,
    );
    expect(
      isNodeDimmed(highlight, '6ac6863c-9d02-5af7-a463-9c4021c495f4'),
    ).toBe(true);
  });

  it('leaves the graph undimmed when the selected node is missing from the layout', () => {
    expect(
      computeHighlight({ graph, layout, activeNodeId: 'missing' }),
    ).toEqual({
      ...emptyHighlight(),
      activeNodeId: 'missing',
    });
  });
});
