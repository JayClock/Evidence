import type {
  CanvasViewMode,
  ContextScope,
  DomainGraphLayout,
  FlowHighlightResult,
} from '@evidence-poc/evidence-canvas-interaction';
import {
  CATEGORY_TOKENS,
  FLOW_HIGHLIGHT_STYLES,
  FULFILLMENT_GROUP_STYLE,
} from './colors';

export const FulfillmentGroupOverlay = ({
  layout,
  viewMode,
  scope,
  flowHighlight,
}: {
  layout: DomainGraphLayout;
  viewMode: CanvasViewMode;
  scope?: ContextScope | null;
  flowHighlight?: FlowHighlightResult | null;
}) => {
  const opacity = (id: string, members: readonly string[]) => {
    const dimmed = flowHighlight
      ? !members.some((member) => flowHighlight.nodeIds.has(member))
      : scope && !scope.nodeIds.has(id);
    return dimmed ? FLOW_HIGHLIGHT_STYLES.dimOpacity : 1;
  };
  return (
    <div
      role="group"
      aria-label="权责履约框"
      className="pointer-events-none absolute select-none"
      style={{ width: layout.bounds.width, height: layout.bounds.height }}
    >
      {layout.fulfillmentGroups.map(({ requestId, label, box, nodeIds }) => (
        <div
          key={requestId}
          data-fulfillment-group={requestId}
          className="absolute rounded-md border border-dashed px-3 py-1 text-domain-evidence"
          style={{
            left: box.x,
            top: box.y,
            width: box.width,
            height: box.height,
            borderColor: FULFILLMENT_GROUP_STYLE.border,
            backgroundColor: FULFILLMENT_GROUP_STYLE.fill,
            opacity: opacity(requestId, nodeIds),
          }}
        >
          <h3 className="truncate text-xs font-semibold" title={label}>
            {label}
          </h3>
        </div>
      ))}
      {viewMode !== 'simplified' && layout.timelines.length > 0 && (
        <svg
          className="absolute inset-0"
          width={layout.bounds.width}
          height={layout.bounds.height}
          role="img"
          aria-label="时段与时刻时间线"
        >
          {layout.timelines.map(
            ({ sourceId, startX, endX, y, momentXs, nodeIds }) => (
              <g
                key={sourceId}
                data-timeline={sourceId}
                stroke={CATEGORY_TOKENS.evidence.stroke}
                fill={CATEGORY_TOKENS.evidence.stroke}
                opacity={opacity(sourceId, nodeIds)}
              >
                <path
                  d={`M ${startX} ${y - 4} v 8 M ${startX} ${y} H ${endX} m -6 -4 6 4 -6 4`}
                  fill="none"
                  strokeWidth={2}
                />
                {momentXs.map((x) => (
                  <circle key={x} cx={x} cy={y} r={4} />
                ))}
              </g>
            ),
          )}
        </svg>
      )}
    </div>
  );
};
