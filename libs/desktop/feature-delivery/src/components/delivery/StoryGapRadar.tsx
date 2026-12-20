import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { rootEntries } from '@evidence/api/delivery';
import { auditUnpairedRequests } from '@evidence/model-core';
import { type EditorClient } from '@evidence/model-session/view';
import { groupDefinedBy, type DomainModelDocument } from '@evidence/schema';
import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import {
  Badge,
  Button,
  SelectField,
  SelectItem,
} from '@evidence/desktop-ui-kit';
import { buildFlowReviewTree } from '../../model/buildFlowReviewTree';
import {
  caseSource,
  contractCalls,
  contractRows,
  matchesContractTarget,
  visibleContractRows,
  type ContractBrowseMode,
  type ContractBrowseView,
  type ContractCall,
  type ContractRow,
  type DeliveryOpenTarget,
} from '../../model/contractBrowser';
import { resolveAcceptanceTarget } from '../../model/acceptanceCases';
import type { AcceptanceReceipts } from '../../model/acceptanceReceipts';
import { StoryDeleteDialog } from './StoryDeleteDialog';
import { ReadStoryRoles } from './ReadStoryRoles';
import { RouteContractInspector } from './RouteContractInspector';
import { RouteEvidencePane } from './RouteEvidencePane';
import {
  NegativeCaseEvidence,
  RouteNegativeChecks,
} from './RouteNegativeChecks';

const modeLabels = {
  stories: '按故事',
  routes: '按接口',
  negative: '异常校验',
} satisfies Record<ContractBrowseMode, string>;

type Props = {
  analysis: LiveDeliveryPreview;
  session?: EditorClient;
  mode: ContractBrowseMode;
  onMode: (mode: ContractBrowseMode) => void;
  view: ContractBrowseView;
  onView: (view: ContractBrowseView) => void;
  onNavigate: (mode: ContractBrowseMode, target: DeliveryOpenTarget) => void;
  listPositions: Partial<Record<ContractBrowseMode, number>>;
  stale: boolean;
  disabled: boolean;
  onOpenAcceptance: (storyId: string, target?: DeliveryOpenTarget) => void;
  onDebugStep?: (flowId: string, intent: ChainStepOpenIntent) => void;
  acceptanceReceipts?: AcceptanceReceipts | null;
  onLocateStory?: (
    flowId: string,
    stepRef?: string,
    fieldName?: string,
  ) => void;
  onFocusEntity?: (ref: string) => void;
  onGenerate?: (ref: string, capability: string) => void;
  actions?: ReactNode;
};

function storyGroups(document?: DomainModelDocument) {
  return [
    {
      name: '主业务故事',
      items: document?.stories.filter((s) => s.kind === 'primary') ?? [],
    },
    {
      name: '违约分支',
      items: document?.stories.filter((s) => s.kind === 'breach_branch') ?? [],
    },
    { name: '领域生命周期', items: document?.domainStories ?? [] },
    { name: '查阅故事', items: document?.readStories ?? [] },
  ];
}

function ContractListItem({
  row,
  pressed,
  onSelect,
}: {
  row: ContractRow;
  pressed: boolean;
  onSelect: () => void;
}) {
  const { call, root, route } = row;
  const method = root ? 'GET' : route?.method;
  const path = root ? '/' : route?.path;
  const title = root ? '发现服务与可用操作' : route?.summary;
  return (
    <button
      type="button"
      aria-label={call ? undefined : `${method} ${path}`}
      aria-pressed={pressed}
      className="block w-full border-t border-border px-3 py-2.5 text-left hover:bg-muted aria-pressed:bg-accent"
      onClick={onSelect}
    >
      {call && (
        <span className="mb-1 block">
          {call.flow.title} · 第 {call.step.sequence} 步 ·{' '}
          {call.step.workObjectLabel}
          <code className="block text-muted-foreground">{call.step.ref}</code>
        </span>
      )}
      {method ? (
        <span className="flex items-baseline gap-2">
          <Badge variant={method === 'GET' ? 'secondary' : 'info'}>
            {method}
          </Badge>
          <code className="min-w-0 [overflow-wrap:anywhere]">{path}</code>
        </span>
      ) : (
        <span className="text-muted-foreground">未绑定接口</span>
      )}
      {title && (
        <span className="mt-1 block text-muted-foreground">{title}</span>
      )}
    </button>
  );
}

