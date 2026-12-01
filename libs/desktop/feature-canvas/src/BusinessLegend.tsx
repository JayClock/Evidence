import { useId, useState } from 'react';
import type { CanvasViewMode } from '@evidence-poc/evidence-canvas-interaction';
import { useArchitectureOverlay } from './ArchitectureOverlayContext';
import { ArchitectureLegend, EvolutionSummary } from './ArchitectureLegend';

import {
  CATEGORY_TOKENS,
  EDGE_STYLES,
  FLOW_HIGHLIGHT_STYLES,
  flowStrokeDasharray,
} from './colors';

const flowEntries = [
  ['primary', '主流程（钴蓝实线）'],
  ['shared', '前置步骤（灰蓝实线）'],
  ['breach', '违约处置（深朱橙虚线）'],
] as const;

const relationshipEntries = [
  { compact: '关联', standard: '关联（有数量）', numbered: true },
  { standard: '关联（无数量）' },
  { compact: '扮演某角色', standard: '扮演某角色', dashed: true, arrow: true },
  {
    compact: '跨上下文关联',
    standard: '跨上下文关联（有数量）',
    dashed: true,
    numbered: true,
  },
];

const STORAGE_KEY = 'evidence.canvas.legend.expanded';
const readExpanded = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
};

interface BusinessLegendProps {
  compact?: boolean;
  onFocusEdge?: (id: string) => void;
  /**
   * The board's reading level, not a preference of the panel itself.
   *
   * A workshop board and a hand-off board draw different things: the compact
   * reading hides times, ids and cardinality, so explaining them there would
   * describe a picture the reader cannot see.
   */
  viewMode?: CanvasViewMode;
}

/** Viewport furniture, not part of a captured or exported business model. */
export const BusinessLegend = ({
  compact = false,
  viewMode = 'simplified',
  onFocusEdge,
}: BusinessLegendProps) => {
  const [expanded, setExpanded] = useState(readExpanded);
  const id = useId();
  const { elasticity, evolution, stale } = useArchitectureOverlay();
  const title = elasticity
    ? '弹性与服务图例'
    : evolution
      ? '变化与演化图例'
      : '业务图例';

  return (
    <aside
      data-canvas-control=""
      data-evidence-capture-hide=""
      aria-label={title}
      className={[
        'absolute right-4 z-30 max-w-[calc(100%-48px)] overflow-auto rounded-lg border border-border bg-surface/95 text-[11px] shadow-sm',
        compact ? 'top-[76px] max-h-[35%]' : 'bottom-16 max-h-[45%]',
      ].join(' ')}
    >
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={id}
        className="flex w-full items-center justify-between gap-4 px-3 py-2 text-muted-foreground hover:text-foreground"
        onClick={() => {
          const next = !expanded;
          setExpanded(next);
          try {
            localStorage.setItem(STORAGE_KEY, String(next));
          } catch {
            /* Storage is optional. */
          }
        }}
      >
        {elasticity || evolution ? title : '图例说明'}
        <span aria-hidden="true">{expanded ? '−' : '?'}</span>
      </button>
      {evolution ? (
        <EvolutionSummary snapshot={evolution} onFocusEdge={onFocusEdge} />
      ) : null}
      {(elasticity || evolution) && stale ? (
        <p className="border-t border-border px-3 py-1 text-warning">
          服务拓扑待刷新
        </p>
      ) : null}
      <div
        id={id}
        hidden={!expanded}
        className="w-56 space-y-2 border-t border-border p-3"
      >
        {elasticity || evolution ? (
          <ArchitectureLegend evolution={!!evolution} />
        ) : (
          <BusinessLegendEntries standard={viewMode !== 'simplified'} />
        )}
      </div>
    </aside>
  );
};

const BusinessLegendEntries = ({ standard }: { standard: boolean }) => (
  <>
    {Object.entries(CATEGORY_TOKENS).map(([category, token]) => (
      <div key={category} className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="h-3 w-5 shrink-0 border"
          style={{
            borderColor: token.stroke,
            backgroundColor: standard ? token.fill : token.simplifiedFill,
            borderRadius: token.radius,
            borderStyle: category === 'context' ? 'dashed' : 'solid',
          }}
        />
        <span>
          {token.label}
          {category === 'context' ? '（业务上下文）' : ''}
        </span>
      </div>
    ))}
    <section className="space-y-1 border-t border-border pt-2 text-[10px] text-secondary-foreground">
      <h3 className="font-semibold">业务流高亮</h3>
      <ul className="space-y-1">
        {flowEntries.map(([role, label]) => (
          <li key={role} className="flex items-center gap-2">
            <svg
              aria-hidden="true"
              width="32"
              height="12"
              className="shrink-0"
              style={{ color: FLOW_HIGHLIGHT_STYLES[role] }}
            >
              <path
                d="M1 6 H25"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeDasharray={flowStrokeDasharray(role)}
              />
              <path d="m24 2 7 4 -7 4z" fill="currentColor" />
            </svg>
            <span>{label}</span>
          </li>
        ))}
      </ul>
    </section>
    <div className="space-y-1 border-t border-border pt-2 text-[10px] text-muted-foreground">
      <p>绿色角标显示当事人，黄色角标显示责任角色</p>
      {relationshipEntries.map((entry) => {
        const label = standard ? entry.standard : entry.compact;
        if (!label) return null;
        const numbered = standard && entry.numbered;
        return (
          <div key={label} className="flex items-center gap-2">
            <svg
              aria-hidden="true"
              width="32"
              height="12"
              fill="none"
              stroke={EDGE_STYLES.stroke}
            >
              <path
                d={numbered ? 'M7 6 H24' : 'M0 6 H30'}
                strokeWidth={2}
                strokeDasharray={entry.dashed ? EDGE_STYLES.dashed : undefined}
              />
              {entry.arrow && <path d="m24 2 6 4 -6 4" />}
              {numbered && (
                <g fontSize="8" fill="currentColor" stroke="none">
                  <text x="0" y="9">
                    1
                  </text>
                  <text x="25" y="9">
                    N
                  </text>
                </g>
              )}
            </svg>
            <span>{label}</span>
          </div>
        );
      })}
      <p className="pt-1 font-medium">选中节点后的连线颜色</p>
      <div className="flex flex-wrap gap-2">
        {[
          [EDGE_STYLES.outgoing, '发出引用'],
          [EDGE_STYLES.incoming, '收到引用'],
          [EDGE_STYLES.plays_role, '扮演关系'],
        ].map(([color, label]) => (
          <span key={label} className="inline-flex items-center gap-1">
            <i
              aria-hidden="true"
              className="h-0.5 w-3"
              style={{ backgroundColor: color }}
            />
            {label}
          </span>
        ))}
      </div>
      <p>悬停连线可查看关系名称或已收起的关联对象</p>
    </div>
  </>
);
