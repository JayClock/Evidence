import { rect, rectBottom, rectCenter, rectRight } from '../geometry.js';
import {
  layoutFreeRects,
  type FreeLayoutEdge,
  type FreeLayoutNode,
} from './webcolaFreeLayout.js';

const options = { gap: 40, offsetX: 24, offsetY: 60 };
const card = (id: string): FreeLayoutNode => ({ id, width: 180, height: 54 });
const edge = (
  sourceId: string,
  targetId: string,
  weight = 1,
): FreeLayoutEdge => ({ sourceId, targetId, weight });

function place(nodes: FreeLayoutNode[], edges: FreeLayoutEdge[]) {
  const result = layoutFreeRects(nodes, edges, options);
  const boxes = nodes.map(({ id, width, height }) => {
    const { x, y } = result.positions.get(id)!;
    expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
    return rect(x, y, width, height);
  });
  expect(Math.min(...boxes.map((box) => box.x))).toBe(options.offsetX);
  expect(Math.min(...boxes.map((box) => box.y))).toBe(options.offsetY);
  expect(Math.max(...boxes.map(rectRight)) - options.offsetX).toBe(
    result.width,
  );
  expect(Math.max(...boxes.map(rectBottom)) - options.offsetY).toBe(
    result.height,
  );
  for (const [i, box] of boxes.entries()) {
    for (const other of boxes.slice(i + 1)) {
      expect(
        Math.max(
          box.x - rectRight(other),
          other.x - rectRight(box),
          box.y - rectBottom(other),
          other.y - rectBottom(box),
        ),
      ).toBeGreaterThanOrEqual(options.gap);
    }
  }
  const distance = (a: string, b: string) => {
    const first = rectCenter(boxes[nodes.findIndex(({ id }) => id === a)]!);
    const second = rectCenter(boxes[nodes.findIndex(({ id }) => id === b)]!);
    return Math.hypot(first.x - second.x, first.y - second.y);
  };
  return { ...result, distance };
}

describe('synchronous free rectangle placement', () => {
  it('places zero or one node without layout iterations', () => {
    expect(layoutFreeRects([], [], options)).toEqual({
      positions: new Map(),
      width: 0,
      height: 0,
    });
    const node = card('solo');
    expect(layoutFreeRects([node], [], options)).toEqual({
      positions: new Map([
        ['solo', { x: options.offsetX, y: options.offsetY }],
      ]),
      width: node.width,
      height: node.height,
    });
  });

  it('is pixel-identical after reordering nodes and undirected links', () => {
    const nodes = ['wide', 'b', 'a', 'tall', 'isolated'].map(card);
    const edges = [
      edge('wide', 'b', 3),
      edge('b', 'a'),
      edge('tall', 'a', 0.5),
    ];
    expect(layoutFreeRects(nodes, edges, options)).toEqual(
      layoutFreeRects(
        [...nodes].reverse(),
        [...edges]
          .reverse()
          .map(({ sourceId, targetId, weight }) =>
            edge(targetId, sourceId, weight),
          ),
        options,
      ),
    );
  });

  it('leaves the full channel gap even around very different rectangle sizes', () => {
    place(
      [
        { id: 'large', width: 900, height: 400 },
        { id: 'wide', width: 1200, height: 20 },
        { id: 'tall', width: 20, height: 1200 },
        ...['a', 'b', 'c', 'd', 'isolated'].map(card),
      ],
      [
        edge('wide', 'large', 5),
        edge('large', 'tall'),
        edge('large', 'a'),
        edge('a', 'b'),
        edge('tall', 'c'),
        edge('c', 'd'),
      ],
    );
  });

  it('packs disconnected components and isolates while keeping linked cards close', () => {
    const nodes = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(card);
    const layout = place(nodes, [
      edge('a', 'b', 5),
      edge('c', 'd'),
      edge('d', 'e'),
    ]);
    expect(layout.width).toBeLessThan(4 * (180 + options.gap));
    expect(layout.height).toBeLessThan(7 * (54 + options.gap));
    expect(layout.distance('a', 'b')).toBeLessThan(layout.distance('a', 'g'));
    expect(layout.distance('a', 'b')).toBeLessThan(layout.distance('a', 'h'));
  });

  it('shortens ideal distances for stronger links', () => {
    const nodes = ['a', 'b'].map(card);
    const ordinary = place(nodes, [edge('a', 'b')]);
    const strong = place(nodes, [edge('a', 'b', 5)]);
    expect(strong.distance('a', 'b')).toBeLessThan(ordinary.distance('a', 'b'));
  });
});
