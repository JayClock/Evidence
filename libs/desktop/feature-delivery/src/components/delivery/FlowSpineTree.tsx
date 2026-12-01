import {
  Checkbox,
  ToggleGroup,
  ToggleGroupItem,
  Badge,
  cn,
  FlowDot,
  FLOW_HIGHLIGHT_STYLES,
  FLOW_SEGMENT_LABELS,
  flowStrokeDasharray,
} from '@evidence-poc/desktop-ui-kit';
import type { DeliveryStoryStepBinding } from '@evidence-poc/desktop-contracts/delivery';
import type { FlowSegmentRole } from '@evidence-poc/evidence-model-core';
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
  selectedStep: DeliveryStoryStepBinding | undefined;
  onSelectStep: (step: DeliveryStoryStepBinding) => void;
  showReads: boolean;
  onSelect: (id: string) => void;
};

function SegmentLine({ role }: { role: FlowSegmentRole }) {
  return (
    <svg
      aria-hidden="true"
      width="3"
      height="100%"
      className="pointer-events-none absolute inset-y-0 start-0"
    >
      <line
        x1="1.5"
        x2="1.5"
        y2="100%"
        strokeWidth="3"
        stroke={FLOW_HIGHLIGHT_STYLES[role]}
        strokeDasharray={flowStrokeDasharray(role)}
      />
    </svg>
  );
}

