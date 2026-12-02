import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { describe, expect, it, vi } from 'vitest';
import { createFixtureDocument } from '../../tests/support/fixtureModel.js';
import {
  normalizeRect,
  rect,
  rectsIntersect,
  type Point,
  type Rect,
} from '../geometry.js';
import { routeOrthogonalEdges } from './libavoidRouter.js';

const edge = (
  id: string,
  sourceId: string,
  targetId: string,
  required = true,
) => ({ id, sourceId, targetId, required });
const a = rect(40, 40, 60, 60);
const b = rect(260, 40, 60, 60);

function expectClearOrthogonalRoute(points: Point[], ...obstacles: Rect[]) {
  expect(points.length).toBeGreaterThanOrEqual(2);
  for (let i = 1; i < points.length; i++) {
    const start = points[i - 1]!;
    const end = points[i]!;
    expect(start).not.toEqual(end);
    expect(start.x === end.x || start.y === end.y).toBe(true);
    const segment = normalizeRect(start, end);
    for (const obstacle of obstacles)
      expect(rectsIntersect(segment, obstacle)).toBe(false);
  }
}

describe('routeOrthogonalEdges', () => {
  it('routes orthogonally around buffered cards and lands on both card faces', () => {
    const block = rect(140, 15, 80, 100);
    const boxes = new Map([
      ['a', a],
      ['b', b],
      ['block', block],
    ]);
    const routes = routeOrthogonalEdges({
      boxes,
      cards: new Set(boxes.keys()),
      edges: [edge('ab', 'a', 'b')],
    });
    const points = routes.get('ab')!;
    expectClearOrthogonalRoute(points, a, b, rect(128, 3, 104, 124));
    expect(points[0]).toEqual({ x: 70, y: 100 });
    expect(points.at(-1)).toEqual({ x: 290, y: 100 });
  });

  it('nudges business edges and architecture edges into separate parallel lanes', () => {
    const boxes = new Map([
      ['a', a],
      ['b', b],
    ]);
    const routes = routeOrthogonalEdges({
      boxes,
      cards: new Set(boxes.keys()),
      edges: [
        edge('one', 'a', 'b'),
        edge('two', 'a', 'b'),
        edge('rule', 'a', 'b', false),
      ],
    });
    const lanes = [...routes.values()].map((points) => {
      expect(points).toHaveLength(2);
      expect(points[0]?.x).toBe(100);
      expect(points[1]?.x).toBe(260);
      expect(points[0]?.y).toBe(points[1]?.y);
      return points[0]?.y;
    });
    expect(new Set(lanes).size).toBe(3);
  });

  it('keeps a context interior open to unrelated connectors', () => {
    const boxes = new Map([
      ['a', a],
      ['b', b],
      ['context', rect(120, 20, 120, 120)],
    ]);
    const routes = routeOrthogonalEdges({
      boxes,
      cards: new Set(['a', 'b']),
      edges: [edge('ab', 'a', 'b')],
    });
    expect(routes.get('ab')).toEqual([
      { x: 100, y: 70 },
      { x: 260, y: 70 },
    ]);
  });

  it('skips a context face occupied by a straddling role', () => {
    const frame = rect(100, 20, 200, 160);
    const role = rect(80, 70, 50, 60);
    const boxes = new Map([
      ['frame', frame],
      ['role', role],
      ['outside', rect(0, 70, 40, 60)],
    ]);
    const routes = routeOrthogonalEdges({
      boxes,
      cards: new Set(['role', 'outside']),
      edges: [edge('reference', 'frame', 'outside')],
    });
    const points = routes.get('reference')!;
    expectClearOrthogonalRoute(points, role);
    expect(points[0]).toEqual({ x: 200, y: 20 });
  });

  it('clears the controls above a placeholder in a tight gap', () => {
    const placeholder = rect(140, 140, 60, 60);
    const upper = rect(140, 30, 60, 70);
    const boxes = new Map([
      ['upper', upper],
      ['placeholder', placeholder],
      ['b', b],
    ]);
    const routes = routeOrthogonalEdges({
      boxes,
      cards: new Set(boxes.keys()),
      topControls: new Set(['placeholder']),
      edges: [
        edge('link', 'upper', 'placeholder'),
        edge('other', 'b', 'placeholder'),
      ],
    });
    for (const points of routes.values()) {
      expectClearOrthogonalRoute(
        points,
        upper,
        placeholder,
        rect(140, 104, 60, 36),
      );
      expect(points.at(-1)?.y).toBeGreaterThan(placeholder.y);
    }
  });

  it('uses two separate faces for a self-loop alongside the node’s other edges', () => {
    const boxes = new Map([
      ['a', a],
      ['b', b],
    ]);
    const routes = routeOrthogonalEdges({
      boxes,
      cards: new Set(boxes.keys()),
      edges: [edge('loop', 'a', 'a'), edge('ab', 'a', 'b')],
    });
    const points = routes.get('loop')!;
    expectClearOrthogonalRoute(points, a, b);
    expect(points[0]?.x).toBe(a.x);
    expect(points.at(-1)?.y).toBe(a.y);
  });

  it('omits unroutable architecture edges and releases each transaction, including failures', () => {
    const boxes = new Map([
      ['a', a],
      ['b', b],
    ]);
    const input = { boxes, cards: new Set(boxes.keys()) };
    for (let i = 0; i < 25; i++) {
      expect(() =>
        routeOrthogonalEdges({
          ...input,
          edges: [edge('invalid', 'a', 'missing')],
        }),
      ).toThrow('No clear route from a to missing');
      const routes = routeOrthogonalEdges({
        ...input,
        edges: [edge('ab', 'a', 'b'), edge('invalid', 'a', 'missing', false)],
      });
      expect([...routes.keys()]).toEqual(['ab']);
    }
  });

  it('requires explicit initialization before computing even an empty layout', async () => {
    vi.resetModules();
    const { computeFulfillmentLayout } = await import('./fulfillmentLayout.js');
    const {
      CanvasRoutingRuntimeNotInitializedError,
      initCanvasRoutingRuntime,
      isCanvasRoutingRuntimeReady,
    } = await import('./routerRuntime.js');
    const graph = createDomainGraph({
      ...createFixtureDocument(),
      entities: [],
      relationships: [],
    });
    expect(isCanvasRoutingRuntimeReady()).toBe(false);
    expect(() => computeFulfillmentLayout(graph)).toThrow(
      CanvasRoutingRuntimeNotInitializedError,
    );
    const initialization = initCanvasRoutingRuntime();
    expect(initCanvasRoutingRuntime()).toBe(initialization);
    await initialization;
    expect(isCanvasRoutingRuntimeReady()).toBe(true);
    expect(computeFulfillmentLayout(graph).edges).toEqual([]);
  });
});
