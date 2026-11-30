import { EdgeLabelRenderer, type EdgeProps } from '@xyflow/react';

import { useCanvasInteraction } from './CanvasInteractionContext';
import { EDGE_STYLES } from './colors';
import { pointOnRoute } from './edgeLabels';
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
  const { onHoverEdge } = useCanvasInteraction();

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
  } = data;

  const midpoint = pointOnRoute(edge.points, 0.5);
  const points = edge.points.map((point) => `${point.x},${point.y}`).join(' ');
  const stroke = hoverRole
    ? EDGE_STYLES[hoverRole]
    : edge.kind === 'role_refs'
      ? EDGE_STYLES.role_refs
      : EDGE_STYLES.stroke;
  const opacity = outOfScope ? 0.15 : dimmed ? 0.16 : 1;
  const interactive = !outOfScope;

  return (
    <g
      data-edge-id={edge.relationshipId}
      data-edge-kind={edge.kind}
      data-hover-role={hoverRole ?? undefined}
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
      <polyline
        points={points}
        fill="none"
        stroke={stroke}
        strokeWidth={
          highlighted || hovered ? EDGE_STYLES.activeWidth : EDGE_STYLES.width
        }
        strokeDasharray={edge.dashed ? EDGE_STYLES.dashed : undefined}
        style={{
          pointerEvents: interactive ? 'stroke' : 'none',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }}
        data-edge-line={edge.relationshipId}
        onMouseEnter={() => interactive && onHoverEdge(edge.relationshipId)}
        onMouseLeave={() => interactive && onHoverEdge(null)}
      />
      {edge.arrow && <EndArrow points={edge.points} color={stroke} />}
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
}: {
  end: string;
  text: string;
  point: { x: number; y: number };
}) => {
  const width = Math.max(30, text.length * 6 + 10);

  return (
    <g
      data-cardinality-end={end}
      transform={`translate(${point.x}, ${point.y})`}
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
    <path
      d="M 0 0 L -8 4 L -8 -4 z"
      fill={color}
      transform={`translate(${tip.x}, ${tip.y}) rotate(${angle})`}
      style={{ pointerEvents: 'none' }}
      data-edge-arrow=""
    />
  );
};