function StorySteps({ nav }: { nav: Navigation }) {
  const { story, steps } = nav.result;
  return (
    <ol
      aria-label={`${story!.title}的 API 步骤`}
      className="flex flex-col gap-2"
    >
      {steps.map((step) => {
        const route =
          step.routeId === null
            ? undefined
            : nav.tree.byRouteId.get(step.routeId)?.route;
        const active = nav.selectedStep?.ref === step.ref;
        return (
          <li key={step.ref}>
            <button
              type="button"
              aria-current={active ? 'step' : undefined}
              onClick={() => nav.onSelectStep(step)}
              className={cn(
                'relative flex w-full min-w-0 flex-col items-start gap-1 overflow-hidden rounded-md border px-2.5 py-2 text-start focus-visible:outline-2 focus-visible:outline-primary',
                active
                  ? 'border-primary bg-accent'
                  : 'border-border bg-surface hover:bg-muted',
              )}
            >
              <SegmentLine role={step.role} />
              <span className="flex flex-wrap items-baseline gap-1.5 font-semibold">
                <span style={{ color: FLOW_HIGHLIGHT_STYLES[step.role] }}>
                  #{step.sequence}
                </span>
                {step.activity}《{step.workObjectLabel}》
              </span>
              <span className="text-secondary-foreground">
                {step.actorLabel} ·{' '}
                {step.inherited &&
                  step.role !== 'shared' &&
                  `${FLOW_SEGMENT_LABELS.shared} · `}
                {FLOW_SEGMENT_LABELS[step.role]}
                {(route || step.role === 'negative') &&
                  ` · ${step.expectedStatus}`}
              </span>
              {route ? (
                <code className="text-[11px]">
                  {route.method} {route.path}
                </code>
              ) : (
                <span className="font-medium text-destructive">
                  未绑定路由{step.bindingError && ' · 绑定异常'}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function SpineItem({ node, nav }: { node: FlowReviewNode; nav: Navigation }) {
  const { route } = node;
  if (!nav.result.visible.has(route.id)) return null;
  const matching = nav.result.matches.has(route.id);
  const reads = nav.showReads || nav.filter !== 'all' ? node.attachedReads : [];
  const active = nav.selectedId === route.id;
  return (
    <li
      className={cn(
        'relative min-w-0',
        node.flowLane !== 'primary' && 'ps-1.5',
      )}
    >
      {node.flowLane !== 'primary' && <SegmentLine role="breach" />}
      {matching ? (
        <button
          type="button"
          aria-current={active ? 'true' : undefined}
          onClick={() => nav.onSelect(route.id)}
          className={cn(
            'flex w-full min-w-0 flex-col items-start gap-1 rounded-md border px-2.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-primary',
            active
              ? 'border-primary bg-accent'
              : 'border-border bg-surface hover:bg-muted',
          )}
        >
          <span className="text-xs font-semibold">
            {route.purpose === 'read'
              ? `${route.entityLabel} · ${route.summary}`
              : route.summary}
          </span>
          <code className="text-[11px] text-secondary-foreground">
            {route.method} {route.path}
          </code>
          <span className="flex flex-wrap gap-1 empty:hidden">
            {node.storyRefs.map(({ storyId, role }) => (
              <FlowDot
                key={`${storyId}:${role}`}
                role={role}
                label={`${nav.tree.byStoryId.get(storyId)!.title} · ${FLOW_SEGMENT_LABELS[role]}`}
              />
            ))}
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
              <Badge variant="warning">未建模异常分支</Badge>
            ) : null}
            {node.diffBadge ? (
              <Badge
                variant={
                  node.diffBadge === 'breaking'
                    ? node.diffSeverity === 'warn'
                      ? 'warning'
                      : 'destructive'
                    : node.diffBadge === 'added'
                      ? 'success'
                      : 'info'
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
              <Badge variant="warning">警告</Badge>
            ) : null}
          </span>
        </button>
      ) : (
        <p className="py-1 text-[11px] text-muted-foreground">
          {route.summary}
        </p>
      )}
      {node.confirmations.length ||
      node.breachBranches.length ||
      reads.length ? (
        <ul className="ms-2 mt-1 flex flex-col gap-1.5 border-s-2 border-border ps-2 empty:hidden">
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
      className="flex flex-col gap-3 border-t border-border pt-3"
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
          <h4 className="mb-2 font-semibold text-secondary-foreground">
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
        <p className="text-muted-foreground">此合同尚无写入路由。</p>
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
    const active = panel?.querySelector('[aria-current]');
    if (!panel || !active || panel.scrollHeight <= panel.clientHeight) return;
    // Reveal a HAL or service-boundary jump without moving focus out of the inspector.
    const row = active.getBoundingClientRect();
    const viewport = panel.getBoundingClientRect();
    if (row.top < viewport.top) panel.scrollTop += row.top - viewport.top;
    else if (row.bottom > viewport.bottom)
      panel.scrollTop += row.bottom - viewport.bottom;
  }, [nav.selectedId, nav.selectedStep?.ref, nav.showReads, result]);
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
      className="flex min-w-0 flex-col gap-4 bg-background p-3 text-xs [overflow-wrap:anywhere] lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">业务流骨架</h2>
        <span className="text-muted-foreground">
          {result.story
            ? `${result.steps.length} / ${result.story.steps.length} 步`
            : `${tree.byRouteId.size - tree.stats.readCount} 写入 · ${tree.stats.readCount} 查询`}
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <ToggleGroup
          type="single"
          aria-label="筛选路由"
          value={filter}
          onValueChange={(value) => {
            if (value) onFilter(value as FlowFilter);
          }}
          className="flex-wrap"
        >
          {(Object.keys(flowFilters) as FlowFilter[]).map((key) => (
            <ToggleGroupItem key={key} value={key}>
              {flowFilters[key]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {!result.story && (
          <label className="flex items-center gap-1.5 text-secondary-foreground">
            <Checkbox
              checked={nav.showReads}
              onCheckedChange={(checked) => onShowReads(checked === true)}
            />
            显示 GET 查询
          </label>
        )}
      </div>
      {result.story ? (
        <StorySteps nav={nav} />
      ) : (
        <>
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
              <summary className="cursor-pointer font-semibold text-secondary-foreground">
                独立台账与参考查询（{standalone.length}）
              </summary>
              <ul className="mt-2 flex flex-col gap-1.5">
                {standalone.map((node) => (
                  <SpineItem key={node.route.id} node={node} nav={nav} />
                ))}
              </ul>
            </details>
          ) : null}
        </>
      )}
      {result.story ? (
        !result.steps.length && (
          <p className="text-muted-foreground">当前筛选没有匹配的步骤。</p>
        )
      ) : !result.matches.size && (filter !== 'all' || !tree.flows.length) ? (
        <p className="text-muted-foreground">
          {tree.byRouteId.size ? '当前筛选没有匹配的接口。' : '尚无投影路由。'}
        </p>
      ) : null}
    </nav>
  );
}
