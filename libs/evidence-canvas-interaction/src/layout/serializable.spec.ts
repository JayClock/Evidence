import { createDomainGraph } from '@evidence/model-core';
import { createEmptyDomainModel } from '@evidence/schema';
import { createFixtureDocument } from '../../tests/support/fixtureModel.js';
import {
  EMPTY_GRAPH_LAYOUT,
  collapseContextProjection,
  computeFulfillmentLayout,
  toSerializableLayout,
} from '../index.js';

const computed = computeFulfillmentLayout(
  createDomainGraph(createFixtureDocument()),
  'standard',
);

describe('toSerializableLayout', () => {
  it('preserves local and absolute geometry without records or indexes', () => {
    const persisted = toSerializableLayout(computed);
    expect(persisted.nodes).toHaveLength(computed.nodes.length);
    const node = computed.nodes[0]!;
    expect(persisted.nodes[0]).toEqual({
      nodeId: node.nodeId,
      nodeType: node.nodeType,
      box: node.box,
      worldBox: node.worldBox,
      contextId: node.contextId,
    });
    expect(persisted.nodes[0]).not.toHaveProperty('entity');
    expect(persisted.contextGroups.map(({ nodeType }) => nodeType)).toEqual(
      computed.contextGroups.map(({ nodeType }) => nodeType),
    );
    expect(persisted.contextGroups[0]).not.toHaveProperty('entity');
    expect(persisted).not.toHaveProperty('nodeById');
    expect(persisted).not.toHaveProperty('edgeById');
    expect(persisted).not.toHaveProperty('contextGroupById');
  });
  it('survives JSON and preserves every relationship and pair route', () => {
    const persisted = toSerializableLayout(computed);
    expect(JSON.parse(JSON.stringify(persisted))).toEqual(persisted);
    expect(persisted.edges).toEqual(computed.edges);
    expect(persisted.fulfillmentPairs).toEqual(computed.fulfillmentPairs);
  });
  it('retains a generated placeholder type across a JSON round trip', () => {
    const doc = createEmptyDomainModel();
    doc.entities.push({
      type: 'entity',
      category: 'context',
      kind: 'contract',
      id: 'folded',
      key: 'folded',
      name: 'Folded',
      label: '折叠',
    });
    const projection = collapseContextProjection({
      graph: createDomainGraph(doc),
      collapsedContextIds: new Set(['folded']),
    });
    const layout = computeFulfillmentLayout(
      projection.graph,
      'simplified',
      projection,
    );
    const persisted = JSON.parse(JSON.stringify(toSerializableLayout(layout)));
    expect(persisted.nodes).toEqual([
      expect.objectContaining({
        nodeType: 'virtual.collapsed_context',
        box: expect.objectContaining({ width: 220, height: 82 }),
      }),
    ]);
    expect(persisted.nodes[0]).not.toHaveProperty('entity');
    expect(persisted.contextGroups).toEqual([]);
  });
  it('has zero extent when empty', () => {
    expect(EMPTY_GRAPH_LAYOUT.nodes).toEqual([]);
    expect(EMPTY_GRAPH_LAYOUT.bounds).toEqual({
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    });
  });
});
