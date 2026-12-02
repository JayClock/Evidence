import {
  computePosition,
  limitShift,
  offset,
  shift,
  type Middleware,
  type Placement,
  type Platform,
  type Side,
} from '@floating-ui/core';
import {
  rect,
  rectBottom,
  rectRight,
  type Rect,
  type Size,
} from '../geometry.js';

export type CalloutPlacementSide = Side | 'docked';
export interface CalloutObstacle {
  readonly rect: Rect;
  readonly weight: 10 | 4 | 0.5;
}
export interface CalloutPlacementResult {
  readonly side: CalloutPlacementSide;
  readonly rect: Rect | null;
  readonly score: number;
}

const FALLBACK_PLACEMENTS = ['top', 'right', 'left'] as const;
const VIEWPORT_OVERFLOW_WEIGHT = 6;
const MAX_PENALTY_PER_AREA = 1.8;

function createWorldPlatform(
  anchorBox: Rect,
  calloutWorldSize: Size,
  safeViewportWorldRect: Rect,
): Platform {
  return {
    getElementRects: () => ({
      reference: anchorBox,
      floating: { x: 0, y: 0, ...calloutWorldSize },
    }),
    getClippingRect: () => safeViewportWorldRect,
    getDimensions: () => calloutWorldSize,
  };
}

function overlapArea(a: Rect, b: Rect) {
  return (
    Math.max(0, Math.min(rectRight(a), rectRight(b)) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(rectBottom(a), rectBottom(b)) - Math.max(a.y, b.y))
  );
}

/** Compare each side after shift so a clipped center can still win by sliding. */
function obstacleScoringFlip(
  scorePlacement: (box: Rect) => number,
): Middleware {
  let next = 0;
  let best: { placement: Placement; score: number } | undefined;
  return {
    name: 'obstacleScoringFlip',
    fn({ x, y, placement, rects: { floating } }) {
      const score = scorePlacement({ ...floating, x, y });
      if (score === 0) return {};
      if (!best || score < best.score) best = { placement, score };
      const fallback = FALLBACK_PLACEMENTS[next++];
      if (fallback) return { reset: { placement: fallback } };
      return best.placement === placement
        ? {}
        : { reset: { placement: best.placement } };
    },
  };
}

export async function placeStoryCallout({
  anchorBox,
  calloutWorldSize,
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
}): Promise<CalloutPlacementResult> {
  const gap = 12 / zoom;
  const { width, height } = calloutWorldSize;
  const area = width * height;
  const scorePlacement = (box: Rect) =>
    Math.max(0, area - overlapArea(box, safeViewportWorldRect)) *
      VIEWPORT_OVERFLOW_WEIGHT +
    obstacles.reduce(
      (sum, obstacle) =>
        sum + overlapArea(box, obstacle.rect) * obstacle.weight,
      0,
    );
  const { x, y, placement } = await computePosition(
    anchorBox,
    calloutWorldSize,
    {
      placement: 'bottom',
      platform: createWorldPlatform(
        anchorBox,
        calloutWorldSize,
        safeViewportWorldRect,
      ),
      middleware: [
        offset(({ placement }) =>
          placement === 'top' && hasTopActions ? gap + 36 / zoom : gap,
        ),
        shift({ limiter: limitShift({ crossAxis: false }) }),
        obstacleScoringFlip(scorePlacement),
      ],
    },
  );
  const box = rect(x, y, width, height);
  const score = scorePlacement(box);
  return score > area * MAX_PENALTY_PER_AREA
    ? { side: 'docked', rect: null, score }
    : { side: placement as Side, rect: box, score };
}
