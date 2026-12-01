import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
} from '@evidence-poc/desktop-ui-kit';
import {
  nextCardinality,
  cardinalityLabel,
} from '@evidence-poc/desktop-contracts/canvas';
import { diagnosticColor } from './diagnosticIndex';
import { EdgeLabelRenderer, useStore, type EdgeProps } from '@xyflow/react';

import { useCanvasInteraction } from './CanvasInteractionContext';
import {
  EDGE_STYLES,
  FLOW_HIGHLIGHT_STYLES,
  flowStrokeDasharray,
} from './colors';
import {
  cardinalityChipPositions,
  longestSegmentMidpoint,
  pointOnRoute,
} from './edgeLabels';
import { FlowSequenceBadge } from './FlowSequenceBadge';
import type { FulfillmentFlowEdge } from './useReactFlowAdapter';

/**
 * One routed edge.
 *
 * The polyline is the one the layout algorithm routed — orthogonal turns,
 * boundary styles and all — rather than a spline the engine invented between two
 * anchors. That is the whole division of labour: Evidence decides where a line
 * goes, React Flow decides how the viewport moves under it.
 */
export const FulfillmentEdge = ({ data }: EdgeProps<FulfillmentFlowEdge>) => {
  const {
    onHoverEdge,
    flowActive,
    isPlaying,
    onSelectEdge,
    onQuickMutate,
    onDispatchIntent,
    onInspect,
    viewMode,
    graph,
  } = useCanvasInteraction();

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
  const points = route.map((point) => `${point.x},${point.y}`).join(' ');
  const badgePoint = flowOverlay?.badges.length
    ? longestSegmentMidpoint(edge.points)
    : undefined;
  const stroke =
    data.selected && !flowActive
      ? 'var(--color-primary)'
      : sideLink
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
            : dimmed && !hovered
              ? 0.16
              : 1;
  const interactive = !outOfScope;

  const selectable = interactive && data.modeled && !flowActive;
  const quick = selectable ? onQuickMutate : undefined;
  const editableCardinality =
    !!quick && data.canSetCardinality && viewMode !== 'simplified';
  const showUnset = editableCardinality && data.selected;
  const cardinalityPoints =
    cardinality.source || cardinality.target || showUnset
      ? cardinalityChipPositions(
          edge.points,
          showUnset || !!(cardinality.source && cardinality.target),
        )
      : null;
  const select = () => onSelectEdge(edge.relationshipId);
  const cycle = (end: 'source' | 'target') =>
    quick?.updateCardinality({
      relationshipId: edge.relationshipId,
      end,
      cardinality: nextCardinality(
        end === 'source'
          ? modelEdge?.sourceCardinality
          : modelEdge?.targetCardinality,
      ),
    });
  const modelEdge = graph.getRelationship(edge.relationshipId);
  const line = (
    <g
      data-selected={data.selected || undefined}
      data-edge-id={edge.relationshipId}
      data-edge-kind={edge.kind}
      data-hover-role={hoverRole ?? undefined}
      data-flow-role={direction?.role}
      data-flow-progress={progress}
      data-participant-link={sideLink}
      opacity={opacity}
      tabIndex={selectable || (interactive && hiddenLabels) ? 0 : undefined}
      role={selectable ? 'button' : undefined}
      aria-pressed={selectable ? data.selected : undefined}
      aria-label={
        hiddenLabels
          ? `${label}：${hiddenLabels.join('、')}`
          : `选择关系：${label}`
      }
      className="focus-visible:outline-2 focus-visible:outline-primary"
      onClick={
        selectable
          ? (event) => {
              event.stopPropagation();
              event.currentTarget.focus();
              select();
            }
          : undefined
      }
      onKeyDown={
        selectable
          ? (event) => {
              if (
                event.target === event.currentTarget &&
                (event.key === 'Enter' || event.key === ' ')
              ) {
                event.preventDefault();
                select();
              }
            }
          : undefined
      }
      onMouseEnter={() => interactive && onHoverEdge(edge.relationshipId)}
      onMouseLeave={() => interactive && onHoverEdge(null)}
      onFocus={() => interactive && onHoverEdge(edge.relationshipId)}
      onBlur={() => onHoverEdge(null)}
    >
      <title>
        {hiddenLabels ? [label, ...hiddenLabels].join(' · ') : label}
      </title>
      {selectable && (
        <polyline
          points={points}
          fill="none"
          stroke="transparent"
          strokeWidth={14}
          vectorEffect="non-scaling-stroke"
          pointerEvents="stroke"
          data-edge-hit={edge.relationshipId}
        />
      )}
      {data.selected && !flowActive && (
        <polyline
          points={points}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth={8}
          opacity={0.22}
          pointerEvents="none"
        />
      )}
      {diagnosticSeverity === null ? null : (
        <polyline
          points={points}
          fill="none"
          stroke={diagnosticColor(diagnosticSeverity)}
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
          data.selected && !flowActive
            ? 3.5
            : sideLink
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
      />
      {activeSegment && progress === 'active' && (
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
      {(flowOverlay || edge.arrow) && (
        <EndArrow points={route} color={stroke} />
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
      {cardinalityPoints &&
        (['source', 'target'] as const).map((end) => {
          const value = cardinality[end];
          if (!value && !showUnset) return null;
          return (
            <CardinalityChip
              key={end}
              relationshipId={edge.relationshipId}
              end={end}
              text={value ? cardinalityLabel(value) : '+ 基数'}
              onCycle={
                editableCardinality
                  ? () => {
                      select();
                      cycle(end);
                    }
                  : undefined
              }
              point={cardinalityPoints[end]}
              badgePoint={badgePoint}
              badgeCount={flowOverlay?.badges.length ?? 0}
            />
          );
        })}
      {hovered && hiddenLabels ? (
        <EdgeLabelRenderer>
          <div
            className="pointer-events-none absolute max-w-72 rounded border border-border bg-surface p-2 text-xs text-secondary-foreground shadow-sm"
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
  if (!selectable || !modelEdge) return line;
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild onContextMenu={select}>
        {line}
      </ContextMenuTrigger>
      <ContextMenuContent
        aria-label={`${label}的操作`}
        data-evidence-capture-hide=""
      >
        <ContextMenuGroup>
          <ContextMenuItem
            onSelect={() => {
              select();
              onInspect?.();
            }}
          >
            查看关系详情
          </ContextMenuItem>
          {data.canSetCardinality &&
            (['source', 'target'] as const).map((end) => (
              <ContextMenuItem
                key={end}
                disabled={!quick}
                onSelect={() => cycle(end)}
              >
                {end === 'source' ? '切换起点基数' : '切换终点基数'}
              </ContextMenuItem>
            ))}
          {data.canRoleify && (
            <ContextMenuItem
              disabled={!quick}
              onSelect={() =>
                quick?.applyOperator({
                  operator: 'roleify_and_invert_dependency',
                  input: {
                    targetConfirmationRef: modelEdge.sourceRef,
                    providerConfirmationRef: modelEdge.targetRef,
                    socket: { mode: 'auto' },
                  },
                })
              }
            >
              角色化并反转依赖
            </ContextMenuItem>
          )}
          <ContextMenuItem
            disabled={!onDispatchIntent}
            onSelect={() =>
              onDispatchIntent?.({
                focus: { kind: 'relationship', edgeId: modelEdge.id },
                prompt: '请核对所选关系两端的职责和业务约束。',
              })
            }
          >
            让 AI 澄清此关系
          </ContextMenuItem>
        </ContextMenuGroup>
        <ContextMenuGroup className="mt-1 border-t border-border pt-1">
          <ContextMenuItem
            disabled={!quick}
            onSelect={() =>
              quick?.deleteSelection({
                kind: 'relationship',
                edgeId: modelEdge.id,
              })
            }
          >
            删除关系
          </ContextMenuItem>
        </ContextMenuGroup>
      </ContextMenuContent>
    </ContextMenu>
  );
};

const CardinalityChip = ({
  relationshipId,
  end,
  text,
  point,
  badgePoint,
  badgeCount,
  onCycle,
}: {
  relationshipId: string;
  end: 'source' | 'target';
  text: string;
  point: { x: number; y: number };
  badgePoint?: { x: number; y: number };
  badgeCount: number;
  onCycle?: () => void;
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

  if (onCycle)
    return (
      <EdgeLabelRenderer>
        <button
          type="button"
          data-cardinality-edge={relationshipId}
          data-cardinality-end={end}
          aria-label={`切换${end === 'source' ? '起点' : '终点'}基数：${text}`}
          className="nodrag nopan pointer-events-auto absolute z-[6] rounded border border-border bg-surface px-1 font-mono text-[9px] text-secondary-foreground hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
          style={{
            transform: `translate(-50%, -50%) translate(${point.x}px, ${y}px)`,
          }}
          onClick={(event) => {
            event.stopPropagation();
            onCycle();
          }}
        >
          {text}
        </button>
      </EdgeLabelRenderer>
    );
  return (
    <g
      data-cardinality-edge={relationshipId}
      data-cardinality-end={end}
      transform={`translate(${point.x}, ${y})`}
      style={{ pointerEvents: 'none' }}
    >
      <title>{`${end === 'source' ? '起点数量' : '终点数量'}：${text}`}</title>
      <rect
        x={-width / 2}
        y={-8}
        width={width}
        height={16}
        rx={3}
        fill="white"
        fillOpacity={0.95}
        stroke="var(--color-border-strong)"
        strokeWidth={0.8}
      />
      <text
        y={3}
        fontSize={9}
        fontFamily="monospace"
        textAnchor="middle"
        fill="var(--color-secondary-foreground)"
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
