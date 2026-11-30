import { useId, useState } from 'react';
import type { CanvasViewMode } from '@evidence-poc/evidence-canvas-interaction';

import {
  CATEGORY_TOKENS,
  EDGE_STYLES,
  FLOW_HIGHLIGHT_STYLES,
  flowStrokeDasharray,
} from './colors';

const flowEntries = [
  ['primary', '正常主流程（钴蓝实线）'],
  ['shared', '共享前置段（灰蓝实线）'],
  ['breach', '违约分支（深朱橙长虚线）'],
  ['negative', '负向拒绝（警示红短虚线 + ✕）'],
] as const;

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
}: BusinessLegendProps) => {
  const [expanded, setExpanded] = useState(readExpanded);
  const id = useId();
  const standard = viewMode !== 'simplified';

  return (
    <aside
      data-canvas-control=""
      data-evidence-capture-hide=""
      aria-label="业务图例"
      className={[
        'absolute right-4 z-30 max-w-[calc(100%-48px)] overflow-auto rounded-lg border border-evidence-line bg-white/95 text-[11px] shadow-sm',
        compact ? 'top-[76px] max-h-[35%]' : 'bottom-16 max-h-[45%]',
      ].join(' ')}
    >
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={id}
        className="flex w-full items-center justify-between gap-4 px-3 py-2 text-evidence-muted hover:text-evidence-ink"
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
        图例说明 <span aria-hidden="true">{expanded ? '−' : '?'}</span>
      </button>
      <div
        id={id}
        hidden={!expanded}
        className="w-56 space-y-2 border-t border-evidence-line p-3"
      >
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
              {category === 'context' ? '（容器）' : ''}
            </span>
          </div>
        ))}
        <section className="space-y-1 border-t border-evidence-line pt-2 text-[10px] text-workbench-label">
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
                  {role === 'negative' ? (
                    <text
                      x="27"
                      y="6"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="currentColor"
                      fontWeight="bold"
                    >
                      ✕
                    </text>
                  ) : (
                    <path d="m24 2 7 4 -7 4z" fill="currentColor" />
                  )}
                </svg>
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </section>
        <div className="space-y-1 border-t border-evidence-line pt-2 text-[10px] text-evidence-muted">
          <p>黄色角标显示凭证的责任角色</p>
          {[
            ['引用 references', EDGE_STYLES.stroke],
            ['签约方 roleRefs', EDGE_STYLES.role_refs],
            ['扮演 plays_role（无基数）', EDGE_STYLES.stroke],
          ].map(([label, color], index) => (
            <div key={label} className="flex items-center gap-2">
              <svg
                aria-hidden="true"
                width="32"
                height="12"
                fill="none"
                stroke={color}
              >
                <path
                  d="M0 6 H30"
                  strokeWidth={2}
                  strokeDasharray={index === 2 ? EDGE_STYLES.dashed : undefined}
                />
                {index === 2 && <path d="m24 2 6 4 -6 4" />}
              </svg>
              <span>{label}</span>
            </div>
          ))}
          <p className="pt-1 font-medium">悬停或选中节点</p>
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
          {standard ? (
            <>
              <p>粉色时间线连接请求时段和确认时刻</p>
              <p>1..N 表示引用两端的基数</p>
            </>
          ) : (
            <p>简化模式仅显示名称与责任角色角标</p>
          )}
        </div>
      </div>
    </aside>
  );
};
