import {
  Checkbox,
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
  DomainContextReview,
  DomainResourceNode,
  FlowReviewNode,
  FlowReviewStage,
  FlowReviewTree,
} from '../../model/buildFlowReviewTree';
import type { FlowFilter, filterFlowSpine } from '../../model/filterFlowSpine';

type Navigation = {
  tree: FlowReviewTree;
  filter: FlowFilter;
  result: ReturnType<typeof filterFlowSpine>;
  selectedId: string | undefined;
  selectedStep: DeliveryStoryStepBinding | undefined;
  onSelectStep: (step: DeliveryStoryStepBinding) => void;
  showAttachedReads: boolean;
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

function RouteCard({
  node,
  nav,
  resource,
}: {
  node: FlowReviewNode;
  nav: Navigation;
  resource?: DomainResourceNode;
}) {
  const { route } = node;
  const label =
    resource?.entityLabel ??
    (route.purpose === 'read'
      ? `${route.entityLabel} · ${route.summary}`
      : route.summary);
  if (!nav.result.matches.has(route.id)) {
    return <p className="py-1 text-[11px] text-muted-foreground">{label}</p>;
  }
  const active = nav.selectedId === route.id;
  return (
    <button
      type="button"
      aria-current={active ? 'true' : undefined}
      onClick={() => nav.onSelect(route.id)}
      className={cn(
        'flex w-full min-w-0 flex-col items-start gap-1 rounded-md border px-2.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-primary',
        active
          ? 'border-primary bg-accent'
          : 'border-border bg-background hover:bg-muted',
      )}
    >
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold">{label}</span>
        {resource ? (
          <>
            <Badge variant="participant">
              {resource.entityKind === 'party' ? '主体' : '标的物'}
            </Badge>
            <Badge
              variant={route.purpose === 'register' ? 'success' : 'outline'}
            >
              {route.purpose === 'register' ? '可建档' : '只读'}
            </Badge>
            {resource.breadcrumb.length === 1 ? (
              <Badge variant="outline">独立根</Badge>
            ) : null}
          </>
        ) : null}
        {route.anchorEntityLabel ? (
          <Badge variant="participant">锚定 · {route.anchorEntityLabel}</Badge>
        ) : null}
      </span>
      <code className="text-[11px] text-secondary-foreground">
        {route.method} {route.path}
      </code>
      {resource?.relatedEntityRefs.length ? (
        <span className="text-[11px] text-muted-foreground">
          关联 ·{' '}
          {resource.relatedEntityRefs
            .map(
              (ref) =>
                nav.tree.domainNodeByEntityRef.get(ref)?.entityLabel ?? ref,
            )
            .join('、')}
        </span>
      ) : null}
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
  );
}

function SpineItem({ node, nav }: { node: FlowReviewNode; nav: Navigation }) {
  if (!nav.result.visible.has(node.route.id)) return null;
  const reads = nav.showAttachedReads ? node.attachedReads : [];
  return (
    <li
      className={cn(
        'relative min-w-0',
        node.flowLane !== 'primary' && 'ps-1.5',
      )}
    >
      {node.flowLane !== 'primary' ? <SegmentLine role="breach" /> : null}
      <RouteCard node={node} nav={nav} />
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

function DomainResourceItem({
  resource,
  nav,
}: {
  resource: DomainResourceNode;
  nav: Navigation;
}) {
  const { primaryRoute, attachedReads, children } = resource;
  if (!nav.result.visible.has(primaryRoute.route.id)) return null;
  const reads =
    nav.showAttachedReads || primaryRoute.route.method === 'GET'
      ? attachedReads
      : [];
  return (
    <li className="min-w-0">
      <RouteCard node={primaryRoute} resource={resource} nav={nav} />
      {reads.length || children.length ? (
        <ul className="ms-2 mt-1.5 flex flex-col gap-1.5 border-s-2 border-domain-participant-border ps-2 empty:hidden">
          {reads.map((node) => (
            <SpineItem key={node.route.id} node={node} nav={nav} />
          ))}
          {children.map((child) => (
            <DomainResourceItem
              key={child.entityRef}
              resource={child}
              nav={nav}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function DomainSection({
  context,
  nav,
}: {
  context: DomainContextReview;
  nav: Navigation;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h4 id={id} className="font-semibold">
          {context.label}
        </h4>
        <Badge variant="participant">领域资源</Badge>
      </div>
      <ul className="flex flex-col gap-2">
        {context.roots.map((resource) => (
          <DomainResourceItem
            key={resource.entityRef}
            resource={resource}
            nav={nav}
          />
        ))}
      </ul>
    </section>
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
  const Heading = roleLabel ? 'h4' : 'h3';
  const StageHeading = roleLabel ? 'h5' : 'h4';
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline gap-2">
        <Heading id={headingId} className="font-semibold">
          {label}
        </Heading>
        {roleLabel ? <Badge variant="outline">{roleLabel}</Badge> : null}
      </div>
      {visibleStages.map((stage) => (
        <section key={stage.key}>
          <StageHeading className="mb-1.5 text-[11px] font-medium text-secondary-foreground">
            {stage.label}
          </StageHeading>
          <ol className="flex flex-col gap-2">
            {stage.nodes.map((node) => (
              <SpineItem key={node.route.id} node={node} nav={nav} />
            ))}
          </ol>
        </section>
      ))}
      {!visibleStages.length ? (
        <p className="text-muted-foreground">尚无投影接口。</p>
      ) : null}
    </section>
  );
}

export function FlowSpineTree({
  focusSelectedRoute,
  showReads,
  onShowReads,
  ...nav
}: Navigation & {
  focusSelectedRoute: boolean;
  showReads: boolean;
  onShowReads: (show: boolean) => void;
}) {
  const { tree, filter, result } = nav;
  const navRef = useRef<HTMLElement>(null);
  const focusedRoute = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!focusSelectedRoute) focusedRoute.current = undefined;
    const panel = navRef.current;
    const active = panel?.querySelector<HTMLElement>('button[aria-current]');
    if (!panel || !active) return;
    if (focusSelectedRoute && focusedRoute.current !== nav.selectedId) {
      const disclosure = active.closest('details');
      if (disclosure) disclosure.open = true;
      active.focus();
      focusedRoute.current = nav.selectedId;
    }
    if (panel.scrollHeight <= panel.clientHeight) return;
    // Keep the selected row on screen within the scrolling interface pane.
    const row = active.getBoundingClientRect();
    const viewport = panel.getBoundingClientRect();
    if (row.top < viewport.top) panel.scrollTop += row.top - viewport.top;
    else if (row.bottom > viewport.bottom)
      panel.scrollTop += row.bottom - viewport.bottom;
  }, [
    nav.selectedId,
    nav.selectedStep?.ref,
    showReads,
    result,
    focusSelectedRoute,
  ]);
  const standalone = tree.standaloneReads.filter((node) =>
    result.visible.has(node.route.id),
  );
  const domains = tree.domainContexts.filter(({ roots }) =>
    roots.some(({ primaryRoute: { route } }) => result.visible.has(route.id)),
  );
  const flows = tree.flows.filter(
    ({ stages }) =>
      filter === 'all' ||
      stages.some(({ nodes }) =>
        nodes.some(({ route }) => result.visible.has(route.id)),
      ),
  );
  const providers = new Set(
    tree.flows.flatMap((flow) => flow.dependsOnContextIds),
  );
  return (
    <nav
      ref={navRef}
      aria-label={result.story ? '业务流骨架' : '接口骨架'}
      className="flex min-w-0 flex-col gap-3 bg-surface p-3 text-xs [overflow-wrap:anywhere] lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <h2 className="text-sm font-semibold">
          {result.story ? '业务流骨架' : '接口骨架'}
        </h2>
        <span className="text-[11px] text-muted-foreground">
          {result.story
            ? `${result.steps.length} / ${result.story.steps.length} 步`
            : `${tree.stats.domainResourceCount} 领域资源 · ${tree.stats.contractWriteCount} 契约写入 · ${tree.stats.readCount} 查询`}
        </span>
      </header>
      {!result.story ? (
        <label className="flex items-center gap-1.5 text-secondary-foreground">
          <Checkbox
            checked={showReads}
            onCheckedChange={(checked) => onShowReads(checked === true)}
          />
          显示 GET 查询
        </label>
      ) : null}
      {result.story ? (
        <StorySteps nav={nav} />
      ) : (
        <>
          {domains.length ? (
            <section
              aria-label="领域资源"
              className="flex flex-col gap-3 border-t border-border pt-3"
            >
              <h3 className="text-[11px] font-semibold text-muted-foreground">
                领域资源
              </h3>
              {domains.map((context) => (
                <DomainSection
                  key={context.contextId}
                  context={context}
                  nav={nav}
                />
              ))}
            </section>
          ) : null}
          {flows.length ? (
            <section
              aria-label="业务契约流"
              className="flex flex-col gap-3 border-t border-border pt-3"
            >
              <h3 className="text-[11px] font-semibold text-muted-foreground">
                业务契约流
              </h3>
              {flows.map((flow) => (
                <FlowSection
                  key={flow.contextId}
                  label={flow.label}
                  stages={flow.stages}
                  nav={nav}
                  roleLabel={
                    flow.unlinkedChannel
                      ? '签约前渠道'
                      : providers.has(flow.contextId)
                        ? '支撑合同'
                        : flow.isEntry || flow.dependsOnContextIds.length
                          ? '核心合同'
                          : '并列合同'
                  }
                />
              ))}
            </section>
          ) : null}
          {tree.ungroupedStages.length ? (
            <FlowSection
              label="未归属上下文的草稿"
              stages={tree.ungroupedStages}
              nav={nav}
            />
          ) : null}
          {standalone.length ? (
            <details open={nav.showAttachedReads}>
              <summary className="cursor-pointer font-semibold text-secondary-foreground">
                独立凭证查询（{standalone.length}）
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
