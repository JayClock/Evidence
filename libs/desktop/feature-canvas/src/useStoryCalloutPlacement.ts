import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  placeStoryCallout,
  safeViewportWorldRect,
  type CalloutObstacle,
  type DomainGraphLayout,
  type FlowHighlightResult,
  type Rect,
  type CollapsedContextProjection,
} from '@evidence-poc/evidence-canvas-interaction';
import { longestSegmentMidpoint } from './edgeLabels';
import { CALLOUT_WIDTH, calloutScale } from './StoryCalloutOverlay';

// The fork stack starts 4px below the card, with 24px buttons and 2px gaps.
const forkStackHeight = (count: number) => (count ? 2 + 26 * count : 0);

export function useStoryCalloutPlacement({
  flow,
  layout,
  viewport,
  placeholders,
  unboundContextRoles,
}: {
  flow: FlowHighlightResult | null;
  layout: DomainGraphLayout;
  viewport: Rect & { zoom: number };
  placeholders?: CollapsedContextProjection['placeholders'];
  unboundContextRoles: ReadonlySet<string>;
}) {
  const callout = flow?.activeCallout;
  const anchor = callout && layout.nodeById.get(callout.workObjectNodeId);
  const [height, setHeight] = useState(64);
  const [toolbarHeight, setToolbarHeight] = useState(0);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const hasFlow = !!flow;
  useLayoutEffect(() => {
    const el = toolbarRef.current;
    if (!el || !hasFlow) return;
    const measure = () => setToolbarHeight(el.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasFlow]);
  const { zoom } = viewport;
  const scale = calloutScale(zoom);
  const width = Math.min(CALLOUT_WIDTH, Math.max(1, viewport.width - 16));
  const obstacles = useMemo(() => {
    const items: CalloutObstacle[] = [];
    if (!callout || !flow || !anchor) return items;
    for (const { nodeId, worldBox } of layout.nodes) {
      const overlay = flow.nodeOverlays.get(nodeId);
      const role = overlay?.participantRole;
      if (nodeId !== anchor.nodeId)
        items.push({
          rect: worldBox,
          weight:
            role === 'actor' || role === 'recipient' ? 10 : overlay ? 4 : 0.5,
        });
      if (placeholders?.has(nodeId) || unboundContextRoles.has(nodeId))
        items.push({
          rect: { ...worldBox, y: worldBox.y - 36 / zoom, height: 36 / zoom },
          weight: 10,
        });
      if (overlay?.forks?.length)
        items.push({
          rect: {
            ...worldBox,
            y: worldBox.y + worldBox.height,
            height: forkStackHeight(overlay.forks.length),
          },
          weight: 4,
        });
    }
    for (const group of layout.contextGroups)
      items.push({ rect: group.titleBox, weight: 4 });
    for (const [id, edge] of flow.edgeOverlays) {
      if (!edge.badges.some((b) => b.sequence === callout.sequence)) continue;
      const path = layout.edgeById.get(id);
      if (!path) continue;
      const mid = longestSegmentMidpoint(path.points);
      const halfWidth = (8 + edge.badges.length * 8) / zoom;
      items.push({
        rect: {
          x: mid.x - halfWidth,
          y: mid.y - 10 / zoom,
          width: 2 * halfWidth,
          height: 20 / zoom,
        },
        weight: 10,
      });
    }
    return items;
  }, [layout, flow, anchor, callout, zoom, placeholders, unboundContextRoles]);
  const safe = safeViewportWorldRect(viewport);
  const extraTop = Math.max(0, 96 + toolbarHeight + 8 - 140) / zoom;
  // At distant zoom the clamped inverse scale would make the caption unreadable.
  const placement =
    anchor && scale * zoom >= 0.8
      ? placeStoryCallout({
          anchorBox: {
            ...anchor.worldBox,
            height:
              anchor.worldBox.height +
              forkStackHeight(
                flow?.nodeOverlays.get(anchor.nodeId)?.forks?.length ?? 0,
              ),
          },
          calloutWorldSize: { width: width * scale, height: height * scale },
          zoom,
          hasTopActions:
            !!placeholders?.has(anchor.nodeId) ||
            unboundContextRoles.has(anchor.nodeId),
          obstacles,
          safeViewportWorldRect: {
            ...safe,
            y: safe.y + extraTop,
            height: Math.max(0, safe.height - extraTop),
          },
        })
      : { side: 'docked' as const, rect: null, score: 0 };
  return { placement, scale, width, setHeight, toolbarRef };
}
