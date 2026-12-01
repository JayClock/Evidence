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
  it('returns an empty, undimmed result without a target', () => {
    const highlight = computeHighlight({ graph, layout });

    expect(highlight.nodeIds.size).toBe(0);
    expect(highlight.dimmed).toBe(false);
    expect(isNodeDimmed(highlight, 'evidence.delivery-request')).toBe(false);
    expect(emptyHighlight().dimmed).toBe(false);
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
      'evidence.delivery-note',
      'evidence.delivery-request',
      'participant.product',
      'role.supplier',
    ]);
    expect([...highlight.edgeIds].sort()).toEqual([
      'relation.confirmation-references-request',
      'relation.note-references-confirmation',
      'relation.request-references-product',
    ]);
    expect([...highlight.contextIds]).toEqual(['context.product-procurement']);
    expect(isNodeDimmed(highlight, 'evidence.rfp')).toBe(true);
    expect(
      isEdgeDimmed(highlight, 'relation.note-references-confirmation'),
    ).toBe(false);
  });

  it('traces both request rows from a shared follow-up, its evidence role or either request', () => {
    const doc = createFixtureDocument();
    const first = 'evidence.delivery-confirmation';
    const request = 'evidence.delivery-request';
    const role = 'role.receipt';
    doc.entities.push(
      { ...doc.entities.find((e) => e.id === request)!, id: 'request.second' },
      {
        ...doc.entities.find((e) => e.id === first)!,
        id: 'confirmation.shared',
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'evidence',
        id: role,
        label: '回执',
        contextRef: 'context.product-procurement',
      },
    );
    for (const [sourceRef, targetRef] of [
      ['confirmation.shared', first],
      ['confirmation.shared', 'request.second'],
      [request, role],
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
        'evidence.delivery-note',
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
    }
  });

  it('treats a responsibility badge as the role it points at', () => {
    const highlight = computeHighlight({
      graph,
      layout,
      activeNodeId: 'role.buyer',
    });

    expect(highlight.nodeIds.has('participant.buyer')).toBe(true);
    expect(highlight.nodeIds.has('evidence.procurement-contract')).toBe(true);
  });

  it('emphasises an edge with both endpoints', () => {
    const highlight = computeHighlight({
      graph,
      layout,
      activeEdgeId: 'relation.note-references-confirmation',
    });

    expect([...highlight.nodeIds].sort()).toEqual([
      'evidence.delivery-confirmation',
      'evidence.delivery-note',
    ]);
    expect([...highlight.edgeIds]).toEqual([
      'relation.note-references-confirmation',
    ]);
    expect(highlight.contextIds.has('context.product-procurement')).toBe(true);
    expect(highlight.contextIds.has('context.product-sourcing')).toBe(false);
  });

  it('emphasises a context subtree and only its internal edges', () => {
    const highlight = computeHighlight({
      graph,
      layout,
      activeContextId: 'context.product-catalog',
    });

    expect([...highlight.contextIds]).toEqual(['context.product-catalog']);
    expect([...highlight.nodeIds].sort()).toEqual([
      'participant.product',
      'thing.inventory',
    ]);
    expect(highlight.edgeIds.size).toBe(0);
    expect(isContextDimmed(highlight, 'context.product-procurement')).toBe(
      true,
    );
  });

  it('degrades gracefully for unknown ids', () => {
    expect(
      computeHighlight({ graph, layout, activeNodeId: 'missing' }).nodeIds.size,
    ).toBe(0);
    expect(
      computeHighlight({ graph, layout, activeEdgeId: 'missing' }).dimmed,
    ).toBe(false);
    expect(
      computeHighlight({ graph, layout, activeContextId: 'missing' }).dimmed,
    ).toBe(false);
  });
});