function RouteLinks({
  analysis,
  row,
}: {
  analysis: LiveDeliveryPreview;
  row: ContractRow;
}) {
  const route = row.route;
  if (!route) return null;
  const links = analysis.preview.network.edges
    .filter((edge) => edge.targetId === route.id && edge.rel.startsWith('ev:'))
    .map(
      (edge) =>
        [
          edge.rel,
          { href: route.path, title: edge.affordance?.title ?? route.summary },
        ] as const,
    );
  const root =
    analysis.openapi.paths['/']?.get &&
    rootEntries(analysis.reviewRoutes).find(
      (entry) => entry.route.id === route.id,
    );
  if (root) links.push([root.rel, { href: route.path, title: route.summary }]);
  if (!links.length) return null;
  return (
    <details>
      <summary className="cursor-pointer py-1">HAL · 发现链接</summary>
      <pre className="whitespace-pre-wrap wrap-anywhere rounded bg-muted p-2">
        {JSON.stringify({ _links: Object.fromEntries(links) }, null, 2)}
      </pre>
    </details>
  );
}

export function StoryGapRadar({
  analysis,
  session,
  mode,
  onMode,
  view,
  onView,
  onNavigate,
  listPositions,
  stale,
  disabled,
  onOpenAcceptance,
  onDebugStep,
  acceptanceReceipts,
  onLocateStory,
  onFocusEntity,
  onGenerate,
  actions,
}: Props) {
  const document = session?.getDocument();
  const [deleting, setDeleting] = useState<{
    id: string;
    document: DomainModelDocument;
  }>();
  const tree = useMemo(() => buildFlowReviewTree(analysis), [analysis]);
  const calls = useMemo(() => contractCalls(analysis), [analysis]);
  const rows = useMemo(
    () => contractRows(analysis, mode, calls),
    [analysis, mode, calls],
  );
  const visible = visibleContractRows(analysis, rows, view, calls);
  const groups = storyGroups(document);
  const names = new Map(
    analysis.storyFlows.map(({ storyId, title }) => [storyId, title]),
  );
  for (const { items } of groups)
    for (const item of items) names.set(item.id, item.title);
  for (const route of analysis.reviewRoutes)
    for (const id of route.activatedByStories ?? [])
      if (!names.has(id)) names.set(id, id);

  const selected = view.selection;
  const listTarget =
    selected &&
    (mode === 'routes' && selected.routeId !== undefined
      ? { routeId: selected.routeId }
      : selected);
  const requestedRow =
    listTarget && rows.find((row) => matchesContractTarget(row, listTarget));
  const hasSpecificSelection =
    selected &&
    (selected.routeId !== undefined ||
      selected.stepRef !== undefined ||
      selected.caseId !== undefined);
  const ambiguous =
    view.requested &&
    selected?.stepRef !== undefined &&
    rows.filter((row) => matchesContractTarget(row, selected)).length > 1;
  const readStory = document?.readStories.find(({ id }) => id === view.storyId);
  const requestedRead = mode === 'routes' && readStory && selected?.stepRef;
  const invalid = Boolean(
    ambiguous ||
      (requestedRead &&
        !analysis.readBindings?.some(
          ({ ref, routeId }) =>
            ref === requestedRead && routeId === selected.routeId,
        )) ||
      (selected &&
        (hasSpecificSelection
          ? !requestedRow || (view.requested && !visible.includes(requestedRow))
          : view.requested &&
            !!selected.storyId &&
            !names.has(selected.storyId))),
  );
  const current = invalid
    ? undefined
    : requestedRow && visible.includes(requestedRow)
      ? requestedRow
      : visible[0];
  const route = current?.route;
  const node = route && tree.byRouteId.get(route.id);
  const routeCalls = route
    ? calls.filter(({ step }) => step.routeId === route.id)
    : [];
  const chosenCall =
    mode === 'routes' && selected?.routeId === route?.id
      ? routeCalls.find(
          ({ flow, step }) =>
            flow.storyId === selected?.storyId &&
            step.ref === selected?.stepRef,
        )
      : undefined;
  const selectedCallMissing =
    mode === 'routes' &&
    requestedRow === current &&
    !!selected?.stepRef &&
    !requestedRead &&
    !chosenCall;
  const call = current?.call ?? chosenCall;
  const negative = current?.negative;
  const negativeKey =
    negative && JSON.stringify([current?.target.routeId, negative.id]);
  const prerequisitesExpanded =
    !!negativeKey && view.prerequisitesCase === negativeKey;
  const onPrerequisitesExpanded = (open: boolean) =>
    onView({ ...view, prerequisitesCase: open ? negativeKey : undefined });
  const source = negative && caseSource(negative);
  const activeStory =
    call?.flow.storyId ?? source?.sourceFlowId ?? view.storyId;
  const compiled = analysis.acceptanceFlows?.find(
    ({ id }) => id === activeStory,
  );
  const canViewAcceptance =
    !!activeStory && (negative ? !!call : !!compiled || !!call) && !invalid;
  const readiness =
    call &&
    analysis.storyReadiness
      ?.find(({ storyId }) => storyId === call.flow.storyId)
      ?.steps.find(({ stepSequence }) => stepSequence === call.step.sequence);
  const routeAvailability =
    current &&
    route &&
    (call || negative) &&
    resolveAcceptanceTarget(
      analysis,
      {
        routeId: route.id,
        ...(call && { storyId: call.flow.storyId, stepRef: call.step.ref }),
        ...(negative && { caseId: negative.id }),
      },
      acceptanceReceipts,
    );
  const debug = routeAvailability ? routeAvailability.target : undefined;
  const readOnlyReason = routeAvailability
    ? routeAvailability.unavailableReason
    : undefined;

  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = listPositions[mode] ?? 0;
  }, [mode, listPositions]);
  useLayoutEffect(() => {
    if (!view.focus || !current || !selected) return;
    const button = list.current?.querySelector<HTMLButtonElement>(
      'button[aria-pressed=true]',
    );
    button?.scrollIntoView?.({ block: 'nearest' });
    button?.focus({ preventScroll: true });
    onView({ ...view, focus: false });
  }, [current, selected, onView, view]);

  const gaps = analysis.uncoveredCapabilities.filter(
    (gap) => !view.context || gap.contextRef === view.context,
  );
  const missing = useMemo(
    () =>
      document
        ? auditUnpairedRequests(document).filter(({ entityId }) =>
            analysis.reviewRoutes.some(
              (item) =>
                item.entityRef === entityId &&
                (!view.context || view.context === item.contextRef),
            ),
          )
        : [],
    [analysis.reviewRoutes, document, view.context],
  );
  const generate = (entity: string, capability: string) => (
    <Button
      variant="outline"
      size="xs"
      disabled={disabled || !onGenerate}
      onClick={() => onGenerate?.(entity, capability)}
    >
      AI 生成故事
    </Button>
  );
  const filter = (patch: Partial<ContractBrowseView>) => {
    const next = { ...view, ...patch, requested: false, focus: false };
    const retained =
      listTarget &&
      visibleContractRows(analysis, rows, next, calls).some((row) =>
        matchesContractTarget(row, listTarget),
      );
    onView({ ...next, selection: retained ? selected : undefined });
  };
  const select = (target: DeliveryOpenTarget) =>
    onView({ ...view, selection: target, requested: false, focus: false });
  const operation =
    route &&
    analysis.openapi.paths[route.path]?.[
      route.method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete'
    ];
  const negativeRoutes = groupDefinedBy(
    mode === 'negative' ? visible : [],
    (row) => row.target.routeId ?? undefined,
  );
  return (
    <section aria-label="故事与接口" className="border-t border-border text-xs">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-2">
        <fieldset
          className="flex flex-wrap items-center gap-2"
          aria-label="契约浏览方式"
        >
          {Object.entries(modeLabels).map(([key, label]) => (
            <label
              key={key}
              className="flex cursor-pointer items-center gap-1.5 rounded px-2 py-1.5 has-checked:bg-accent"
            >
              <input
                type="radio"
                name="delivery-contract-mode"
                value={key}
                checked={key === mode}
                onChange={() => onMode(key as ContractBrowseMode)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        {analysis.preview.contexts.length > 0 && (
          <SelectField
            aria-label="上下文边界"
            size="sm"
            value={view.context ? `context:${view.context}` : 'all'}
            onValueChange={(key) =>
              filter({
                context:
                  key === 'all' ? undefined : key.slice('context:'.length),
              })
            }
          >
            <SelectItem value="all">全部上下文</SelectItem>
            {analysis.preview.contexts.map(({ id, name }) => (
              <SelectItem key={id} value={`context:${id}`}>
                {name}
              </SelectItem>
            ))}
          </SelectField>
        )}
        {names.size > 0 && (
          <SelectField
            aria-label="筛选故事"
            size="sm"
            value={
              view.storyId && names.has(view.storyId)
                ? `story:${view.storyId}`
                : 'all'
            }
            onValueChange={(key) =>
              filter({
                storyId: key === 'all' ? undefined : key.slice('story:'.length),
              })
            }
          >
            <SelectItem value="all">全部故事</SelectItem>
            {[...names].map(([id, title]) => (
              <SelectItem key={id} value={`story:${id}`}>
                {title}
              </SelectItem>
            ))}
          </SelectField>
        )}
        <input
          type="search"
          aria-label="搜索契约"
          placeholder="搜索凭证、角色、路径或字段"
          value={view.query ?? ''}
          onChange={(event) => filter({ query: event.currentTarget.value })}
          className="h-8 min-w-32 flex-1 rounded-md border border-border bg-background px-2"
        />
        {actions && (
          <div className="ms-auto flex shrink-0 items-center gap-2">
            {actions}
          </div>
        )}
      </div>
      <div className="grid min-w-0 @min-[44rem]/delivery-main:grid-cols-[minmax(13rem,27%)_minmax(0,1fr)]">
        <aside className="min-w-0 border-r border-border">
          <div
            ref={list}
            onScroll={(event) => {
              listPositions[mode] = event.currentTarget.scrollTop;
            }}
            aria-label="契约列表"
            className="max-h-[22rem] overflow-auto overscroll-contain @min-[44rem]/delivery-main:max-h-[min(60vh,38rem)]"
          >
            <h3 className="px-3 py-2 font-semibold">
              {modeLabels[mode]} · {visible.length}
            </h3>
            {mode === 'negative'
              ? [...negativeRoutes.entries()].map(([routeId, entries]) => (
                  <div
                    key={routeId}
                    className="space-y-2 border-t border-border p-2"
                  >
                    <h4 className="min-w-0 font-medium [overflow-wrap:anywhere]">
                      {entries[0]?.route
                        ? `${entries[0].route.method} ${entries[0].route.path}`
                        : routeId}
                    </h4>
                    <RouteNegativeChecks
                      cases={entries.flatMap((row) =>
                        row.negative ? [row.negative] : [],
                      )}
                      selectedId={
                        current?.target.routeId === routeId
                          ? negative?.id
                          : undefined
                      }
                      onSelect={(id) => {
                        const row = entries.find(
                          ({ target }) => target.caseId === id,
                        );
                        if (row) select(row.target);
                      }}
                    />
                  </div>
                ))
              : visible.map((row) => (
                  <ContractListItem
                    key={JSON.stringify(row.target)}
                    row={row}
                    pressed={current === row}
                    onSelect={() => select(row.target)}
                  />
                ))}
          </div>
          <details open className="border-t border-border p-3">
            <summary className="cursor-pointer font-semibold">
              <span>缺口雷达</span> · {gaps.length + missing.length}
            </summary>
            {missing.map((item) => (
              <div key={item.entityId} className="space-y-2 py-2">
                <p>{item.message}</p>
                {generate(item.entityId, item.message)}
              </div>
            ))}
            {gaps.map((gap) => (
              <div
                key={gap.id}
                className="space-y-2 border-b border-border py-2"
              >
                <p>{gap.summary}</p>
                <code className="block text-muted-foreground [overflow-wrap:anywhere]">
                  {gap.method} {gap.path}
                </code>
                {generate(
                  gap.entityRef,
                  `${gap.method} ${gap.path} ${gap.summary}`,
                )}
              </div>
            ))}
            {!gaps.length && !missing.length && (
              <p className="mt-2 text-muted-foreground">
                当前活跃节点没有未覆盖能力。
              </p>
            )}
          </details>
          <details open className="border-t border-border p-3">
            <summary className="cursor-pointer font-semibold">故事管理</summary>
            {groups.map(({ name, items }) => (
              <div key={name} className="mt-2">
                <h4 className="font-medium text-muted-foreground">{name}</h4>
                {items.map((story) => (
                  <div key={story.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-pressed={story.id === view.storyId}
                      className="min-w-0 flex-1 py-1.5 text-left [overflow-wrap:anywhere] hover:underline"
                      onClick={() =>
                        onNavigate(
                          analysis.storyFlows.some(
                            ({ storyId }) => storyId === story.id,
                          )
                            ? 'stories'
                            : 'routes',
                          { storyId: story.id },
                        )
                      }
                    >
                      {story.title}
                    </button>
                    <Button
                      size="xs"
                      variant="ghost"
                      disabled={disabled}
                      aria-label={`删除故事 ${story.title}`}
                      onClick={() =>
                        document && setDeleting({ id: story.id, document })
                      }
                    >
                      删除
                    </Button>
                  </div>
                ))}
              </div>
            ))}
          </details>
        </aside>
        <div className="min-w-0">
          {(!current || selectedCallMissing) && (
            <div className="space-y-2 p-4 text-muted-foreground">
              <p role={invalid || selectedCallMissing ? 'status' : undefined}>
                {invalid || selectedCallMissing
                  ? '指定的契约目标已失效。'
                  : '没有符合条件的契约条目。'}
              </p>
              <Button variant="outline" size="xs" onClick={() => onView({})}>
                清除筛选
              </Button>
            </div>
          )}
          {current?.root && (
            <section className="space-y-2 p-4">
              <h2 className="font-semibold">发现服务与可用操作</h2>
              <p>GET / · 只读根节点</p>
              <pre className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                {JSON.stringify(analysis.openapi.paths['/']?.get, null, 2)}
              </pre>
            </section>
          )}
          {current && (route || call || negative) && (
            <section
              aria-label="契约来源"
              className="space-y-2 border-b border-border p-4"
            >
              {call && (
                <p>
                  第 {call.step.sequence} 步 · {call.step.activity}《
                  {call.step.workObjectLabel}》 · {call.step.actorLabel}
                  {' · '}
                  <code>{call.step.ref}</code>
                </p>
              )}
              {source && (
                <p className="text-muted-foreground">
                  反例来源 ·{' '}
                  {names.get(source.sourceFlowId) ?? source.sourceFlowId} ·{' '}
                  <code>{source.sourceStepRef}</code>
                </p>
              )}
              {route && (
                <>
                  <p className="text-muted-foreground">
                    允许角色 ·{' '}
                    {analysis.candidateRoutes
                      .find(({ id }) => id === route.id)
                      ?.allowedRoleLabels.join(' / ') ||
                      (route.method === 'GET' && route.requiresAuth === false
                        ? '公开查阅'
                        : '内部接口')}
                  </p>
                  {session && readStory && route.method === 'GET' && (
                    <ReadStoryRoles
                      key={`${readStory.id}:${route.id}`}
                      session={session}
                      story={readStory}
                      routeId={route.id}
                      bindings={analysis.readBindings ?? []}
                      disabled={disabled}
                    />
                  )}
                  <RouteLinks analysis={analysis} row={current} />
                  {operation && (
                    <details>
                      <summary className="cursor-pointer py-1">
                        OpenAPI 3.1 · {route.method}
                        {route.domainWrite?.requiresIfMatch
                          ? ' · If-Match 必填'
                          : ''}
                      </summary>
                      <pre className="whitespace-pre-wrap wrap-anywhere rounded bg-muted p-2">
                        {JSON.stringify(operation, null, 2)}
                      </pre>
                    </details>
                  )}
                </>
              )}
              {call &&
                (!route ||
                  !compiled?.steps.some(
                    ({ ref }) => ref === call.step.ref,
                  )) && (
                  <p className="text-muted-foreground">
                    {call.step.bindingError ??
                      readOnlyReason ??
                      '此步骤未编译为可执行用例。'}
                  </p>
                )}
              {negative && !debug && (
                <p className="text-muted-foreground">
                  {readOnlyReason ?? '此反例缺少可执行绑定。'}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {canViewAcceptance && (
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={stale}
                    onClick={() =>
                      onOpenAcceptance(
                        activeStory,
                        call || negative
                          ? {
                              ...current.target,
                              ...(call && {
                                storyId: call.flow.storyId,
                                stepRef: call.step.ref,
                              }),
                            }
                          : undefined,
                      )
                    }
                  >
                    查看 Bruno 验收步骤
                  </Button>
                )}
                {call && onLocateStory && (
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() =>
                      onLocateStory(call.flow.storyId, call.step.ref)
                    }
                  >
                    定位故事步骤
                  </Button>
                )}
                {debug && onDebugStep && (
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={disabled}
                    onClick={() => onDebugStep(debug.storyId, debug.intent)}
                  >
                    打开联调
                  </Button>
                )}
              </div>
            </section>
          )}
          {routeCalls.length > 0 && mode === 'routes' && (
            <section
              aria-label="调用实例"
              className="space-y-2 border-b border-border px-4 py-3"
            >
              <h3 className="font-semibold">调用实例 · {routeCalls.length}</h3>
              <ul className="flex flex-wrap gap-1.5">
                {routeCalls.map((item: ContractCall) => (
                  <li key={`${item.flow.storyId}:${item.step.ref}`}>
                    <Button
                      size="xs"
                      variant="outline"
                      aria-pressed={item === chosenCall}
                      onClick={() =>
                        onView({
                          ...view,
                          selection: {
                            routeId: item.step.routeId,
                            storyId: item.flow.storyId,
                            stepRef: item.step.ref,
                          },
                          requested: false,
                          focus: false,
                        })
                      }
                    >
                      {item.flow.title} · 第 {item.step.sequence} 步 ·{' '}
                      {item.step.ref}
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {node && mode !== 'negative' && (
            <RouteContractInspector
              node={node}
              step={call?.step}
              tree={tree}
              stale={stale}
              onFocusEntity={onFocusEntity}
              onSelect={(id) => onNavigate('routes', { routeId: id })}
              onSelectStory={(storyId) => onNavigate('stories', { storyId })}
              onSelectNegative={(caseId) =>
                onNavigate('negative', { routeId: node.route.id, caseId })
              }
            />
          )}
          {node && !selectedCallMissing && (
            <RouteEvidencePane
              node={node}
              stale={stale}
              comparable={!!analysis.diff}
              activeStoryId={call?.flow.storyId ?? null}
              activeStepId={call?.step.ref ?? null}
              journeyStep={call?.step}
              acceptanceStatus={readiness?.status}
              negativeCase={negative}
              exactInstance={!!call}
              tab={view.evidenceTab ?? 'examples'}
              onTabChange={(evidenceTab) => onView({ ...view, evidenceTab })}
              prerequisitesExpanded={prerequisitesExpanded}
              onPrerequisitesExpanded={onPrerequisitesExpanded}
            />
          )}
          {!node && negative && (
            <div className="p-4">
              <NegativeCaseEvidence
                item={negative}
                stale={stale}
                prerequisitesExpanded={prerequisitesExpanded}
                onPrerequisitesExpanded={onPrerequisitesExpanded}
              />
            </div>
          )}
        </div>
      </div>
      {deleting && session && (
        <StoryDeleteDialog
          storyId={deleting.id}
          document={deleting.document}
          session={session}
          analysis={analysis}
          disabled={disabled}
          onClose={() => setDeleting(undefined)}
        />
      )}
    </section>
  );
}
