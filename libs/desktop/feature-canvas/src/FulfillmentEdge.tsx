import { RELATIONSHIP_FLOW_LABELS } from '@evidence-poc/evidence-schema';
import { EdgeLabelRenderer, type EdgeProps } from '@xyflow/react';
import './primaryFlow.css';

import { useCanvasInteraction } from './CanvasInteractionContext';
import {
  EDGE_STYLES,
  FLOW_EDGE_STYLES,
  TERMINAL_REMEDY_LABELS,
} from './colors';
import { pointOnRoute } from './edgeLabels';
import type {
  FulfillmentFlowEdge,
  PairLinkFlowEdge,
} from './useReactFlowAdapter';

const EDGE_COLOR = EDGE_STYLES.stroke;
const EDGE_HIGHLIGHT = EDGE_STYLES.highlighted;
const PAIR_LINK_COLOR = 'rgba(180, 54, 86, 0.55)';

const DIAGNOSTIC_COLOR = {
  block: '#b42318',
  warn: '#8d6200',
  info: '#2f5d8f',
} as const;

/**
 * One routed relationship.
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
    muted,
    diagnosticSeverity,
    terminalRemedyKind,
  } = data;

  const relationship = edge;
  const midpoint = pointOnRoute(relationship.points, 0.5);
  const points = relationship.points
    .map((point) => `${point.x},${point.y}`)
    .join(' ');
  const flowKind = relationship.flowKind ?? 'primary';
  const breach = flowKind !== 'primary';
  const terminal = flowKind === 'escalation' ? terminalRemedyKind : undefined;
  const flowLabel =
    terminal === undefined
      ? RELATIONSHIP_FLOW_LABELS[flowKind]
      : `救济终点 · ${TERMINAL_REMEDY_LABELS[terminal]}`;
  const badgeWidth = terminal === undefined ? 68 : 106;
  const flowColor = FLOW_EDGE_STYLES[flowKind].stroke;
  const primary = relationship.kind === 'references' && !breach;
  const stroke =
    breach || primary ? flowColor : highlighted ? EDGE_HIGHLIGHT : EDGE_COLOR;
  const strokeWidth =
    breach || primary
      ? FLOW_EDGE_STYLES[flowKind].width + (highlighted ? 0.5 : 0)
      : highlighted
        ? EDGE_STYLES.activeWidth
        : EDGE_STYLES.width;
  const strokeDasharray =
    flowKind === 'breach_compensation'
      ? FLOW_EDGE_STYLES.breach_compensation.dash
      : flowKind === 'escalation'
        ? undefined
        : primary
          ? undefined
          : relationship.dashed
            ? EDGE_STYLES.dashed
            : undefined;

  const opacity = outOfScope ? 0.15 : muted ? 0 : dimmed ? 0.16 : 1;
  const interactive = !outOfScope && !muted;

  return (
    <g
      data-edge-id={relationship.relationshipId}
      data-flow-kind={flowKind}
      data-terminal-remedy={terminal}
      opacity={opacity}
      tabIndex={interactive && hiddenLabels ? 0 : undefined}
      aria-label={
        hiddenLabels ? `${label}：${hiddenLabels.join('、')}` : undefined
      }
      onFocus={() => interactive && onHoverEdge(relationship.relationshipId)}
      onBlur={() => onHoverEdge(null)}
    >
      <title>{`${flowLabel}：${hiddenLabels?.join('、') ?? label}`}</title>
      {breach ? (
        <g
          transform={`translate(${midpoint.x}, ${midpoint.y - 14})`}
          style={{ pointerEvents: 'none' }}
        >
          <rect
            x={-badgeWidth / 2}
            y={-10}
            width={badgeWidth}
            height={18}
            rx={terminal === undefined ? 4 : 9}
            fill="var(--color-workbench-background, white)"
            stroke={flowColor}
          />
          <text textAnchor="middle" y={2} fontSize={10} fill={flowColor}>
            {flowLabel}
          </text>
        </g>
      ) : null}
      {diagnosticSeverity === null ? null : (
        <polyline
          points={points}
          fill="none"
          stroke={DIAGNOSTIC_COLOR[diagnosticSeverity]}
          strokeWidth={6}
          opacity={0.35}
          data-edge-diagnostic={relationship.relationshipId}
        />
      )}
      <polyline
        points={points}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeDasharray={strokeDasharray}
        style={{
          pointerEvents: interactive ? 'stroke' : 'none',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }}
        data-edge-line={relationship.relationshipId}
        onMouseEnter={() =>
          interactive && onHoverEdge(relationship.relationshipId)
        }
        onMouseLeave={() => interactive && onHoverEdge(null)}
      />
      {flowKind === 'escalation' ? (
        <polyline
          data-escalation-gap=""
          points={points}
          fill="none"
          stroke="white"
          strokeWidth={2}
          style={{ pointerEvents: 'none', strokeLinejoin: 'round' }}
        />
      ) : null}
      {primary ? (
        <polyline
          data-primary-pulse=""
          points={points}
          fill="none"
          stroke={flowColor}
          strokeWidth={1.5}
          strokeDasharray="2 26"
          className="evidence-primary-flow"
          style={{ pointerEvents: 'none' }}
        />
      ) : null}
      <EndArrow
        points={
          relationship.kind === 'references'
            ? [...relationship.points].reverse()
            : relationship.points
        }
        color={stroke}
        visible={true}
      />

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
                point={pointOnRoute(relationship.points, fraction)}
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
            stroke={flowColor}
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
 * The dashed link from a request's window to the result that answers it.
 *
 * It is not a relationship and must not read like one: thinner, dashed, without
 * an arrowhead or cardinality, so the modeler never mistakes a delivery claim
 * for a modeled citation.
 */
export const PairLinkEdge = ({ data }: EdgeProps<PairLinkFlowEdge>) => {
  if (data === undefined) return null;

  return (
    <polyline
      points={data.points}
      data-pair-link=""
      fill="none"
      stroke={PAIR_LINK_COLOR}
      strokeWidth={1}
      strokeDasharray="3 3"
      opacity={data.outOfScope ? 0.15 : 1}
      style={{ pointerEvents: 'none' }}
    />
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
  visible,
}: {
  points: readonly { x: number; y: number }[];
  color: string;
  visible: boolean;
}) => {
  const tip = points[points.length - 1];
  const previous = points[points.length - 2];

  if (!visible || tip === undefined || previous === undefined) return null;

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
