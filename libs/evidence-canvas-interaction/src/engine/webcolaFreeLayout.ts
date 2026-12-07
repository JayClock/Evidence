import * as cola from 'webcola';
import {
  boundsOfRects,
  rectsIntersect,
  type Point,
  type Rect,
} from '../geometry.js';

export interface FreeLayoutNode {
  readonly id: string;
  readonly width: number;
  readonly height: number;
}

export interface FreeLayoutEdge {
  readonly sourceId: string;
  readonly targetId: string;
  /** Summed weight of parallel edges between these nodes. */
  readonly weight: number;
}

export interface FreeLayoutOptions {
  readonly gap: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

export interface FreeLayoutResult {
  readonly positions: ReadonlyMap<string, Readonly<Point>>;
  /** Content size, excluding the offsets. */
  readonly width: number;
  readonly height: number;
}

/** Find the smallest move along one axis that clears all earlier boxes. */
function clearCoordinate(box: Rect, placed: readonly Rect[], axis: 'x' | 'y') {
  const [along, across, span] =
    axis === 'x'
      ? (['width', 'y', 'height'] as const)
      : (['height', 'x', 'width'] as const);
  const blocked = placed
    .filter(
      (other) =>
        box[across] < other[across] + other[span] &&
        other[across] < box[across] + box[span],
    )
    .map((other) => ({
      start: other[axis] - box[along],
      end: other[axis] + other[along],
    }));
  // A collision is an open interval: touching padded boxes is allowed.
  let before = box[axis];
  for (const { start, end } of blocked.sort((a, b) => b.end - a.end))
    if (before > start && before < end) before = start;
  let after = box[axis];
  for (const { start, end } of blocked.sort((a, b) => a.start - b.start))
    if (after > start && after < end) after = end;
  return box[axis] - before <= after - box[axis] ? before : after;
}

/** WebCola placement only; the canvas router owns all edge geometry. */
export function layoutFreeRects(
  nodes: readonly FreeLayoutNode[],
  edges: readonly FreeLayoutEdge[],
  { gap, offsetX, offsetY }: FreeLayoutOptions,
): FreeLayoutResult {
  const positions = new Map<string, Point>();
  if (!nodes.length) return { positions, width: 0, height: 0 };
  if (nodes.length === 1) {
    const { id, width, height } = nodes[0]!;
    positions.set(id, { x: offsetX, y: offsetY });
    return { positions, width, height };
  }

  const ordered = [...nodes].sort((a, b) => a.id.localeCompare(b.id));
  const index = new Map(ordered.map(({ id }, i) => [id, i]));
  const columns = Math.ceil(Math.sqrt(ordered.length));
  const cellWidth = ordered.reduce(
    (max, node) => Math.max(max, node.width + gap),
    0,
  );
  const cellHeight = ordered.reduce(
    (max, node) => Math.max(max, node.height + gap),
    0,
  );
  const seeds = ordered.map((_, i) => ({
    x: ((i % columns) + 0.5) * cellWidth,
    // Stagger the rows so even a single linked pair can move on both axes.
    y: (Math.floor(i / columns) + 0.5 + ((i % columns) % 2) * 0.2) * cellHeight,
  }));
  const colaNodes = ordered.map(({ width, height }, i) => ({
    ...seeds[i]!,
    width: width + gap,
    height: height + gap,
  }));
  const links = edges
    .flatMap(({ sourceId, targetId, weight }) => {
      const a = index.get(sourceId);
      const b = index.get(targetId);
      if (a === undefined || b === undefined || a === b) return [];
      const source = Math.min(a, b);
      const target = Math.max(a, b);
      const from = colaNodes[source]!;
      const to = colaNodes[target]!;
      const minDistance =
        Math.min(from.width + to.width, from.height + to.height) / 2;
      const compactness = Math.max(0.75, 1 - 0.08 * Math.max(0, weight - 1));
      return [
        {
          source,
          target,
          length: Math.max(minDistance, (minDistance + gap) * compactness),
          weight: Math.min(1, weight),
        },
      ];
    })
    .sort((a, b) => a.source - b.source || a.target - b.target);

  // The package root is CommonJS; its Layout export works in Node and Vite.
  new cola.Layout()
    .size([
      columns * cellWidth,
      Math.ceil(ordered.length / columns) * cellHeight,
    ])
    .nodes(colaNodes)
    .links(links)
    .linkDistance((link) => link.length!)
    .avoidOverlaps(true)
    .handleDisconnected(true)
    .convergenceThreshold(1e-3)
    .start(30, 0, 25, 0, false);

  // Component packing and rounding can reintroduce collisions. Check each
  // snapped box against earlier ones and move only as far as necessary.
  const placed: Rect[] = [];
  const boxes = ordered.map(({ width, height }, i) => {
    const { x, y } = colaNodes[i]!;
    const box = {
      x: Math.round((Number.isFinite(x) ? x : seeds[i]!.x) - width / 2),
      y: Math.round((Number.isFinite(y) ? y : seeds[i]!.y) - height / 2),
      width: Math.ceil(width + gap),
      height: Math.ceil(height + gap),
    };
    if (placed.some((other) => rectsIntersect(box, other))) {
      const clearX = clearCoordinate(box, placed, 'x');
      const clearY = clearCoordinate(box, placed, 'y');
      if (Math.abs(clearX - box.x) <= Math.abs(clearY - box.y)) box.x = clearX;
      else box.y = clearY;
    }
    placed.push(box);
    return { x: box.x, y: box.y, width, height };
  });
  const bounds = boundsOfRects(boxes)!;
  for (const [i, box] of boxes.entries())
    positions.set(ordered[i]!.id, {
      x: box.x - bounds.x + offsetX,
      y: box.y - bounds.y + offsetY,
    });
  return { positions, width: bounds.width, height: bounds.height };
}
