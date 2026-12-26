import { createDomainGraph } from '@evidence/model-core';
import { describe, expect, it } from 'vitest';
import {
  buildCanvasSemanticIndex,
  collapseContextProjection,
  computeContextMembership,
  computeContextScope,
  computeFulfillmentLayout,
  rectContainsRect,
  resolveCanvasIssueTarget,
  toSerializableLayout,
} from '../index.js';
import {
  createFixtureDocument,
  createFixtureModel,
} from '../../tests/support/fixtureModel.js';

const { graph, layout } = createFixtureModel();

it('looks up original objects, attributes, relationships and Contexts when they are folded', () => {
  const context = 'b42f9151-623d-5450-b4a0-8d9713d923bf';
  const request = '6ac6863c-9d02-5af7-a463-9c4021c495f4';
  const edge = 'relation.request-references-product';
  const projection = collapseContextProjection({
    graph,
    collapsedContextIds: new Set([context]),
  });
  expect(projection.hiddenOwners.get(request)).toBe(context);
  const collapsedEdge = [...projection.edgeOrigins].find(([, origins]) =>
    origins.relationshipIds.includes(edge),
  )?.[0];
  expect(collapsedEdge).toBeDefined();

  const index = buildCanvasSemanticIndex(graph);
  const membership = computeContextMembership(index, context)!;
  expect(membership.nodeIds.has(request)).toBe(true);
  expect(membership.edgeIds.has(edge)).toBe(true);
  expect(membership.edgeIds.has(collapsedEdge!)).toBe(false);
  expect(
    resolveCanvasIssueTarget(index, { targetNodeId: `${request}#expired_at` }),
  ).toEqual({ kind: 'node', id: request, attributeName: 'expired_at' });
  expect(
    resolveCanvasIssueTarget(index, { targetNodeId: `${request}#deleted` }),
  ).toEqual({ kind: 'node', id: request, attributeName: null });
  expect(
    resolveCanvasIssueTarget(index, {
      targetNodeId: edge,
      contextRef: context,
    }),
  ).toEqual({ kind: 'relationship', id: edge });
  expect(
    resolveCanvasIssueTarget(index, {
      targetNodeId: 'missing',
      contextRef: context,
    }),
  ).toEqual({ kind: 'context', id: context, attributeName: null });
  expect(
    resolveCanvasIssueTarget(index, { targetNodeId: collapsedEdge }),
  ).toBeNull();
});

describe('computeContextScope', () => {
  it('includes directly owned objects and one-hop neighbours without mutating the layout', () => {
    const before = JSON.stringify(toSerializableLayout(layout));
    const scope = computeContextScope(
      layout,
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
    )!;
    expect(scope.nodeIds.has('c9cbf8ff-62f8-579e-a7cb-78fd6930cd79')).toBe(
      false,
    );
    expect(scope.nodeIds.has('bab41fd4-d764-53a0-a8a0-5c0daca7879c')).toBe(
      true,
    );
    expect(scope.nodeIds.has('d1c8d619-49b7-5bbf-ab3e-c51a2d6f9182')).toBe(
      true,
    );
    expect(scope.nodeIds.has('5afa0590-beb3-53e9-a423-4578e2f61936')).toBe(
      false,
    );
    expect(scope.contextIds.has('f1ce3090-1166-55d6-ab37-36bcecda11bd')).toBe(
      true,
    );
    expect(scope.edgeIds.has('relation.request-references-product')).toBe(true);
    for (const id of scope.nodeIds)
      expect(
        rectContainsRect(scope.bounds, layout.nodeById.get(id)!.worldBox),
      ).toBe(true);
    expect(JSON.stringify(toSerializableLayout(layout))).toBe(before);
  });
  it('keeps an unsigned channel independent of the contract', () => {
    const scope = computeContextScope(
      layout,
      '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
    )!;
    expect(scope.contextIds).toEqual(
      new Set(['35c9520e-e827-5d80-9f42-d2a4e1ad217f']),
    );
    expect(scope.nodeIds.has('4eb82518-e7e4-562a-a62b-694d6ed9f940')).toBe(
      false,
    );
  });
  it('includes responsibility-only neighbours without inventing edges', () => {
    const document = createFixtureDocument();
    const inquiry = document.entities.find(
      (entity) => entity.id === 'c9cbf8ff-62f8-579e-a7cb-78fd6930cd79',
    )!;
    if (inquiry.category === 'evidence')
      inquiry.responsibleRoleRef = '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634';
    const scope = computeContextScope(
      computeFulfillmentLayout(createDomainGraph(document)),
      '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
    )!;
    expect(scope.nodeIds.has('9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634')).toBe(
      true,
    );
    expect(scope.edgeIds.size).toBe(0);
  });
  it('excludes unrelated edges between neighbours', () => {
    const document = createFixtureDocument();
    document.relationships.push({
      type: 'relationship',
      kind: 'references',
      id: 'relation.check-inventory',
      sourceRef: '6ac6863c-9d02-5af7-a463-9c4021c495f4',
      targetRef: '5afa0590-beb3-53e9-a423-4578e2f61936',
      label: '核对库存',
    });
    document.relationships.push({
      type: 'relationship',
      id: 'unrelated',
      kind: 'references',
      sourceRef: '5afa0590-beb3-53e9-a423-4578e2f61936',
      targetRef: 'd1c8d619-49b7-5bbf-ab3e-c51a2d6f9182',
      label: '外部关系',
    });
    const scope = computeContextScope(
      computeFulfillmentLayout(createDomainGraph(document)),
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
    )!;
    expect(scope.nodeIds.has('5afa0590-beb3-53e9-a423-4578e2f61936')).toBe(
      true,
    );
    expect(scope.nodeIds.has('d1c8d619-49b7-5bbf-ab3e-c51a2d6f9182')).toBe(
      true,
    );
    expect(scope.edgeIds.has('unrelated')).toBe(false);
  });
  it('returns null for cleared, missing and non-Context ids', () => {
    for (const id of [null, 'deleted', '6ac6863c-9d02-5af7-a463-9c4021c495f4'])
      expect(computeContextScope(layout, id)).toBeNull();
  });
});
