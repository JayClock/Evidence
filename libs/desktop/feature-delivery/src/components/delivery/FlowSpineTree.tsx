import {
  Checkbox,
  Badge,
  cn,
  FlowDot,
  FLOW_HIGHLIGHT_STYLES,
  FLOW_SECTION_LABELS,
  FLOW_SEGMENT_LABELS,
  flowStrokeDasharray,
} from '@evidence/desktop-ui-kit';
import type { DeliveryStoryStepBinding } from '@evidence/desktop-contracts/delivery';
import { indexStorySteps, type FlowSegmentRole } from '@evidence/model-core';
import { useEffect, useId, useRef } from 'react';
import type {
  FlattenedBreachNode,
  DomainResourceNode,
  FlowReviewNode,
  FlowReviewStage,
  FlowReviewTree,
} from '../../model/buildFlowReviewTree';
import type { filterFlowSpine } from '../../model/filterFlowSpine';

type Navigation = {
  tree: FlowReviewTree;
  result: ReturnType<typeof filterFlowSpine>;
  selectedId: string | undefined;
  selectedStep: DeliveryStoryStepBinding | undefined;
  onSelectStep: (step: DeliveryStoryStepBinding) => void;
  showAttachedReads: boolean;
  onSelect: (id: string, focus?: boolean) => void;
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
  const stepsByRef = indexStorySteps(story?.steps ?? steps);
  const actNumbers = new Map<DeliveryStoryStepBinding, number>();
  if (story?.journey) {
    let act = 0;
    let previous: DeliveryStoryStepBinding | undefined;
    for (const step of story.steps) {
      if (
        !previous ||
        step.storyId !== previous.storyId ||
        step.prerequisiteAlias !== previous.prerequisiteAlias
      )
        act += 1;
      actNumbers.set(step, act);
      previous = step;
    }
  }
  return (
    <ol
      aria-label={`${story!.title}的 API 步骤`}
      className="flex flex-col gap-2"
    >
      {steps.map((step, index) => {
        const route =
          step.routeId === null
            ? undefined
            : nav.tree.byRouteId.get(step.routeId)?.route;
        const ambiguous = (stepsByRef.get(step.ref)?.length ?? 0) > 1;
        const active = !ambiguous && nav.selectedStep?.ref === step.ref;
        const act = actNumbers.get(step);
        const previous = steps[index - 1];
        const startsAct =
          act !== undefined && (!previous || act !== actNumbers.get(previous));
        const storyTitle =
          nav.tree.byStoryId.get(step.storyId)?.title ?? step.storyId;
        return (
          <li key={ambiguous ? JSON.stringify([step.ref, index]) : step.ref}>
            {startsAct && (
              <h3 className="mb-1.5 flex items-baseline gap-2 border-t border-border px-1 pt-2 text-xs">
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  第 {act} 幕
                </span>
                <span className="min-w-0 font-semibold wrap-anywhere">
                  {storyTitle}
                  {step.prerequisiteAlias && ` · ${step.prerequisiteAlias}`}
                </span>
              </h3>
            )}
            <button
              type="button"
              aria-current={active ? 'step' : undefined}
              disabled={ambiguous}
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
                {step.actorLabel} · {FLOW_SEGMENT_LABELS[step.role]}
                {route && ` · ${step.expectedStatus}`}
              </span>
              {ambiguous ? (
                <span className="font-medium text-destructive">
                  步骤引用存在多个匹配项
                </span>
              ) : route ? (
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
        'flex w-full min-w-0 flex-col items-start gap-1 rounded-lg border px-2.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-primary',
        active
          ? 'border-primary/40 bg-accent'
          : 'border-border bg-surface hover:bg-muted',
      )}
    >
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold">{label}</span>
        {!resource &&
        route.contractRef &&
        nav.tree.contractLabels.has(route.contractRef) ? (
          <Badge
            variant="outline"
            className="max-w-full shrink whitespace-normal"
          >
            {nav.tree.contractLabels.get(route.contractRef)}
          </Badge>
        ) : null}
        {resource ? (
          <>
            <Badge variant="participant">
              {resource.entityKind === 'party' ? '主体' : '标的物'}
            </Badge>
            <Badge variant="outline">只读支撑契约</Badge>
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

function AttachedReads({
  node,
  nav,
}: {
  node: FlowReviewNode;
  nav: Navigation;
}) {
  if (!nav.showAttachedReads) return null;
  const reads = node.attachedReads.filter(({ id }) =>
    nav.result.visible.has(id),
  );
  return reads.length ? (
    <ul aria-label="附属查询" className="flex flex-col gap-1.5">
      {reads.map(({ id }) => (
        <li key={id}>
          <RouteCard node={nav.tree.byRouteId.get(id)!} nav={nav} />
        </li>
      ))}
    </ul>
  ) : null;
}

function ConfirmationSlot({
  node,
  nav,
  title,
}: {
  node: FlowReviewNode;
  nav: Navigation;
  title: string;
}) {
  const confirmations = node.confirmations.filter(({ route }) =>
    nav.result.visible.has(route.id),
  );
  if (!confirmations.length) return null;
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-1.5 rounded-md border border-success-border bg-success-subtle p-2"
    >
      <p className="font-semibold text-success">{title}</p>
      <ul className="flex flex-col gap-1.5">
        {confirmations.map((confirmation) => (
          <li
            key={confirmation.route.id}
            className="flex min-w-0 flex-col gap-1.5"
          >
            <RouteCard node={confirmation} nav={nav} />
            <AttachedReads node={confirmation} nav={nav} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function BreachEntry({
  entry,
  nav,
}: {
  entry: FlattenedBreachNode;
  nav: Navigation;
}) {
  const {
    node,
    depth,
    parentRouteId,
    isRuleBranch,
    crossContextFromParent,
    sharedReferenceOfRouteId,
  } = entry;
  const { route } = node;
  const branch = route.breachBranch!;
  const parent = nav.tree.byRouteId.get(parentRouteId)?.route.entityLabel;
  const context =
    nav.tree.contractLabels.get(route.contextRef) ??
    (route.contractRef
      ? nav.tree.contractLabels.get(route.contractRef)
      : undefined);
  const hasSeparateEntrance =
    sharedReferenceOfRouteId && route.id !== sharedReferenceOfRouteId;
  return (
    <li className="flex min-w-0 flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline gap-1 text-[11px] text-secondary-foreground">
        <Badge
          variant={node.flowLane === 'escalation' ? 'destructive' : 'warning'}
        >
          L{depth}
        </Badge>
        {parent ? <span>接续 · {parent}</span> : null}
        {isRuleBranch ? (
          <span className="font-medium text-warning">
            规则 {branch.condition ?? branch.relationshipRef} →
          </span>
        ) : null}
        {crossContextFromParent ? (
          <Badge variant="info" className="max-w-full shrink whitespace-normal">
            跨合同{context ? ' · ' + context : ''}
          </Badge>
        ) : null}
      </div>
      {sharedReferenceOfRouteId ? (
        <div className="flex flex-col gap-1 rounded-md border border-info-border bg-info-subtle p-1">
          <button
            type="button"
            onClick={(event) => {
              // A repeated jump must also move focus when selection doesn't change.
              if (nav.selectedId === sharedReferenceOfRouteId)
                event.currentTarget
                  .closest('nav')
                  ?.querySelector<HTMLButtonElement>(
                    'button[aria-current="true"]',
                  )
                  ?.focus();
              nav.onSelect(sharedReferenceOfRouteId, true);
            }}
            className="rounded p-1 text-start text-info hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span aria-hidden="true">↗ </span>转入共享终局：{route.entityLabel}{' '}
            · 一键定位
          </button>
          {hasSeparateEntrance && nav.result.matches.has(route.id) ? (
            <button
              type="button"
              aria-current={nav.selectedId === route.id ? 'true' : undefined}
              className="rounded p-1 text-start text-secondary-foreground hover:underline focus-visible:outline-2 focus-visible:outline-primary aria-[current=true]:bg-accent"
              onClick={() => nav.onSelect(route.id)}
            >
              审阅此入口 ·{' '}
              <code>
                {route.method} {route.path}
              </code>
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <RouteCard node={node} nav={nav} />
          <ConfirmationSlot node={node} nav={nav} title="本级止损闭环" />
          <AttachedReads node={node} nav={nav} />
        </>
      )}
    </li>
  );
}

function SpineItem({ node, nav }: { node: FlowReviewNode; nav: Navigation }) {
  if (!nav.result.visible.has(node.route.id)) return null;
  const chain = node.breachChain.filter(({ node }) =>
    nav.result.visible.has(node.route.id),
  );
  return (
    <li className="flex min-w-0 flex-col gap-1.5">
      <RouteCard node={node} nav={nav} />
      <ConfirmationSlot node={node} nav={nav} title="正常闭环确认" />
      {chain.length ? (
        <section
          aria-label="异常处置链"
          className="flex flex-col gap-1.5 rounded-md border border-warning-border bg-warning-subtle p-2"
        >
          <p className="font-semibold text-warning">异常处置链</p>
          <ol className="flex flex-col gap-2">
            {chain.map((entry) => (
              <BreachEntry
                key={entry.parentRouteId + ':' + entry.node.route.id}
                entry={entry}
                nav={nav}
              />
            ))}
          </ol>
        </section>
      ) : null}
      <AttachedReads node={node} nav={nav} />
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
  const { primaryRoute, attachedReads, writes, children } = resource;
  if (!nav.result.visible.has(primaryRoute.route.id)) return null;
  const reads =
    nav.showAttachedReads || primaryRoute.route.method === 'GET'
      ? attachedReads
      : [];
  return (
    <li className="min-w-0">
      <RouteCard node={primaryRoute} resource={resource} nav={nav} />
      {reads.length || writes.length || children.length ? (
        <ul className="ms-2 mt-1.5 flex flex-col gap-1.5 border-s-2 border-domain-participant-border ps-2 empty:hidden">
          {[...writes, ...reads].map((node) => (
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

function BusinessStages({
  stages,
  nav,
}: {
  stages: readonly FlowReviewStage[];
  nav: Navigation;
}) {
  const headingId = useId();
  const visible = stages
    .map((stage) => ({
      ...stage,
      nodes: stage.nodes.filter(({ route }) =>
        nav.result.visible.has(route.id),
      ),
    }))
    .filter(({ nodes }) => nodes.length);
  if (!visible.length) return null;
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-2 border-t border-border pt-3"
    >
      <h3 id={headingId} className="font-semibold">
        业务履约
      </h3>
      {visible.map(({ key, label, nodes }) => (
        <section key={key} aria-label={label}>
          <h4 className="mb-1.5 text-[11px] font-medium text-secondary-foreground">
            {label}
          </h4>
          <ol className="flex flex-col gap-2">
            {nodes.map((node) => (
              <SpineItem key={node.route.id} node={node} nav={nav} />
            ))}
          </ol>
        </section>
      ))}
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
  const { tree, result } = nav;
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
  const resources = tree.domainResources.filter(({ primaryRoute }) =>
    result.visible.has(primaryRoute.route.id),
  );
  return (
    <nav
      ref={navRef}
      aria-label={result.story ? '业务流骨架' : '接口骨架'}
      className="flex min-w-0 flex-col gap-3 bg-background p-3.5 text-xs [overflow-wrap:anywhere]"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <h2 className="text-sm font-semibold">
          {result.story?.journey
            ? '旅程 API 步骤'
            : result.story
              ? '业务流骨架'
              : `${FLOW_SECTION_LABELS.structural} · API 骨架`}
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
          {resources.length ? (
            <section
              aria-label="领域资源"
              className="flex flex-col gap-2 border-t border-border pt-3"
            >
              <h3 className="font-semibold">领域资源</h3>
              <ul className="flex flex-col gap-2">
                {resources.map((resource) => (
                  <DomainResourceItem
                    key={resource.entityRef}
                    resource={resource}
                    nav={nav}
                  />
                ))}
              </ul>
            </section>
          ) : null}
          <BusinessStages nav={nav} stages={tree.stages} />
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
      ) : !result.matches.size ? (
        <p className="text-muted-foreground">
          {tree.byRouteId.size ? '当前筛选没有匹配的接口。' : '尚无投影路由。'}
        </p>
      ) : null}
    </nav>
  );
}
