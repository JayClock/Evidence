import { useId } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SelectField,
  SelectItem,
  Separator,
  cn,
} from '@evidence-poc/desktop-ui-kit';
import type {
  CanvasViewMode,
  ContextLayoutGroup,
} from '@evidence-poc/evidence-canvas-interaction';
import { useDevOverlay } from './DevOverlayContext';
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

export function CanvasScopeLegendPill({
  compact = false,
  viewMode = 'simplified',
  contextGroups = [],
  selectedScope = null,
  onScopeChange,
  onFocusEdge,
  onFocusEntity,
}: {
  compact?: boolean;
  viewMode?: CanvasViewMode;
  contextGroups?: readonly ContextLayoutGroup[];
  selectedScope?: string | null;
  onScopeChange?: (id: string | null) => void;
  onFocusEdge?: (id: string) => void;
  onFocusEntity?: (id: string) => void;
}) {
  const id = useId();
  const { snapshot, stale } = useDevOverlay();
  const standard = viewMode === 'standard';
  const title = snapshot ? '工程图例' : '业务图例';
  const summary = snapshot && (
    <>
      <EvolutionSummary
        snapshot={snapshot}
        onFocusEdge={onFocusEdge}
        onFocusEntity={stale ? undefined : onFocusEntity}
      />
      {stale && (
        <span
          title="服务拓扑待刷新"
          className="inline-flex items-center text-warning"
        >
          <RefreshCw aria-hidden="true" className="size-3" />
          <span className="sr-only">服务拓扑待刷新</span>
        </span>
      )}
    </>
  );
  return (
    <aside
      aria-label={title}
      data-canvas-control=""
      data-evidence-capture-hide=""
      className={cn(
        'pointer-events-auto flex h-8 min-w-0 items-center gap-2 rounded-full border bg-surface/95 px-3 text-[11px] whitespace-nowrap shadow-sm @max-[460px]/canvas:gap-1 @max-[460px]/canvas:px-2',
        standard || snapshot ? 'border-dev-border' : 'border-border',
      )}
    >
      {onScopeChange && (
        <>
          <label
            htmlFor={id}
            className="shrink-0 text-muted-foreground @max-[460px]/canvas:sr-only"
          >
            业务边界
          </label>
          <SelectField
            id={id}
            size="xs"
            placeholder="全部"
            value={selectedScope ?? ''}
            onValueChange={(value) => onScopeChange(value || null)}
            className="max-w-48"
          >
            <SelectItem value="">全部</SelectItem>
            {contextGroups.map((group) => (
              <SelectItem key={group.contextId} value={group.contextId}>
                {group.entity.label}
              </SelectItem>
            ))}
          </SelectField>
          {!compact && (
            <Separator orientation="vertical" className="max-h-3.5" />
          )}
        </>
      )}
      {!compact &&
        (summary ??
          (['evidence', 'participant', 'role'] as const).map((key) => (
            <span key={key} className="inline-flex shrink-0 items-center gap-1">
              <i
                aria-hidden="true"
                className="size-2 rounded-full"
                style={{ backgroundColor: CATEGORY_TOKENS[key].stroke }}
              />
              {CATEGORY_TOKENS[key].label}
            </span>
          )))}
      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            aria-label={snapshot ? title : '图例说明'}
            className="size-6 shrink-0 rounded-full p-0"
          >
            ?
          </Button>
        </PopoverTrigger>
        <PopoverContent
          aria-label={title}
          data-canvas-control=""
          data-evidence-capture-hide=""
          collisionPadding={12}
          className="max-h-(--radix-popover-content-available-height) w-56 space-y-2 overflow-auto text-[11px]"
        >
          {compact && summary}
          {snapshot ? (
            <ArchitectureLegend />
          ) : (
            <BusinessLegendEntries standard={standard} />
          )}
        </PopoverContent>
      </Popover>
    </aside>
  );
}

const BusinessLegendEntries = ({ standard }: { standard: boolean }) => (
  <>
    {Object.entries(CATEGORY_TOKENS).map(([category, token]) => {
      const borderColor = standard
        ? 'var(--color-border-strong)'
        : token.borderMuted;
      return (
        <div key={category} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn('h-3 w-5 shrink-0 border', standard && 'border-l-2')}
            style={{
              borderTopColor: borderColor,
              borderRightColor: borderColor,
              borderBottomColor: borderColor,
              borderLeftColor: standard ? token.stroke : borderColor,
              backgroundColor: standard
                ? 'var(--color-surface)'
                : token.businessFill,
              borderRadius: token.radius,
              borderStyle: category === 'context' ? 'dashed' : 'solid',
            }}
          />
          <span>
            {token.label}
            {category === 'context' ? '（业务上下文）' : ''}
          </span>
        </div>
      );
    })}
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
              stroke={
                standard ? EDGE_STYLES.engineeringStroke : EDGE_STYLES.stroke
              }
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
