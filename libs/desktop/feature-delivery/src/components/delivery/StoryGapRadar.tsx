import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { rootEntries } from '@evidence/api/delivery';
import { auditUnpairedRequests } from '@evidence/model-core';
import { type EditorClient } from '@evidence/model-session/view';
import type { DomainModelDocument } from '@evidence/schema';
import {
  Badge,
  Button,
  SelectField,
  SelectItem,
  cn,
} from '@evidence/desktop-ui-kit';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { buildFlowReviewTree } from '../../model/buildFlowReviewTree';
import { StoryDeleteDialog } from './StoryDeleteDialog';
import { ReadStoryRoles } from './ReadStoryRoles';
import { RouteContractInspector } from './RouteContractInspector';

type Props = {
  analysis: LiveDeliveryPreview;
  session?: EditorClient;
  filter: string | undefined;
  onFilter: (id: string | undefined) => void;
  disabled: boolean;
  selectedId: string | null;
  context?: string;
  onContext: (id: string | undefined) => void;
  focusSelection?: boolean;
  onInspect: (id: string) => void;
  onSelectStory: (id: string) => void;
  onOpenReview: (routeId?: string, negativeId?: string) => void;
  onFocusEntity?: (ref: string) => void;
  onGenerate?: (ref: string, capability: string) => void;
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
export function StoryGapRadar({
  session,
  filter,
  onFilter: setFilter,
  analysis,
  disabled,
  selectedId,
  context,
  onContext: setContext,
  focusSelection,
  onInspect,
  onSelectStory,
  onOpenReview,
  onFocusEntity,
  onGenerate,
}: Props) {
  const document = session?.getDocument();
  const [deleting, setDeleting] = useState<{
    id: string;
    document: DomainModelDocument;
  }>();

  const contexts = analysis.preview.contexts;
  const activeContext = contexts.some(({ id }) => id === context)
    ? context
    : undefined;
  const inContext = ({ contextRef }: { contextRef: string }) =>
    !activeContext || activeContext === contextRef;
  const groups = storyGroups(document);
  const names = new Map<string, string>();
  for (const group of groups)
    for (const item of group.items) names.set(item.id, item.title);
  const tree = useMemo(() => buildFlowReviewTree(analysis), [analysis]);
  const routes = analysis.reviewRoutes;
  const gaps = analysis.uncoveredCapabilities.filter(inContext);
  const missing = useMemo(
    () =>
      document
        ? auditUnpairedRequests(document).filter((i) =>
            routes.some((r) => r.entityRef === i.entityId),
          )
        : [],
    [document, routes],
  );
  const active = filter && names.has(filter) ? filter : undefined;
  const readStory = document?.readStories.find((s) => s.id === active);
  const scoped = routes.filter(inContext);
  const visible = active
    ? scoped.filter((r) => r.activatedByStories?.includes(active))
    : scoped;
  const scopedMissing = activeContext
    ? missing.filter(({ entityId }) =>
        scoped.some(({ entityRef }) => entityRef === entityId),
      )
    : missing;
  const current = visible.find((r) => r.id === selectedId) ?? visible[0];
  const inspected = current && tree.byRouteId.get(current.id);
  const routeButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (!focusSelection || !selectedId || selectedId !== current?.id) return;
    routeButton.current?.scrollIntoView?.({ block: 'nearest' });
    routeButton.current?.focus({ preventScroll: true });
  }, [focusSelection, selectedId, current?.id]);

  const action = (entity: string, text: string) => (
    <Button
      variant="outline"
      size="xs"
      disabled={disabled || !onGenerate}
      onClick={() => onGenerate?.(entity, text)}
    >
      AI 生成故事
    </Button>
  );
  const links = useMemo(() => {
    if (!current) return {};
    const entries = analysis.preview.network.edges
      .filter((e) => e.targetId === current.id && e.rel.startsWith('ev:'))
      .map((e) => [
        e.rel,
        { href: current.path, title: e.affordance?.title ?? current.summary },
      ]);
    const root =
      analysis.openapi.paths['/']?.get &&
      rootEntries(routes).find((e) => e.route.id === current.id);
    if (root)
      entries.push([root.rel, { href: current.path, title: current.summary }]);
    return Object.fromEntries(entries);
  }, [analysis, current, routes]);
  const operation =
    current &&
    analysis.openapi.paths[current.path]?.[
      current.method.toLowerCase() as
        | 'get'
        | 'post'
        | 'put'
        | 'patch'
        | 'delete'
    ];
  return (
    <section
      aria-label="故事与接口"
      className="grid min-h-0 grid-cols-[minmax(120px,22%)_minmax(0,1fr)] border-t border-border text-xs @min-[56rem]/delivery-main:grid-cols-[20%_31%_minmax(0,1fr)]"
    >
      {contexts.length > 0 && (
        <div className="col-span-full flex items-center gap-2 border-b border-border px-[18px] py-2">
          <span aria-hidden="true">上下文边界</span>
          <SelectField
            aria-label="上下文边界"
            size="sm"
            value={activeContext ? `context:${activeContext}` : 'all'}
            onValueChange={(key) =>
              setContext(
                key === 'all' ? undefined : key.slice('context:'.length),
              )
            }
          >
            <SelectItem value="all">全部上下文</SelectItem>
            {contexts.map(({ id, name }) => (
              <SelectItem key={id} value={`context:${id}`}>
                {name}
              </SelectItem>
            ))}
          </SelectField>
        </div>
      )}
      <aside className="border-r border-border bg-muted/30 p-2">
        <button
          type="button"
          aria-pressed={!active}
          onClick={() => setFilter(undefined)}
          className="w-full rounded px-2 py-2 text-left font-semibold hover:bg-muted aria-pressed:bg-accent"
        >
          全部接口 · {scoped.length}
        </button>
        {groups.map((group) => (
          <details open key={group.name} className="mt-2">
            <summary className="cursor-pointer px-1 py-2 font-medium text-muted-foreground">
              {group.name}
              <span className="float-right">{group.items.length}</span>
            </summary>
            {group.items.map((s) => (
              <div
                key={s.id}
                className={cn(
                  'group flex items-center rounded hover:bg-muted',
                  active === s.id && 'bg-accent',
                )}
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 px-2 py-2 text-left [overflow-wrap:anywhere]"
                  aria-pressed={active === s.id}
                  onClick={() => setFilter(s.id)}
                >
                  {s.title}
                  {s.type === 'read_story' && s.origin === 'ai_derived' && (
                    <span
                      aria-hidden="true"
                      className="ml-1 text-[10px] font-medium text-muted-foreground"
                    >
                      AI
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`删除故事 ${s.title}`}
                  onClick={() =>
                    document && setDeleting({ id: s.id, document })
                  }
                  className="shrink-0 rounded p-1.5 text-muted-foreground hover:text-destructive focus-visible:text-destructive"
                >
                  删除
                </button>
              </div>
            ))}
          </details>
        ))}
      </aside>
      <div className="min-w-0 border-r border-border">
        <h3 className="px-3 py-2 font-semibold">
          已生长接口 · {visible.length}
        </h3>
        {active && analysis.acceptanceFlows?.some((f) => f.id === active) && (
          <Button
            variant="outline"
            className="mx-3 mb-2"
            size="xs"
            onClick={() => onSelectStory(active)}
          >
            查看 Bruno 验收步骤
          </Button>
        )}
        {visible.map((route) => (
          <button
            key={route.id}
            type="button"
            aria-label={`${route.method} ${route.path}`}
            aria-pressed={current === route}
            className="block w-full border-t border-border px-3 py-2.5 text-left hover:bg-muted aria-pressed:bg-accent"
            ref={current === route ? routeButton : undefined}
            onClick={() => onInspect(route.id)}
          >
            <span className="flex items-baseline gap-2">
              <Badge variant={route.method === 'GET' ? 'secondary' : 'info'}>
                {route.method}
              </Badge>
              <code className="min-w-0 [overflow-wrap:anywhere]">
                {route.path}
              </code>
            </span>
            <span className="mt-1 block text-muted-foreground">
              {route.summary} · {route.activatedByStories?.length ?? 0} 个故事
            </span>
          </button>
        ))}
        {!visible.length && (
          <p className="p-3 text-muted-foreground">暂无可发布的故事步骤。</p>
        )}
        <div className="mt-2 border-t border-border p-3">
          <h3 className="mb-2 font-semibold">
            缺口雷达
            <span className="float-right">
              {gaps.length + scopedMissing.length}
            </span>
          </h3>
          {scopedMissing.map((i) => (
            <div key={i.entityId} className="space-y-2 py-2">
              <p>{i.message}</p>
              {action(i.entityId, i.message)}
            </div>
          ))}
          {gaps.map((r) => (
            <div key={r.id} className="space-y-2 border-b border-border py-2">
              <p>{r.summary}</p>
              <code className="block text-muted-foreground [overflow-wrap:anywhere]">
                {r.method} {r.path}
              </code>
              {action(r.entityRef, `${r.method} ${r.path} ${r.summary}`)}
            </div>
          ))}
          {!scopedMissing.length && !gaps.length && (
            <p className="text-muted-foreground">
              当前活跃节点没有未覆盖能力。
            </p>
          )}
        </div>
      </div>
      <div className="col-span-2 min-w-0 @min-[56rem]/delivery-main:col-span-1">
        {current && (
          <div className="space-y-2 border-b border-border p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">接口溯源</h3>
              <Button
                size="xs"
                variant="outline"
                onClick={() => onOpenReview(current.id)}
              >
                审核接口
              </Button>
            </div>
            {current.activatedByStories?.map((id) => (
              <button
                type="button"
                key={id}
                onClick={() => setFilter(id)}
                className="mr-2 rounded bg-accent px-2 py-1 text-left hover:underline"
              >
                {names.get(id) ?? id}
              </button>
            ))}
            {analysis.storyFlows.flatMap((f) =>
              f.steps
                .filter((s) => s.routeId === current.id)
                .map((s) => (
                  <button
                    type="button"
                    className="block text-primary hover:underline"
                    key={`${f.storyId}:${s.ref}`}
                    onClick={() => onSelectStory(f.storyId)}
                  >
                    {s.ref}
                  </button>
                )),
            )}
            <p className="text-muted-foreground">
              允许角色 ·{' '}
              {analysis.candidateRoutes
                .find((r) => r.id === current.id)
                ?.allowedRoleLabels.join(' / ') ||
                (current.method === 'GET' && current.requiresAuth === false
                  ? '公开查阅'
                  : '内部接口')}
            </p>
            {session && readStory && current.method === 'GET' && (
              <ReadStoryRoles
                key={`${readStory.id}:${current.id}`}
                session={session}
                story={readStory}
                routeId={current.id}
                bindings={analysis.readBindings ?? []}
                disabled={disabled}
              />
            )}
            {Object.keys(links).length > 0 && (
              <details>
                <summary className="cursor-pointer py-1">
                  HAL · 发现链接
                </summary>
                <pre className="whitespace-pre-wrap wrap-anywhere rounded bg-muted p-2">
                  {JSON.stringify({ _links: links }, null, 2)}
                </pre>
              </details>
            )}
            {operation && (
              <details>
                <summary className="cursor-pointer py-1">
                  OpenAPI 3.1 · {current.method}{' '}
                  {current.domainWrite?.requiresIfMatch
                    ? ' · If-Match 必填'
                    : ''}
                </summary>
                <pre className="whitespace-pre-wrap wrap-anywhere rounded bg-muted p-2">
                  {JSON.stringify(operation, null, 2)}
                </pre>
              </details>
            )}
          </div>
        )}
        {inspected && (
          <RouteContractInspector
            key={inspected.route.id}
            node={inspected}
            tree={tree}
            stale={disabled}
            step={undefined}
            onSelect={(id) => {
              setFilter(undefined);
              onInspect(id);
            }}
            onSelectStory={onSelectStory}
            onSelectNegative={(id) => onOpenReview(inspected.route.id, id)}
            onFocusEntity={onFocusEntity}
          />
        )}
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
