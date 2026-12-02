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
    expect(isNodeDimmed(highlight, 'evidence.delivery-request')).toBe(false);
    expect(isEdgeDimmed(highlight, 'relation.buyer-plays-role')).toBe(false);
    expect(
      isContextDimmed(highlight, 'b42f9151-623d-5450-b4a0-8d9713d923bf'),
    ).toBe(false);
  });

  it('emphasises a request’s confirmation chain alongside its immediate neighbours', () => {
    const highlight = computeHighlight({
      graph,
      layout,
      activeNodeId: 'evidence.delivery-request',
    });

    expect(highlight.dimmed).toBe(true);
    expect([...highlight.nodeIds].sort()).toEqual([
      'evidence.delivery-confirmation',
      '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
      'evidence.delivery-request',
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
    expect(isNodeDimmed(highlight, 'evidence.rfp')).toBe(true);
    expect(
      isEdgeDimmed(highlight, 'relation.note-references-confirmation'),
    ).toBe(false);
  });

  it('traces both request rows from a shared follow-up, its evidence role or either request', () => {
    const doc = createFixtureDocument();
    const first = 'evidence.delivery-confirmation';
    const request = 'evidence.delivery-request';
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
      ['confirmation.shared', first],
      ['confirmation.shared', 'request.second'],
      [request, role],
      ['evidence.rfp', first], // Evidence in a different context cites this chain.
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
      'request.second',
      'confirmation.shared',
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
        'confirmation.shared',
        'request.second',
        role,
        '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
      ])
        expect(nodeIds.has(id)).toBe(true);
      for (const id of [
        'relation.confirmation-references-request',
        `confirmation.shared-${first}`,
        'confirmation.shared-request.second',
        `${request}-${role}`,
      ])
        expect(edgeIds.has(id)).toBe(true);
      expect(nodeIds.has('evidence.rfp')).toBe(false);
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
    expect(highlight.nodeIds.has('evidence.procurement-contract')).toBe(true);
    expect(highlight.nodeIds.has('evidence.delivery-confirmation')).toBe(true);
    expect(isNodeDimmed(highlight, 'evidence.delivery-request')).toBe(true);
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
