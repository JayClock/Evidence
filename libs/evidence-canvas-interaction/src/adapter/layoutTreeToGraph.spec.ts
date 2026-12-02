import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { createFixtureDocument } from '../../tests/support/fixtureModel.js';
import { relationshipEdgeId } from './domainToLayoutTree.js';
import type { LayoutTreeNode } from './layoutTree.js';
import { layoutTreeToGraph } from './layoutTreeToGraph.js';

const relationshipId = 'relation.confirmation-references-request';
const graph = createDomainGraph(createFixtureDocument());
const rootOf = (): LayoutTreeNode => ({
  id: 'root',
  width: 800,
  height: 600,
  children: [
    {
      id: '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
      x: 20,
      y: 30,
      width: 700,
      height: 500,
      children: [
        {
          id: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
          x: 40,
          y: 60,
          width: 600,
          height: 400,
          children: [
            {
              id: '6ac6863c-9d02-5af7-a463-9c4021c495f4',
              x: 10,
              y: 20,
              width: 100,
              height: 60,
            },
            {
              id: '6b402d90-a772-5e64-a301-e5b2404b8ef3',
              x: 200,
              y: 20,
              width: 100,
              height: 60,
            },
          ],
          edges: [
            {
              id: relationshipEdgeId(relationshipId),
              sourceId: '6b402d90-a772-5e64-a301-e5b2404b8ef3',
              targetId: '6ac6863c-9d02-5af7-a463-9c4021c495f4',
              points: [
                { x: 200, y: 50 },
                { x: 150, y: 50 },
                { x: 150, y: 50 },
                { x: 110, y: 50 },
              ],
            },
          ],
        },
      ],
    },
  ],
});

describe('journey tree extraction', () => {
  it('preserves local boxes, offsets world geometry and removes duplicate route points', () => {
    const result = layoutTreeToGraph(rootOf(), graph);
    expect(
      result.nodeById.get('6ac6863c-9d02-5af7-a463-9c4021c495f4'),
    ).toMatchObject({
      box: { x: 10, y: 20 },
      worldBox: { x: 70, y: 110 },
      contextId: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
    });
    expect(
      result.contextGroupById.get('b42f9151-623d-5450-b4a0-8d9713d923bf'),
    ).toMatchObject({
      box: { x: 40, y: 60 },
      worldBox: { x: 60, y: 90 },
      depth: 1,
      parentContextId: '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
    });
    expect(result.edgeById.get(relationshipId)?.points).toEqual([
      { x: 260, y: 140 },
      { x: 210, y: 140 },
      { x: 170, y: 140 },
    ]);
  });

  it('rejects missing routes rather than inventing geometry', () => {
    const root = rootOf();
    delete root.children![0]!.children![0]!.edges![0]!.points;
    expect(() => layoutTreeToGraph(root, graph)).toThrow(
      'Journey route is missing',
    );
  });
});
