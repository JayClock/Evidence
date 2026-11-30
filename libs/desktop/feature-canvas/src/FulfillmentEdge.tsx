import { EdgeLabelRenderer, useStore, type EdgeProps } from '@xyflow/react';

import { useCanvasInteraction } from './CanvasInteractionContext';
import {
  EDGE_STYLES,
  FLOW_HIGHLIGHT_STYLES,
  flowStrokeDasharray,
} from './colors';
import { longestSegmentMidpoint, pointOnRoute } from './edgeLabels';
import { FlowSequenceBadge } from './FlowSequenceBadge';
import type { FulfillmentFlowEdge } from './useReactFlowAdapter';

const DIAGNOSTIC_COLOR = {
  block: '#b42318',
  warn: '#8d6200',
  info: '#2f5d8f',
} as const;

/**
 * One routed edge.
 *
 * The polyline is the one the layout algorithm routed — orthogonal turns,
 * boundary styles and all — rather than a spline the engine invented between two
 * anchors. That is the whole division of labour: Evidence decides where a line
 * goes, React Flow decides how the viewport moves under it.
 */
export const FulfillmentEdge = ({ data }: EdgeProps<FulfillmentFlowEdge>) => {
  const { onHoverEdge, flowActive, isPlaying } = useCanvasInteraction();

  if (data === undefined) return null;

  const {
    edge,
    label,
    hiddenLabels,
    cardinality,
    highlighted,
    hovered,
    dimmed,
    outOfScope,
    hoverRole,
    diagnosticSeverity,
    flowOverlay,
    stepMuted,
    activeVisit,
  } = data;

  const midpoint = pointOnRoute(edge.points, 0.5);
  const direction = activeVisit ?? flowOverlay;
  const sideLink = flowOverlay?.participantLink;
  const progress = flowOverlay?.progressState;
  const activeSegment = !!flowOverlay && !sideLink && !stepMuted;
  const route = direction?.reversed ? [...edge.points].reverse() : edge.points;
  const tip = route.at(-1);
  const points = route.map((point) => `${point.x},${point.y}`).join(' ');
  const badgePoint = flowOverlay?.badges.length
    ? longestSegmentMidpoint(edge.points)
    : undefined;
  const stroke = sideLink
    ? EDGE_STYLES.plays_role
    : progress === 'blocked'
      ? FLOW_HIGHLIGHT_STYLES.frozenStroke
      : direction
        ? FLOW_HIGHLIGHT_STYLES[direction.role]
        : hoverRole
          ? EDGE_STYLES[hoverRole]
          : edge.kind === 'role_refs'
            ? EDGE_STYLES.role_refs
            : EDGE_STYLES.stroke;
  const opacity =
    outOfScope || (flowActive && dimmed)
      ? FLOW_HIGHLIGHT_STYLES.dimOpacity
      : sideLink
        ? 1
        : progress
          ? FLOW_HIGHLIGHT_STYLES[progress]
          : stepMuted
            ? FLOW_HIGHLIGHT_STYLES.flowStepDimOpacity
            : dimmed
              ? 0.16
              : 1;
  const interactive = !outOfScope;

  return (
    <g
      data-edge-id={edge.relationshipId}
      data-edge-kind={edge.kind}
      data-hover-role={hoverRole ?? undefined}
      data-flow-role={direction?.role}
      data-flow-progress={progress}
      data-participant-link={sideLink}
      opacity={opacity}
      tabIndex={interactive && hiddenLabels ? 0 : undefined}
      aria-label={
        hiddenLabels ? `${label}：${hiddenLabels.join('、')}` : undefined
      }
      onFocus={() => interactive && onHoverEdge(edge.relationshipId)}
      onBlur={() => onHoverEdge(null)}
    >
      <title>
        {hiddenLabels ? [label, ...hiddenLabels].join(' · ') : label}
      </title>
      {diagnosticSeverity === null ? null : (
        <polyline
          points={points}
          fill="none"
          stroke={DIAGNOSTIC_COLOR[diagnosticSeverity]}
          strokeWidth={6}
          opacity={0.35}
          data-edge-diagnostic={edge.relationshipId}
        />
      )}
      {activeSegment && (
        <polyline
          aria-hidden="true"
          pointerEvents="none"
          points={points}
          fill="none"
          stroke="white"
          strokeWidth={FLOW_HIGHLIGHT_STYLES.haloWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
      <polyline
        points={points}
        fill="none"
        stroke={stroke}
        vectorEffect={flowOverlay ? 'non-scaling-stroke' : undefined}
        strokeWidth={
          sideLink
            ? 1.5
            : highlighted || hovered
              ? EDGE_STYLES.activeWidth
              : EDGE_STYLES.width
        }
        strokeDasharray={
          sideLink
            ? EDGE_STYLES.dashed
            : progress === 'blocked'
              ? FLOW_HIGHLIGHT_STYLES.frozenDash
              : progress === 'upcoming'
                ? EDGE_STYLES.dashed
                : progress === 'completed'
                  ? undefined
                  : direction
                    ? flowStrokeDasharray(direction.role)
                    : edge.dashed
                      ? EDGE_STYLES.dashed
                      : undefined
        }
        style={{
          pointerEvents: interactive ? 'stroke' : 'none',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }}
        data-edge-line={edge.relationshipId}
        onMouseEnter={() => interactive && onHoverEdge(edge.relationshipId)}
        onMouseLeave={() => interactive && onHoverEdge(null)}
      />
      {activeSegment &&
        progress === 'active' &&
        direction?.role !== 'negative' && (
          <polyline
            aria-hidden="true"
            points={points}
            fill="none"
            stroke="white"
            strokeWidth={1.25}
            vectorEffect="non-scaling-stroke"
            strokeDasharray="3 17"
            strokeLinecap="round"
            opacity={direction?.role === 'shared' ? 0.5 : undefined}
            className="pointer-events-none hidden motion-safe:block motion-safe:animate-[evidence-flow-travel_1s_linear_infinite]"
            style={{
              animationIterationCount: isPlaying ? undefined : 1,
            }}
          />
        )}
      {(flowOverlay || edge.arrow) && !direction?.blocked && (
        <EndArrow points={route} color={stroke} />
      )}
      {tip && direction?.blocked && (
        <g transform={`translate(${tip.x}, ${tip.y})`}>
          <text
            style={{ scale: 'var(--flow-inverse-zoom, 1)' }}
            textAnchor="middle"
            dominantBaseline="central"
            stroke="white"
            strokeWidth={3}
            paintOrder="stroke"
            fill={FLOW_HIGHLIGHT_STYLES.negative}
            fontWeight="bold"
            fontSize={18}
            className="pointer-events-none"
          >
            ✕
          </text>
        </g>
      )}
      {flowOverlay && badgePoint && (
        <EdgeLabelRenderer>
          <div
            className="absolute z-[6]"
            style={{
              opacity,
              transform: `translate(-50%, -50%) translate(${badgePoint.x}px, ${badgePoint.y}px)`,
            }}
          >
            <FlowSequenceBadge
              steps={flowOverlay.badges}
              color={stroke}
              collapsedContextIds={flowOverlay.collapsedContextIds}
            />
          </div>
        </EdgeLabelRenderer>
      )}
      {cardinality.source === undefined && cardinality.target === undefined
        ? null
        : [
            {
              end: 'source',
              text: formatCardinality(cardinality.source),
              fraction: 0.25,
            },
            {
              end: 'target',
              text: formatCardinality(cardinality.target),
              fraction: 0.75,
            },
          ].map(({ end, text, fraction }) =>
            text === null ? null : (
              <CardinalityChip
                key={end}
                end={end}
                text={text}
                point={pointOnRoute(edge.points, fraction)}
                badgePoint={badgePoint}
                badgeCount={flowOverlay?.badges.length ?? 0}
              />
            ),
          )}
      {hovered && hiddenLabels ? (
        <EdgeLabelRenderer>
          <div
            className="pointer-events-none absolute max-w-72 rounded border border-workbench-border bg-evidence-panel p-2 text-xs text-workbench-body shadow-sm"
            style={{
              transform: `translate(-50%, -100%) translate(${midpoint.x}px, ${midpoint.y - 8}px)`,
            }}
          >
            <ul aria-label="已收起的关联对象">
              {hiddenLabels.map((name, index) => (
                <li key={index}>{name}</li>
              ))}
            </ul>
          </div>
        </EdgeLabelRenderer>
      ) : hovered ? (
        <g
          transform={`translate(${midpoint.x}, ${midpoint.y - 28})`}
          data-responsibility-popover=""
          style={{ pointerEvents: 'none' }}
        >
          <rect
            x={-130}
            y={-13}
            width={260}
            height={26}
            rx={5}
            fill="white"
            stroke={stroke}
          />
          <text y={3} fontSize={9} textAnchor="middle" fill={stroke}>
            {label.length > 36 ? `${label.slice(0, 35)}…` : label}
          </text>
        </g>
      ) : null}
    </g>
  );
};

const formatCardinality = (
  value: { min: number; max: number | 'many' } | undefined,
): string | null =>
  value === undefined
    ? null
    : `${value.min}..${value.max === 'many' ? 'N' : value.max}`;

const CardinalityChip = ({
  end,
  text,
  point,
  badgePoint,
  badgeCount,
}: {
  end: string;
  text: string;
  point: { x: number; y: number };
  badgePoint?: { x: number; y: number };
  badgeCount: number;
}) => {
  const width = Math.max(30, text.length * 6 + 10);
  const zoom = useStore((state) => (badgePoint ? state.transform[2] : 1));
  const clearance = 8 + 12 / zoom;
  const overlapsBadge =
    badgePoint &&
    Math.abs(point.x - badgePoint.x) <
      width / 2 + (4 + 10 * badgeCount) / zoom &&
    Math.abs(point.y - badgePoint.y) < clearance;
  const y = overlapsBadge
    ? badgePoint.y + (end === 'source' ? -clearance : clearance)
    : point.y;

  return (
    <g
      data-cardinality-end={end}
      transform={`translate(${point.x}, ${y})`}
      style={{ pointerEvents: 'none' }}
    >
      <title>{`${end === 'source' ? '源端基数' : '目标端基数'}：${text}`}</title>
      <rect
        x={-width / 2}
        y={-8}
        width={width}
        height={16}
        rx={3}
        fill="white"
        fillOpacity={0.95}
        stroke="#d0d5dd"
        strokeWidth={0.8}
      />
      <text
        y={3}
        fontSize={9}
        fontFamily="monospace"
        textAnchor="middle"
        fill="#475467"
      >
        {text}
      </text>
    </g>
  );
};

/**
 * The direction of a role assignment, drawn at the line's last point.
 *
 * React Flow gives every edge its own `<svg>`, so the old shared `<defs>`
 * marker would be one more document-wide id to keep unique. Two points and an
 * angle are cheaper and survive a route that ends mid-turn.
 */
const EndArrow = ({
  points,
  color,
}: {
  points: readonly { x: number; y: number }[];
  color: string;
}) => {
  const tip = points[points.length - 1];
  const previous = points[points.length - 2];

  if (tip === undefined || previous === undefined) return null;

  const angle =
    (Math.atan2(tip.y - previous.y, tip.x - previous.x) * 180) / Math.PI;

  return (
    <g
      fill={color}
      transform={`translate(${tip.x}, ${tip.y}) rotate(${angle})`}
      style={{ pointerEvents: 'none' }}
      data-edge-arrow=""
    >
      <path
        d="M 0 0 L -8 4 L -8 -4 z"
        style={{ scale: 'var(--flow-inverse-zoom, 1)' }}
      />
    </g>
  );
};
