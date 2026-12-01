import { getSmoothStepPath, Position } from '@xyflow/react';
import type { Rect } from '@evidence-poc/evidence-canvas-interaction';
import type { RelationshipAST } from '@evidence-poc/evidence-schema';

/** How a change relates to the object the active model draws. */
export type OverlayChange = 'added' | 'removed' | 'modified';

/**
 * Marks the objects a pending agent patch touches.
 *
 * Rings only recolour objects the model already draws, so the picture stays the
 * model the user is editing rather than a proposal that has not been accepted.
 */
export interface ModelOverlay {
  marks: ReadonlyMap<string, OverlayChange>;
  edgeMarks: ReadonlyMap<string, OverlayChange>;
  removedEdges: readonly RelationshipAST[];
  contextRemovals: ReadonlyMap<string, { nodes: number; edges: number }>;
}

export const OVERLAY_COLOR: Record<OverlayChange, string> = {
  added: 'var(--color-success)',
  removed: 'var(--color-destructive)',
  modified: 'var(--color-warning)',
};

export const OVERLAY_LABEL: Record<OverlayChange, string> = {
  added: '本次补丁新增',
  removed: '本次补丁删除',
  modified: '本次补丁修改',
};

/**
 * A ring around an object the pending patch added, removed or changed.
 *
 * It renders in flow coordinates, so it has to be mounted inside the canvas's
 * viewport portal rather than on the screen.
 */
export const ChangeRing = ({
  id,
  label,
  box,
  change,
}: {
  id: string;
  label: string;
  box: Rect;
  change: OverlayChange;
}) => (
  <div
    aria-label={`${OVERLAY_LABEL[change]} ${label}`}
    data-overlay-change={change}
    data-overlay-node-id={id}
    className="pointer-events-none absolute rounded-md border-2"
    style={{
      left: box.x - 3,
      top: box.y - 3,
      width: box.width + 6,
      height: box.height + 6,
      borderColor: OVERLAY_COLOR[change],
      borderStyle:
        change === 'removed' || change === 'added' ? 'dashed' : 'solid',
    }}
  />
);

export const EdgeChangeHalo = ({
  id,
  change,
  path,
  guide = false,
}: {
  id: string;
  change: OverlayChange;
  path: string;
  guide?: boolean;
}) => (
  <path
    aria-hidden="true"
    data-overlay-edge-id={id}
    data-overlay-change={change}
    d={path}
    fill="none"
    stroke={OVERLAY_COLOR[change]}
    strokeWidth={guide ? 2.5 : 8}
    strokeDasharray={change === 'removed' ? '6 4' : undefined}
    strokeLinecap="round"
    strokeLinejoin="round"
    opacity={guide ? 0.9 : 0.32}
    vectorEffect="non-scaling-stroke"
    pointerEvents="none"
  />
);

/** Attach review guides to the visible endpoints of unrouted and deleted edges. */
export function edgeGuideBetween(source: Rect, target: Rect) {
  const sx = source.x + source.width / 2;
  const sy = source.y + source.height / 2;
  const tx = target.x + target.width / 2;
  const ty = target.y + target.height / 2;
  const horizontal = Math.abs(tx - sx) >= Math.abs(ty - sy);
  const forward = horizontal ? tx >= sx : ty >= sy;
  const direction = forward ? 1 : -1;
  const [path, x, y] = getSmoothStepPath({
    sourceX: sx + (horizontal ? (direction * source.width) / 2 : 0),
    sourceY: sy + (horizontal ? 0 : (direction * source.height) / 2),
    targetX: tx - (horizontal ? (direction * target.width) / 2 : 0),
    targetY: ty - (horizontal ? 0 : (direction * target.height) / 2),
    sourcePosition: horizontal
      ? forward
        ? Position.Right
        : Position.Left
      : forward
        ? Position.Bottom
        : Position.Top,
    targetPosition: horizontal
      ? forward
        ? Position.Left
        : Position.Right
      : forward
        ? Position.Top
        : Position.Bottom,
    borderRadius: 4,
  });
  return { path, point: { x, y } };
}
