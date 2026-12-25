import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
} from '@evidence/desktop-ui-kit';
import {
  nextCardinality,
  cardinalityLabel,
  roleificationIntent,
} from '@evidence/desktop-contracts/canvas';
import { diagnosticColor } from './diagnosticColor';
import { EdgeLabelRenderer, useStore, type EdgeProps } from '@xyflow/react';

import { useCanvasInteraction } from './CanvasInteractionContext';
import { useCanvasChainPresentation } from './CanvasChainPresentation';
import type { Point } from '@evidence/canvas-interaction';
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
import { EdgeChangeHalo, OVERLAY_COLOR, OVERLAY_LABEL } from './canvasOverlay';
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
    selectStoryOnActivate,
    onSelectFlowStep,
    onQuickMutate,
    onDispatchIntent,
    viewMode,
    reading,
    graph,
  } = useCanvasInteraction();
  const { focusStep, focusedStep } = useCanvasChainPresentation();

  if (data === undefined) return null;
  if (data.chain) {
    const { available, breach, stepRef, target, label } = data.chain;
    const points = data.edge.points.map(({ x, y }) => `${x},${y}`).join(' ');
    const center = longestSegmentMidpoint(data.edge.points);
    const stroke = breach
      ? 'var(--color-warning)'
      : available
        ? 'var(--color-dev-accent)'
        : 'var(--color-border-strong)';
    return (
      <g data-live-chain-edge={available ? 'available' : 'locked'}>
        <polyline
          points={points}
          fill="none"
          stroke={stroke}
          strokeWidth={2}
          strokeDasharray={breach || !available ? '5 4' : undefined}
        />
        {available && focusedStep === stepRef && (
          <polyline
            aria-hidden="true"
            points={points}
            fill="none"
            stroke="var(--color-surface)"
            strokeWidth={1.5}
            strokeDasharray="3 17"
            className="pointer-events-none hidden motion-safe:block motion-safe:animate-flow-travel"
          />
        )}
        <EndArrow points={data.edge.points} color={stroke} />
        {center && available && (
          <EdgeLabelRenderer>
            <button
              type="button"
              className="nopan nodrag pointer-events-auto absolute z-[7] rounded-full border bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold focus-visible:outline-2"
              style={{
                borderColor: stroke,
                color: stroke,
                transform: `translate(-50%, -50%) translate(${center.x}px, ${center.y}px)`,
              }}
              onClick={(event) => {
                event.stopPropagation();
                focusStep(stepRef, target);
              }}
            >
              {breach ? 'breachBranch · ' : ''}
              {label}
            </button>
          </EdgeLabelRenderer>
        )}
      </g>
    );
  }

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
    onEvidencePath,
    reviewChange,
  } = data;

  const midpoint = pointOnRoute(edge.points, 0.5);
  const direction = activeVisit ?? flowOverlay;
  const sideLink =
    onEvidencePath && activeVisit ? undefined : flowOverlay?.participantLink;
  const contextLink = sideLink === 'context_link';
  const progress = flowOverlay?.progressState;
  const activeSegment =
    !reading && !sideLink && (onEvidencePath ?? (!!flowOverlay && !stepMuted));
  const route =
    !reading && direction?.reversed ? [...edge.points].reverse() : edge.points;
  const points = route.map((point) => `${point.x},${point.y}`).join(' ');
  const badgePoint = flowOverlay?.badges.length
    ? longestSegmentMidpoint(edge.points)
    : undefined;
  const badgeBounds =
    badgePoint && flowOverlay
      ? {
          center: badgePoint,
          halfWidth: 4 + 10 * flowOverlay.badges.length,
          halfHeight: 12,
          inverseZoom: true,
        }
      : undefined;
  const backgroundStroke =
    edge.kind === 'signs'
      ? EDGE_STYLES.signs
      : viewMode === 'standard' && !data.selected && !hovered
        ? EDGE_STYLES.engineeringStroke
        : EDGE_STYLES.stroke;
  const stroke = reading
    ? data.selected
      ? 'var(--color-primary)'
      : EDGE_STYLES.engineeringStroke
    : data.selected && !flowActive
      ? 'var(--color-primary)'
      : sideLink
        ? contextLink
          ? EDGE_STYLES.stroke
          : EDGE_STYLES.plays_role
        : progress === 'blocked'
          ? FLOW_HIGHLIGHT_STYLES.frozenStroke
          : direction
            ? FLOW_HIGHLIGHT_STYLES[direction.role]
            : onEvidencePath
              ? FLOW_HIGHLIGHT_STYLES.primary
              : hoverRole
                ? EDGE_STYLES[hoverRole]
                : edge.kind === 'role_refs'
                  ? EDGE_STYLES.role_refs
                  : backgroundStroke;
  const opacity =
    outOfScope || (flowActive && dimmed)
      ? FLOW_HIGHLIGHT_STYLES.dimOpacity
      : onEvidencePath === false && stepMuted && progress !== 'blocked'
        ? FLOW_HIGHLIGHT_STYLES.flowStepDimOpacity
        : sideLink
          ? contextLink
            ? FLOW_HIGHLIGHT_STYLES.actorMember
            : 1
          : onEvidencePath && progress !== 'blocked'
            ? 1
            : progress
              ? FLOW_HIGHLIGHT_STYLES[progress]
              : stepMuted
                ? FLOW_HIGHLIGHT_STYLES.flowStepDimOpacity
                : dimmed && !hovered
                  ? 0.16
                  : 1;
  const interactive = !outOfScope;
  const paintedStroke = reviewChange ? OVERLAY_COLOR[reviewChange] : stroke;
  const selectable = interactive && data.modeled;
  const step =
    selectStoryOnActivate && !reading
      ? activeVisit && activeVisit.progressState !== 'blocked'
        ? activeVisit.sequence
        : flowOverlay?.badges.find(
            ({ progressState }) => progressState !== 'blocked',
          )?.sequence
      : undefined;
  const pathClickable = interactive && step !== undefined;
  const actionable = selectable || pathClickable;
  const quick = selectable ? onQuickMutate : undefined;
  const editableCardinality =
    !!quick && data.canSetCardinality && viewMode !== 'simplified';
  const showUnset = editableCardinality && data.selected;
  const cardinalityPoints =
    viewMode === 'standard' &&
    (cardinality.source || cardinality.target || showUnset)
      ? cardinalityChipPositions(
          edge.points,
          showUnset || !!(cardinality.source && cardinality.target),
        )
      : null;
  const select = () => onSelectEdge(edge.relationshipId);
  const activate = () => {
    if (pathClickable) onSelectFlowStep(step);
    if (selectable) select();
  };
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
      data-evidence-path={onEvidencePath || undefined}
      data-participant-link={sideLink}
      opacity={
        reading || reviewChange || (flowActive && data.selected && interactive)
          ? 1
          : opacity
      }
      tabIndex={actionable || (interactive && hiddenLabels) ? 0 : undefined}
      role={actionable ? 'button' : undefined}
      aria-pressed={selectable ? data.selected : undefined}
      aria-label={
        hiddenLabels
          ? `${label}：${hiddenLabels.join('、')}`
          : selectable
            ? `选择关系：${label}`
            : pathClickable
              ? `前往故事步骤 ${step}：${label}`
              : label
      }
      className="focus-visible:outline-2 focus-visible:outline-primary"
      onClick={
        actionable
          ? (event) => {
              event.stopPropagation();
              event.currentTarget.focus();
              activate();
            }
          : undefined
      }
      onKeyDown={
        actionable
          ? (event) => {
              if (
                event.target === event.currentTarget &&
                (event.key === 'Enter' || event.key === ' ')
              ) {
                event.preventDefault();
                activate();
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
        {[
          label,
          ...(hiddenLabels ?? []),
          ...(reviewChange ? [OVERLAY_LABEL[reviewChange]] : []),
        ].join(' · ')}
      </title>
      {actionable && (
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
      {data.selected && (
        <polyline
          points={points}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth={8}
          opacity={0.22}
          vectorEffect={flowActive ? 'non-scaling-stroke' : undefined}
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
      {reviewChange && (
        <EdgeChangeHalo
          id={edge.relationshipId}
          change={reviewChange}
          path={`M ${points}`}
        />
      )}
      <polyline
        points={points}
        fill="none"
        stroke={paintedStroke}
        vectorEffect={flowOverlay ? 'non-scaling-stroke' : undefined}
        strokeWidth={
          reading
            ? 1.35
            : data.selected && !flowActive
              ? 3.5
              : sideLink
                ? 1.5
                : highlighted || hovered
                  ? EDGE_STYLES.activeWidth
                  : EDGE_STYLES.width
        }
        strokeDasharray={
          reading
            ? edge.dashed
              ? '4 4'
              : undefined
            : sideLink
              ? EDGE_STYLES.dashed
              : progress === 'blocked'
                ? FLOW_HIGHLIGHT_STYLES.frozenDash
                : flowOverlay?.draft ||
                    (activeVisit?.acceptanceStatus &&
                      activeVisit.acceptanceStatus !== 'compiled')
                  ? EDGE_STYLES.dashed
                  : activeVisit?.acceptanceStatus === 'compiled'
                    ? undefined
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
      {activeSegment && activeVisit && progress === 'active' && (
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
          className="pointer-events-none hidden motion-safe:block motion-safe:animate-flow-travel"
          style={{
            animationIterationCount: isPlaying ? undefined : 1,
          }}
        />
      )}
      {(flowOverlay || edge.arrow) && (
        <EndArrow points={route} color={paintedStroke} />
      )}
      {reading && (
        <text
          x={
            edge.dashed
              ? edge.route.startPoint.x +
                (edge.route.startPoint.x < 178 ? -12 : 12)
              : edge.route.startPoint.x < 178
                ? edge.route.startPoint.x - 16
                : edge.route.endPoint.x + 16
          }
          y={
            edge.dashed
              ? midpoint.y - 10
              : (edge.route.bendPoints[0]?.y ?? midpoint.y) - 5
          }
          textAnchor={edge.route.startPoint.x < 178 ? 'end' : 'start'}
          className="fill-muted-foreground text-[12px] font-medium"
          style={{ pointerEvents: 'none' }}
        >
          {edge.label}
        </text>
      )}
      {!reading && !data.outOfScope && flowOverlay && badgePoint && (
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
              badge={badgeBounds}
            />
          );
        })}
      {(hovered || (flowActive && data.selected)) && hiddenLabels ? (
        <EdgeLabelRenderer>
          <div
            className="pointer-events-none absolute max-w-72 rounded border border-border bg-surface p-2 text-xs text-secondary-foreground shadow-sm"
            style={{
              transform: `translate(-50%, -100%) translate(${midpoint.x}px, ${midpoint.y - 8}px)`,
            }}
          >
            {edge.kind === 'signs' && <p>{label}</p>}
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
          <ContextMenuItem onSelect={select}>选择关系</ContextMenuItem>
          {viewMode !== 'simplified' &&
            data.canSetCardinality &&
            (['source', 'target'] as const).map((end) => (
              <ContextMenuItem
                key={end}
                disabled={!quick}
                onSelect={() => cycle(end)}
              >
                {end === 'source' ? '切换起点基数' : '切换终点基数'}
              </ContextMenuItem>
            ))}
          {viewMode !== 'simplified' && data.canRoleify && (
            <ContextMenuItem
              disabled={!onDispatchIntent}
              onSelect={() =>
                void onDispatchIntent?.({
                  focus: { kind: 'relationship', edgeId: modelEdge.id },
                  prompt: roleificationIntent.prompt,
                })
              }
            >
              AI {roleificationIntent.label}
            </ContextMenuItem>
          )}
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
  badge,
  onCycle,
}: {
  relationshipId: string;
  end: 'source' | 'target';
  text: string;
  point: Point;
  badge?: {
    center: Point;
    halfWidth: number;
    halfHeight: number;
    inverseZoom?: boolean;
  };
  onCycle?: () => void;
}) => {
  const width = Math.max(30, text.length * 6 + 10);
  const zoom = useStore((state) =>
    badge?.inverseZoom ? state.transform[2] : 1,
  );
  const clearance = 8 + (badge?.halfHeight ?? 0) / zoom;
  const overlapsBadge =
    badge &&
    Math.abs(point.x - badge.center.x) < width / 2 + badge.halfWidth / zoom &&
    Math.abs(point.y - badge.center.y) < clearance;
  const y = overlapsBadge
    ? badge.center.y + (end === 'source' ? -clearance : clearance)
    : point.y;

  if (onCycle)
    return (
      <EdgeLabelRenderer>
        <button
          type="button"
          data-cardinality-edge={relationshipId}
          data-cardinality-end={end}
          aria-label={`切换${end === 'source' ? '起点' : '终点'}基数：${text}`}
          className="nodrag nopan pointer-events-auto absolute z-[6] rounded border border-border bg-surface/95 px-1 font-mono text-[9px] text-secondary-foreground shadow-xs hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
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
        className="drop-shadow-xs"
        fill="var(--color-surface)"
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
