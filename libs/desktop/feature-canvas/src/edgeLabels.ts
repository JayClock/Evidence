import type { Point } from '@evidence-poc/evidence-canvas-interaction';

/** Keep a label off the elbows, including routes with extra collinear waypoints. */
export function longestSegmentMidpoint(points: readonly Point[]): Point {
  let start = points[0] ?? { x: 0, y: 0 };
  let midpoint = start;
  let longest = 0;
  let direction = '';
  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1]!;
    const end = points[i]!;
    if (end.x === previous.x && end.y === previous.y) continue;
    const next = `${Math.sign(end.x - previous.x)},${Math.sign(end.y - previous.y)}`;
    if (direction !== next) start = previous;
    direction = next;
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    if (length > longest) {
      longest = length;
      midpoint = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
    }
  }
  return midpoint;
}

/** Only folded runs use ranges. Separate visits to an ordinary edge keep their individual numbers. */
export function formatFlowSequences(
  sequences: readonly number[],
  folded: boolean,
): string {
  if (!folded) return sequences.join(', ');
  const ranges: string[] = [];
  for (let i = 0; i < sequences.length; i++) {
    const first = sequences[i]!;
    while (sequences[i + 1] === sequences[i]! + 1) i++;
    const last = sequences[i]!;
    ranges.push(first === last ? String(first) : `${first}–${last}`);
  }
  return ranges.join(', ');
}

/** Position along the routed polyline, not the midpoint of its end points. */
export const pointOnRoute = (
  points: readonly Point[],
  fraction: number,
): Point => {
  const lengths = points
    .slice(1)
    .map((point, index) =>
      Math.hypot(point.x - points[index]!.x, point.y - points[index]!.y),
    );
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let distance = total * Math.max(0, Math.min(1, fraction));
  for (let index = 0; index < lengths.length; index++) {
    const length = lengths[index]!;
    if (length === 0) continue;
    if (distance <= length) {
      const from = points[index]!;
      const to = points[index + 1]!;
      return {
        x: from.x + ((to.x - from.x) * distance) / length,
        y: from.y + ((to.y - from.y) * distance) / length,
      };
    }
    distance -= length;
  }
  return points.at(-1) ?? { x: 0, y: 0 };
};

/** Keep both end labels clickable when the route is shorter than two chips. */
export function cardinalityChipPositions(
  points: readonly Point[],
  bothVisible: boolean,
) {
  const source = pointOnRoute(points, 0.25);
  const target = pointOnRoute(points, 0.75);
  if (
    !bothVisible ||
    Math.abs(source.x - target.x) >= 40 ||
    Math.abs(source.y - target.y) >= 18
  )
    return { source, target };
  const offset = source.y <= target.y ? -10 : 10;
  return {
    source: { x: source.x, y: source.y + offset },
    target: { x: target.x, y: target.y - offset },
  };
}
