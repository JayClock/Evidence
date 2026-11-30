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
export function safeViewportWorldRect(viewport: Viewport): Rect {
  return {
    x: (64 - viewport.x) / viewport.zoom,
    y: (140 - viewport.y) / viewport.zoom,
    width: Math.max(0, viewport.width - 128) / viewport.zoom,
    height: Math.max(0, viewport.height - 212) / viewport.zoom,
  };
}
const still = { action: 'none', duration: 0, pacingBonusMs: 0 } as const;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function computeCameraFollow({
  mode,
  workObjectBox,
  calloutBox,
  actorBox,
  viewport,
  speed,
  isPlaybackStart,
  reducedMotion,
}: {
  mode: CameraFollowMode;
  workObjectBox: Rect;
  calloutBox: Rect | null;
  actorBox: Rect | null;
  viewport: Viewport;
  speed: number;
  isPlaybackStart: boolean;
  reducedMotion: boolean;
}): CameraFollowDecision {
  if (mode === 'manual') return still;
  const safe = safeViewportWorldRect(viewport);
  if (!safe.width || !safe.height) return still;
  let focus = calloutBox
    ? unionRects(workObjectBox, calloutBox)
    : workObjectBox;
  if (
    actorBox &&
    distance(rectCenter(actorBox), rectCenter(workObjectBox)) <=
      (1.2 * viewport.width) / viewport.zoom
  )
    focus = unionRects(focus, actorBox);
  const minPlayZoom = 0.75;
  const zoomIn = isPlaybackStart && viewport.zoom < minPlayZoom;
  if (
    !zoomIn &&
    viewport.zoom >= minPlayZoom &&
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
    zoom: zoomIn ? Math.min(minPlayZoom, fitZoom) : viewport.zoom,
    duration: reducedMotion ? 0 : speed === 5 ? 120 : speed === 2 ? 220 : 360,
    pacingBonusMs: distance(center, currentCenter) > 800 ? 400 : 0,
  };
}
