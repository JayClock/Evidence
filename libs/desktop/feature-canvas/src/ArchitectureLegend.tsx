import { useRef } from 'react';
import { Button } from '@evidence-poc/desktop-ui-kit';
import {
  EVOLUTION_TIER_LABELS,
  type DevOverlaySnapshot,
} from '@evidence-poc/evidence-canvas-interaction';
import {
  ARCHITECTURE_CONTEXTS,
  ELASTICITY_EDGES,
  EVOLUTION_EDGES,
  EVOLUTION_TIERS,
  HYPERMEDIA_EDGES,
  type ArchitectureEdgeStyle,
} from './architectureStyles';

type LegendSwatch = {
  label: string;
  fill: string;
  stroke: string;
  borderStyle?: string;
};

const contextSwatches = Object.values(ARCHITECTURE_CONTEXTS);
const stabilitySwatches = [
  {
    ...EVOLUTION_TIERS.core_skeleton,
    label: EVOLUTION_TIER_LABELS.core_skeleton,
  },
  {
    ...EVOLUTION_TIERS.domain_policy,
    label: EVOLUTION_TIER_LABELS.domain_policy,
  },
  {
    ...EVOLUTION_TIERS.volatile_edge,
    label: EVOLUTION_TIER_LABELS.volatile_edge,
  },
];

export function ArchitectureLegend() {
  const swatches: readonly LegendSwatch[] = [
    ...contextSwatches,
    ...stabilitySwatches,
  ];
  const lines: readonly ArchitectureEdgeStyle[] = [
    ...Object.values(ELASTICITY_EDGES),
    ...Object.values(EVOLUTION_EDGES),
    HYPERMEDIA_EDGES.breach,
    HYPERMEDIA_EDGES.broken_overlay,
  ];
  return (
    <>
      <ul className="flex flex-col gap-1">
        {swatches.map(({ label, fill, stroke, borderStyle }) => (
          <li key={label} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-3 w-5 shrink-0 rounded-sm border"
              style={{
                backgroundColor: fill,
                borderColor: stroke,
                borderStyle,
              }}
            />
            {label}
          </li>
        ))}
      </ul>
      <ul className="flex flex-col gap-1 border-t border-border pt-2">
        {lines.map(({ label, stroke, dash }) => (
          <li key={label} className="flex items-center gap-2">
            <svg aria-hidden="true" width="24" height="12" className="shrink-0">
              <path
                d="M1 6 H23"
                stroke={stroke}
                strokeWidth={2}
                strokeDasharray={dash}
              />
            </svg>
            {label}
          </li>
        ))}
      </ul>
    </>
  );
}

export function EvolutionSummary({
  snapshot,
  onFocusEdge,
  onFocusEntity,
}: {
  snapshot: DevOverlaySnapshot;
  onFocusEdge?: (id: string) => void;
  onFocusEntity?: (id: string) => void;
}) {
  const lastEdge = useRef<string | null>(null);
  const lastBroken = useRef<string | null>(null);
  const lastUnreachable = useRef<string | null>(null);
  const {
    reachableRouteCount,
    totalRouteCount,
    brokenChainCount,
    unreachableRouteCount,
  } = snapshot.summary;
  const focusFinding = (ids: readonly string[], last: typeof lastBroken) => {
    if (!ids.length) return;
    const previous = last.current === null ? -1 : ids.indexOf(last.current);
    const next = ids[(previous + 1) % ids.length]!;
    last.current = next;
    onFocusEntity?.(next);
  };
  const { exposedCouplingCount, isolatedSocketCount } = snapshot.summary;
  const warningCount = `未隔离直连 ${exposedCouplingCount}`;

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-secondary-foreground">
      <div
        className="flex items-center gap-1"
        role="group"
        aria-label="架构隔离"
      >
        <span>上下文 {snapshot.summary.contextCount}</span>
        <span aria-hidden="true">·</span>
        <span>已隔离 {isolatedSocketCount}</span>
        <span aria-hidden="true">·</span>
        {exposedCouplingCount > 0 && onFocusEdge ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            aria-label={`${warningCount}，定位下一条`}
            className="px-1 text-warning"
            onClick={() => {
              const ids = [...snapshot.edges]
                .filter(
                  ([, value]) => value.couplingStatus === 'exposed_coupling',
                )
                .map(([id]) => id)
                .sort();
              const previous =
                lastEdge.current === null ? -1 : ids.indexOf(lastEdge.current);
              const next = ids[(previous + 1) % ids.length];
              if (next !== undefined) {
                lastEdge.current = next;
                onFocusEdge(next);
              }
            }}
          >
            {warningCount}
          </Button>
        ) : (
          <span>{warningCount}</span>
        )}
      </div>
      {totalRouteCount || brokenChainCount ? (
        <div
          className="flex items-center gap-1"
          role="group"
          aria-label="投影连通"
        >
          <span>
            可达 {reachableRouteCount}/{totalRouteCount}
          </span>
          <span aria-hidden="true">·</span>
          {onFocusEntity && snapshot.brokenEntityRefs.length ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="px-1 text-destructive"
              aria-label={`断链 ${brokenChainCount}，定位下一个实体`}
              onClick={() =>
                focusFinding(snapshot.brokenEntityRefs, lastBroken)
              }
            >
              断链 {brokenChainCount}
            </Button>
          ) : (
            <span>断链 {brokenChainCount}</span>
          )}
          <span aria-hidden="true">·</span>
          {onFocusEntity && snapshot.unreachableEntityRefs.length ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="px-1 text-destructive"
              aria-label={`不可达 ${unreachableRouteCount}，定位下一个实体`}
              onClick={() =>
                focusFinding(snapshot.unreachableEntityRefs, lastUnreachable)
              }
            >
              不可达 {unreachableRouteCount}
            </Button>
          ) : (
            <span>不可达 {unreachableRouteCount}</span>
          )}
        </div>
      ) : null}
    </div>
  );
}
