import { groupDefinedBy } from '@evidence/schema';
import { useMemo } from 'react';
import { aggregateTree, type DomainGraph } from '@evidence/model-core';
import type { DeliveryCandidateRoute } from '@evidence/desktop-contracts/delivery';
import { Badge, Button, cn } from '@evidence/desktop-ui-kit';
import { useCanvasChainPresentation } from './CanvasChainPresentation';

export function DomainFocusCanvas({
  graph,
  contextRef,
  selection,
  routes,
  onExit,
  onSelect,
  onDelivery,
  engineering,
  onToggleLens,
}: {
  graph: DomainGraph;
  contextRef: string;
  selection?: string | null;
  routes?: readonly Pick<
    DeliveryCandidateRoute,
    'entityRef' | 'method' | 'activatedByStories' | 'id'
  >[];
  onExit: () => void;
  onSelect: (id: string) => void;
  onDelivery: () => void;
  engineering: boolean;
  onToggleLens: () => void;
}) {
  const children = useMemo(
    () =>
      groupDefinedBy(
        [...aggregateTree(graph.document, contextRef).values()],
        (node) => node.parentRef ?? null,
      ),
    [graph, contextRef],
  );
  const chain = useCanvasChainPresentation();
  function tree(parent?: string) {
    const entries = children.get(parent ?? null);
    if (!entries) return null;
    return (
      <ul
        className={cn(
          'space-y-3',
          parent && 'ml-6 mt-3 border-l border-border-strong pl-6',
        )}
      >
        {entries.map(({ entity, ownerRoleRefs }) => {
          const writes =
            routes?.filter(
              (route) =>
                route.entityRef === entity.id &&
                route.method !== 'GET' &&
                route.activatedByStories.length > 0,
            ) ?? [];
          const rules = graph
            .rules()
            .filter((rule) => rule.trigger?.subjectRef === entity.id);
          const receipt = engineering
            ? chain.stepOf(entity.id)?.receipt
            : undefined;
          return (
            <li key={entity.id} className="relative">
              {parent && (
                <span className="absolute top-6 -left-6 w-6 border-t border-border-strong" />
              )}
              <button
                type="button"
                data-node-id={entity.id}
                aria-pressed={selection === entity.id}
                className={cn(
                  'w-full rounded-lg border bg-surface p-3 text-left shadow-sm hover:border-primary focus-visible:outline-2 focus-visible:outline-primary',
                  selection === entity.id
                    ? 'border-primary ring-1 ring-primary'
                    : 'border-border',
                )}
                onClick={() => onSelect(entity.id)}
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{entity.label}</span>
                  <span className="text-xs text-muted-foreground">
                    {parent ? '子实体' : '聚合根'}
                  </span>
                  {receipt && (
                    <Badge variant={receipt.passed ? 'info' : 'outline'}>
                      {receipt.status}
                    </Badge>
                  )}
                </span>
                <span className="mt-2 flex flex-wrap gap-1">
                  {writes.map((route) => (
                    <Badge key={route.id} variant="info">
                      {route.method}
                      {` · ${route.activatedByStories.length} 个故事`}
                    </Badge>
                  ))}
                  {!writes.length && <Badge variant="outline">只读</Badge>}
                  {rules.map((rule) => (
                    <Badge key={rule.id} variant="outline">
                      {rule.label}
                    </Badge>
                  ))}
                </span>
                {!!entity.roleRefs?.length && (
                  <span className="mt-2 block text-xs text-muted-foreground">
                    {entity.roleRefs
                      .map(
                        (id) =>
                          `${graph.getEntity(id)?.label ?? id}（${ownerRoleRefs.includes(id) ? '所属方' : '全局'}）`,
                      )
                      .join(' · ')}
                  </span>
                )}
              </button>
              {tree(entity.id)}
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <section
      aria-label="领域聚合"
      className="absolute inset-0 flex flex-col bg-background text-sm"
      data-canvas-control=""
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-border bg-surface px-4 py-3">
        <Button variant="ghost" size="xs" onClick={onExit}>
          全局画布
        </Button>
        <span className="text-muted-foreground">/</span>
        <strong>{graph.getEntity(contextRef)?.label}</strong>
        <Button
          size="xs"
          variant="outline"
          className="ml-auto"
          onClick={onToggleLens}
        >
          {engineering ? '业务视角' : '工程视角'} · Shift+D
        </Button>
        <Button size="xs" variant="outline" onClick={onDelivery}>
          交付中心
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-6 pt-6 pb-48">
        <div className="mx-auto max-w-2xl">
          {tree() ?? <p>此领域尚未声明聚合根。</p>}
        </div>
      </div>
    </section>
  );
}
