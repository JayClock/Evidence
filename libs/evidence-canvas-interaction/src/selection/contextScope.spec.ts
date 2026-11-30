import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { describe, expect, it } from 'vitest';
import {
  computeContextScope,
  computeFulfillmentLayout,
  rectContainsRect,
  toSerializableLayout,
} from '../index.js';
import {
  createFixtureDocument,
  createFixtureModel,
} from '../../tests/support/fixtureModel.js';

const { layout } = createFixtureModel();

describe('computeContextScope', () => {
  it('includes descendants and one-hop neighbours without mutating the layout', () => {
    const before = JSON.stringify(toSerializableLayout(layout));
    const scope = computeContextScope(layout, 'context.product-procurement')!;
    expect([...scope.subtreeContextIds].sort()).toEqual([
      'context.product-procurement',
      'context.product-sourcing',
    ]);
    expect(scope.nodeIds.has('participant.buyer')).toBe(true);
    expect(scope.nodeIds.has('participant.product')).toBe(true);
    expect(scope.nodeIds.has('thing.inventory')).toBe(false);
    expect(scope.contextIds.has('context.product-catalog')).toBe(true);
    expect(scope.edgeIds.has('relation.request-references-product')).toBe(true);
    for (const id of scope.nodeIds)
      expect(
        rectContainsRect(scope.bounds, layout.nodeById.get(id)!.worldBox),
      ).toBe(true);
    expect(JSON.stringify(toSerializableLayout(layout))).toBe(before);
  });
  it('does not pull a parent Context’s objects into a child scope', () => {
    const scope = computeContextScope(layout, 'context.product-sourcing')!;
    expect(scope.contextIds.has('context.product-procurement')).toBe(true);
    expect(scope.subtreeContextIds.has('context.product-procurement')).toBe(
      false,
    );
    expect(scope.nodeIds.has('evidence.procurement-contract')).toBe(false);
  });
  it('includes responsibility-only neighbours without inventing edges', () => {
    const document = createFixtureDocument();
    const inquiry = document.entities.find(
      (entity) => entity.id === 'evidence.rfp',
    )!;
    if (inquiry.category === 'evidence')
      inquiry.responsibleRoleRef = 'role.buyer';
    const scope = computeContextScope(
      computeFulfillmentLayout(createDomainGraph(document)),
      'context.product-sourcing',
    )!;
    expect(scope.nodeIds.has('role.buyer')).toBe(true);
    expect(scope.edgeIds.size).toBe(0);
  });
  it('excludes unrelated edges between neighbours', () => {
    const document = createFixtureDocument();
    document.relationships.push({
      type: 'relationship',
      kind: 'references',
      id: 'relation.check-inventory',
      sourceRef: 'evidence.delivery-request',
      targetRef: 'thing.inventory',
      label: '核对库存',
    });
    document.relationships.push({
      type: 'relationship',
      id: 'unrelated',
      kind: 'references',
      sourceRef: 'thing.inventory',
      targetRef: 'participant.product',
      label: '外部关系',
    });
    const scope = computeContextScope(
      computeFulfillmentLayout(createDomainGraph(document)),
      'context.product-procurement',
    )!;
    expect(scope.nodeIds.has('thing.inventory')).toBe(true);
    expect(scope.nodeIds.has('participant.product')).toBe(true);
    expect(scope.edgeIds.has('unrelated')).toBe(false);
  });
  it('returns null for cleared, missing and non-Context ids', () => {
    for (const id of [null, 'deleted', 'evidence.delivery-request'])
      expect(computeContextScope(layout, id)).toBeNull();
  });
});
