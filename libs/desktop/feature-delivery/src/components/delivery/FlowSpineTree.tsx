import { Badge, Button, cn } from '@evidence-poc/desktop-ui-kit';
import { useEffect, useId, useRef } from 'react';
import type {
  FlowReviewNode,
  FlowReviewStage,
  FlowReviewTree,
} from '../../model/buildFlowReviewTree';
import {
  flowFilters,
  type FlowFilter,
  type filterFlowSpine,
} from '../../model/filterFlowSpine';

type Navigation = {
  tree: FlowReviewTree;
  filter: FlowFilter;
  result: ReturnType<typeof filterFlowSpine>;
  selectedId: string | undefined;
  showReads: boolean;
  onSelect: (id: string) => void;
};

function SpineItem({ node, nav }: { node: FlowReviewNode; nav: Navigation }) {
  const { route } = node;
  if (!nav.result.visible.has(route.id)) return null;
  const matching = nav.result.matches.has(route.id);
  const reads = nav.showReads || nav.filter !== 'all' ? node.attachedReads : [];
  const active = nav.selectedId === route.id;
  return (
    <li
      className={cn(
        'min-w-0',
        route.breachBranch?.kind === 'escalation' &&
          'border-s-2 border-destructive ps-1.5',
        route.breachBranch?.kind === 'breach_compensation' &&
          'border-s-2 border-dashed border-evidence-role ps-1.5',
      )}
    >
      {matching ? (
        <button
          type="button"
          aria-current={active ? 'true' : undefined}
          onClick={() => nav.onSelect(route.id)}
          className={cn(
            'flex w-full min-w-0 flex-col items-start gap-1 rounded-md border px-2.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-evidence-accent',
            active
              ? 'border-evidence-accent bg-evidence-active'
              : 'border-workbench-border bg-white hover:bg-workbench-subtle',
          )}
        >
          <span className="text-xs font-semibold">
            {route.purpose === 'read'
              ? `${route.entityLabel} · ${route.summary}`
              : route.summary}
          </span>
          <code className="text-[11px] text-workbench-label">
            {route.method} {route.path}
          </code>
          <span className="flex flex-wrap gap-1 empty:hidden">
            {route.purpose === 'compensate' ? (
              <Badge variant="role">违约补偿</Badge>
            ) : null}
            {route.purpose === 'escalate' ? (
              <Badge variant="destructive">争议升级 · 终局</Badge>
            ) : null}
            {node.attachedReads.length ? (
              <Badge variant="outline">{node.attachedReads.length} GET</Badge>
            ) : null}
            {node.hasBreachCoverage === false ? (
              <Badge variant="role">未建模异常分支</Badge>
            ) : null}
            {node.diffBadge ? (
              <Badge
                variant={
                  node.diffBadge === 'breaking' ? 'evidence' : 'participant'
                }
              >
                {
                  { breaking: '破坏性变更', modified: '已修改', added: '新增' }[
                    node.diffBadge
                  ]
                }
                {node.diffBadge === 'breaking'
                  ? node.diffSeverity === 'warn'
                    ? ' · WARN'
                    : ' · ERR'
                  : null}
              </Badge>
            ) : null}
            {node.issueSeverity === 'block' ? (
              <Badge variant="destructive">阻断</Badge>
            ) : node.issueSeverity === 'warn' ? (
              <Badge variant="role">警告</Badge>
            ) : null}
          </span>
        </button>
      ) : (
        <p className="py-1 text-[11px] text-workbench-muted">{route.summary}</p>
      )}
      {node.confirmations.length ||
      node.breachBranches.length ||
      reads.length ? (
        <ul className="ms-2 mt-1 flex flex-col gap-1.5 border-s-2 border-workbench-border ps-2 empty:hidden">
          {node.confirmations.map((child) => (
            <SpineItem key={child.route.id} node={child} nav={nav} />
          ))}
          {node.breachBranches.map((child) => (
            <SpineItem key={child.route.id} node={child} nav={nav} />
          ))}
          {reads.map((read) => (
            <SpineItem
              key={read.id}
              node={nav.tree.byRouteId.get(read.id)!}
              nav={nav}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function FlowSection({
  label,
  roleLabel,
  stages,
  nav,
}: {
  label: string;
  roleLabel?: string;
  stages: readonly FlowReviewStage[];
  nav: Navigation;
}) {
  const headingId = useId();
  const visibleStages = stages
    .map((stage) => ({
      ...stage,
      nodes: stage.nodes.filter((node) =>
        nav.result.visible.has(node.route.id),
      ),
    }))
    .filter((stage) => stage.nodes.length > 0);
  if (!visibleStages.length && (!roleLabel || nav.filter !== 'all'))
    return null;
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 border-t border-workbench-border pt-3"
    >
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 id={headingId} className="text-sm font-semibold">
          {label}
        </h3>
        {roleLabel && nav.tree.flows.length > 1 ? (
          <Badge variant="outline">{roleLabel}</Badge>
        ) : null}
      </div>
      {visibleStages.map((stage) => (
        <section key={stage.key}>
          <h4 className="mb-2 font-semibold text-workbench-label">
            {stage.label}
          </h4>
          <ol className="flex flex-col gap-2">
            {stage.nodes.map((node) => (
              <SpineItem key={node.route.id} node={node} nav={nav} />
            ))}
          </ol>
        </section>
      ))}
      {!visibleStages.length ? (
        <p className="text-workbench-muted">此合同尚无写入路由。</p>
      ) : null}
    </section>
  );
}

export function FlowSpineTree({
  onFilter,
  onShowReads,
  ...nav
}: Navigation & {
  onFilter: (filter: FlowFilter) => void;
  onShowReads: (show: boolean) => void;
}) {
  const { tree, filter, result } = nav;
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const panel = navRef.current;
    const active = panel?.querySelector('[aria-current="true"]');
    if (!panel || !active || panel.scrollHeight <= panel.clientHeight) return;
    // Reveal a HAL or service-boundary jump without moving focus out of the inspector.
    const row = active.getBoundingClientRect();
    const viewport = panel.getBoundingClientRect();
    if (row.top < viewport.top) panel.scrollTop += row.top - viewport.top;
    else if (row.bottom > viewport.bottom)
      panel.scrollTop += row.bottom - viewport.bottom;
  }, [nav.selectedId, nav.showReads, result]);
  const standalone = tree.standaloneReads.filter((node) =>
    result.visible.has(node.route.id),
  );
  const providers = new Set(
    tree.flows.flatMap((flow) => flow.dependsOnContextIds),
  );
  return (
    <nav
      ref={navRef}
      aria-label="业务流骨架"
      className="flex min-w-0 flex-col gap-4 bg-workbench-background p-3 text-xs [overflow-wrap:anywhere] lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">业务流骨架</h2>
        <span className="text-workbench-muted">
          {tree.byRouteId.size - tree.stats.readCount} 写入 ·{' '}
          {tree.stats.readCount} 查询
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <div
          role="group"
          aria-label="筛选路由"
          className="flex flex-wrap gap-1"
        >
          {(Object.keys(flowFilters) as FlowFilter[]).map((key) => (
            <Button
              key={key}
              size="xs"
              variant={key === filter ? 'default' : 'outline'}
              aria-pressed={key === filter}
              onClick={() => onFilter(key)}
            >
              {flowFilters[key]}
            </Button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 text-workbench-label">
          <input
            type="checkbox"
            checked={nav.showReads}
            onChange={(e) => onShowReads(e.target.checked)}
          />
          显示 GET 查询
        </label>
      </div>
      {tree.flows.map((flow) => (
        <FlowSection
          key={flow.contextId}
          label={flow.label}
          stages={flow.stages}
          nav={nav}
          roleLabel={
            providers.has(flow.contextId)
              ? '支撑合同'
              : flow.isEntry || flow.dependsOnContextIds.length
                ? '核心合同'
                : '并列合同'
          }
        />
      ))}
      {tree.ungroupedStages.length ? (
        <FlowSection
          label="未归属合同的路由"
          stages={tree.ungroupedStages}
          nav={nav}
        />
      ) : null}
      {standalone.length ? (
        <details open={nav.showReads || filter !== 'all'}>
          <summary className="cursor-pointer font-semibold text-workbench-label">
            独立台账与参考查询（{standalone.length}）
          </summary>
          <ul className="mt-2 flex flex-col gap-1.5">
            {standalone.map((node) => (
              <SpineItem key={node.route.id} node={node} nav={nav} />
            ))}
          </ul>
        </details>
      ) : null}
      {!result.matches.size && (filter !== 'all' || !tree.flows.length) ? (
        <p className="text-workbench-muted">
          {tree.byRouteId.size ? '当前筛选没有匹配的接口。' : '尚无投影路由。'}
        </p>
      ) : null}
    </nav>
  );
}
