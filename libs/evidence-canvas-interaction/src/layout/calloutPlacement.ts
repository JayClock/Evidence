import {
  rect,
  rectBottom,
  rectCenter,
  rectRight,
  type Rect,
  type Size,
} from '../geometry.js';

export type CalloutPlacementSide =
  | 'bottom'
  | 'top'
  | 'right'
  | 'left'
  | 'docked';
export interface CalloutObstacle {
  readonly rect: Rect;
  readonly weight: 10 | 4 | 0.5;
}
export interface CalloutPlacementResult {
  readonly side: CalloutPlacementSide;
  readonly rect: Rect | null;
  readonly score: number;
}

function overlapArea(a: Rect, b: Rect) {
  return (
    Math.max(0, Math.min(rectRight(a), rectRight(b)) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(rectBottom(a), rectBottom(b)) - Math.max(a.y, b.y))
  );
}

export function placeStoryCallout({
  anchorBox,
  calloutWorldSize: { width, height },
  zoom,
  hasTopActions,
  obstacles,
  safeViewportWorldRect,
}: {
  readonly anchorBox: Rect;
  readonly calloutWorldSize: Size;
  readonly zoom: number;
  readonly hasTopActions: boolean;
  readonly obstacles: readonly CalloutObstacle[];
  readonly safeViewportWorldRect: Rect;
}): CalloutPlacementResult {
  const gap = 12 / zoom;
  const { x, y } = rectCenter(anchorBox);
  const candidates = [
    ['bottom', rect(x - width / 2, rectBottom(anchorBox) + gap, width, height)],
    [
      'top',
      rect(
        x - width / 2,
        anchorBox.y - gap - (hasTopActions ? 36 / zoom : 0) - height,
        width,
        height,
      ),
    ],
    ['right', rect(rectRight(anchorBox) + gap, y - height / 2, width, height)],
    ['left', rect(anchorBox.x - gap - width, y - height / 2, width, height)],
  ] as const;
  const area = width * height;
  let best: CalloutPlacementResult = {
    side: 'docked',
    rect: null,
    score: Infinity,
  };
  for (const [side, candidate] of candidates) {
    const score =
      (area - overlapArea(candidate, safeViewportWorldRect)) * 6 +
      obstacles.reduce(
        (sum, obstacle) =>
          sum + overlapArea(candidate, obstacle.rect) * obstacle.weight,
        0,
      );
    if (score < best.score) best = { side, rect: candidate, score };
  }
  return best.score > area * 1.8
    ? { side: 'docked', rect: null, score: best.score }
    : best;
}
