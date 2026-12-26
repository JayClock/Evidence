import {
  rectCenter,
  rectContainsRect,
  unionRects,
  type Rect,
  type Point,
} from '../geometry.js';

export type CameraFollowMode = 'auto' | 'manual';
type Viewport = Rect & { zoom: number };
export interface CameraFollowDecision {
  readonly action: 'none' | 'pan' | 'pan_and_zoom';
  readonly center?: Point;
  readonly zoom?: number;
  readonly duration: number;
  readonly pacingBonusMs: number;
}
function safeViewportWorldRect(viewport: Viewport): Rect {
  return {
    x: (64 - viewport.x) / viewport.zoom,
    y: (140 - viewport.y) / viewport.zoom,
    width: Math.max(0, viewport.width - 128) / viewport.zoom,
    height: Math.max(0, viewport.height - 212) / viewport.zoom,
  };
}
const still = { action: 'none', duration: 0, pacingBonusMs: 0 } as const;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export const MIN_READING_ZOOM = 0.75;

export function computeReadingViewport(
  viewport: Viewport,
  receipt: Rect,
  relatedBoxes: readonly Rect[] = [],
): Point & { zoom: number } {
  const left = Math.min(16, viewport.width * 0.05);
  const right = viewport.width - left;
  const top = Math.min(24, viewport.height * 0.1);
  const bottom = viewport.height - Math.min(72, viewport.height * 0.25);
  const width = right - left;
  const height = bottom - top;
  const preferredZoom =
    viewport.zoom >= 0.9 && viewport.zoom <= 1 ? viewport.zoom : 1;
  const zoom = Math.max(
    MIN_READING_ZOOM,
    Math.min(preferredZoom, width / receipt.width, height / receipt.height),
  );

  const receiptCenter = rectCenter(receipt);
  let focus = receipt;
  let nearest = Infinity;
  for (const box of relatedBoxes) {
    if (box === receipt) continue;
    const candidate = unionRects(receipt, box);
    if (candidate.width * zoom > width || candidate.height * zoom > height)
      continue;
    const separation = distance(receiptCenter, rectCenter(box));
    if (separation >= nearest) continue;
    focus = candidate;
    nearest = separation;
  }

  const pan = (current: number, min: number, max: number) =>
    min > max || zoom !== viewport.zoom
      ? (min + max) / 2
      : Math.max(min, Math.min(max, current));
  return {
    x: pan(
      viewport.x,
      left - focus.x * zoom,
      right - (focus.x + focus.width) * zoom,
    ),
    y: pan(
      viewport.y,
      top - focus.y * zoom,
      bottom - (focus.y + focus.height) * zoom,
    ),
    zoom,
  };
}

export function computeCameraFollow({
  mode,
  workObjectBox,
  actorBox,
  viewport,
  speed,
  isPlaybackStart,
  reducedMotion,
}: {
  mode: CameraFollowMode;
  workObjectBox: Rect;
  actorBox: Rect | null;
  viewport: Viewport;
  speed: number;
  isPlaybackStart: boolean;
  reducedMotion: boolean;
}): CameraFollowDecision {
  if (mode === 'manual') return still;
  const safe = safeViewportWorldRect(viewport);
  if (!safe.width || !safe.height) return still;
  let focus = workObjectBox;
  if (
    actorBox &&
    distance(rectCenter(actorBox), rectCenter(workObjectBox)) <=
      (1.2 * viewport.width) / viewport.zoom
  )
    focus = unionRects(focus, actorBox);
  const zoomIn = isPlaybackStart && viewport.zoom < MIN_READING_ZOOM;
  if (
    !zoomIn &&
    viewport.zoom >= MIN_READING_ZOOM &&
    viewport.zoom <= 1.4 &&
    rectContainsRect(safe, focus)
  )
    return still;
  const center = rectCenter(focus);
  const currentCenter = {
    x: (viewport.width / 2 - viewport.x) / viewport.zoom,
    y: (viewport.height / 2 - viewport.y) / viewport.zoom,
  };
  const fitZoom = Math.min(
    (safe.width * viewport.zoom) / focus.width,
    (safe.height * viewport.zoom) / focus.height,
  );
  return {
    action: zoomIn ? 'pan_and_zoom' : 'pan',
    center,
    zoom: zoomIn ? Math.min(MIN_READING_ZOOM, fitZoom) : viewport.zoom,
    duration: reducedMotion ? 0 : speed === 5 ? 120 : speed === 2 ? 220 : 360,
    pacingBonusMs: distance(center, currentCenter) > 800 ? 400 : 0,
  };
}
