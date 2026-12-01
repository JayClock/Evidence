import { useMemo } from 'react';
import { ChevronDown, Plus } from 'lucide-react';

import type { DomainGraph } from '@evidence-poc/evidence-model-core';
import type { EntityAST } from '@evidence-poc/evidence-schema';
import {
  Button,
  cn,
  ScrollArea,
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
} from '@evidence-poc/desktop-ui-kit';

const GROUPS = [
  { category: 'evidence', label: '核心事实 (Evidence)' },
  { category: 'participant', label: '参与方 (Participant)' },
  { category: 'role', label: '角色 (Role)' },
] as const;

type DirectoryCategory = (typeof GROUPS)[number]['category'];

interface EntityDrawerProps {
  graph: DomainGraph;
  selectedNodeId: string | null;
  onReveal: (nodeId: string) => void;
  onCreate: () => void;
}

export const EntityDrawer = ({
  graph,
  selectedNodeId,
  onReveal,
  onCreate,
}: EntityDrawerProps) => {
  const { groups, count } = useMemo(() => {
    const groups: Record<DirectoryCategory, EntityAST[]> = {
      evidence: [],
      participant: [],
      role: [],
    };
    let count = 0;
    for (const entity of graph.entities()) {
      // Contexts are containers, not selectable canvas nodes.
      if (entity.category === 'context') continue;
      groups[entity.category].push(entity);
      count += 1;
    }
    return { groups, count };
  }, [graph]);

  return (
    <aside
      aria-label="实体目录"
      data-workbench-chrome=""
      className="flex w-[220px] shrink-0 flex-col border-r border-border bg-surface"
    >
      <header className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border px-3">
        <h2 className="text-xs font-semibold text-foreground">
          实体目录 ({count})
        </h2>
        <Button type="button" size="xs" variant="ghost" onClick={onCreate}>
          <Plus aria-hidden="true" className="size-3" />
          铺设凭证
        </Button>
      </header>
      <ScrollArea className="flex-1 p-2">
        {count === 0 ? (
          <p className="px-1.5 py-1 text-xs text-muted-foreground">
            暂无可定位的实体
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {GROUPS.map(({ category, label }) => {
              const entities = groups[category];
              if (entities.length === 0) return null;
              return (
                <Collapsible key={category} defaultOpen asChild>
                  <section>
                    <h3>
                      <CollapsibleTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          className="group w-full justify-start"
                        >
                          <ChevronDown
                            aria-hidden="true"
                            className="size-3 group-data-[state=closed]:-rotate-90"
                          />
                          {label}
                        </Button>
                      </CollapsibleTrigger>
                    </h3>
                    <CollapsibleContent asChild>
                      <ul>
                        {entities.map((entity) => {
                          const selected = selectedNodeId === entity.id;
                          return (
                            <li key={entity.id}>
                              <ContextMenu>
                                <ContextMenuTrigger asChild>
                                  <button
                                    type="button"
                                    aria-current={selected || undefined}
                                    title={`${entity.label} · ${entity.id}`}
                                    onClick={() => onReveal(entity.id)}
                                    className={cn(
                                      'flex min-h-7 w-full items-center gap-2 rounded px-2 text-start text-xs focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary focus-visible:outline-none',
                                      selected
                                        ? 'bg-muted font-medium text-foreground'
                                        : 'text-secondary-foreground hover:bg-background hover:text-foreground',
                                    )}
                                  >
                                    <span className="min-w-0 flex-1 truncate">
                                      {entity.label}
                                    </span>
                                    {selected ? (
                                      <span
                                        aria-hidden="true"
                                        className="size-1.5 shrink-0 rounded-full bg-primary"
                                      />
                                    ) : null}
                                  </button>
                                </ContextMenuTrigger>
                                <ContextMenuContent
                                  aria-label={`${entity.label}的操作`}
                                >
                                  <ContextMenuGroup>
                                    <ContextMenuItem
                                      onSelect={() => onReveal(entity.id)}
                                    >
                                      在画布中定位
                                    </ContextMenuItem>
                                  </ContextMenuGroup>
                                </ContextMenuContent>
                              </ContextMenu>
                            </li>
                          );
                        })}
                      </ul>
                    </CollapsibleContent>
                  </section>
                </Collapsible>
              );
            })}
          </div>
        )}
      </ScrollArea>
    </aside>
  );
};
