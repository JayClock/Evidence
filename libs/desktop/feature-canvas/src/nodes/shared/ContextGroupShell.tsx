import type { ReactNode } from 'react';
import {
  Badge,
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@evidence/desktop-ui-kit';
import { useCanvasInteraction } from '../../CanvasInteractionContext';
import { FLOW_HIGHLIGHT_STYLES } from '../../colors';
import type { ContextNodeData } from '../../useReactFlowAdapter';
import { EdgeHandles } from './EdgeHandles';

export interface ContextPaper {
  fill: string;
  border: string;
}

/** The paper under the notes. React Flow owns the child nodes and their coordinates. */
export function ContextGroupShell({
  data,
  paper,
  headerExtra,
  children,
}: {
  data: ContextNodeData;
  paper: ContextPaper;
  headerExtra?: ReactNode;
  children?: ReactNode;
}) {
  const {
    flowActive,
    graph,
    onOpenDomain,
    onSelectNode,
    onViewConcept,
    reading,
  } = useCanvasInteraction();
  const { contextId, label, outOfScope, removals } = data;
  const context = graph.getEntity(contextId);
  const domain = !outOfScope && context?.kind === 'domain' && onOpenDomain;
  const viewConcept =
    !outOfScope && context?.category === 'context' && onViewConcept;
  const paperNode = (
    <div
      role="group"
      aria-label={data.label}
      data-context-id={data.contextId}
      className={[
        'h-full w-full rounded-[14px] border border-dashed transition-[border-color,opacity] duration-(--duration-state) ease-(--ease-state)',
        data.dimmed ? 'opacity-30' : 'opacity-100',
      ].join(' ')}
      style={{
        opacity:
          (data.outOfScope || (flowActive && data.dimmed)) && !reading
            ? FLOW_HIGHLIGHT_STYLES.dimOpacity
            : undefined,
        pointerEvents: viewConcept ? 'auto' : 'none',
        backgroundColor: reading
          ? 'color-mix(in srgb, var(--color-muted) 54%, transparent)'
          : paper.fill,
        borderColor: reading ? 'var(--color-slate-400)' : paper.border,
      }}
    >
      <div
        className={
          reading
            ? 'absolute inset-x-4 -top-[14px] flex justify-center text-[13px] font-semibold text-secondary-foreground [&>div>span:first-child]:border [&>div>span:first-child]:border-border-strong [&>div>span:first-child]:bg-muted [&>div>span:first-child]:px-5 [&>div>span:first-child]:py-1'
            : 'absolute inset-x-4 top-2 flex flex-col gap-0.5 text-[11px] font-medium tracking-wide text-secondary-foreground'
        }
      >
        <div className="flex items-center gap-2">
          {domain || viewConcept ? (
            <button
              type="button"
              title={domain ? '双击查看领域聚合' : label}
              className="nodrag pointer-events-auto truncate rounded bg-surface/85 px-1.5 py-0.5 text-secondary-foreground hover:underline"
              onDoubleClick={
                domain
                  ? (event) => {
                      event.stopPropagation();
                      domain(contextId);
                    }
                  : undefined
              }
              onClick={(event) => {
                if (domain && event.detail === 0) {
                  domain(contextId);
                } else if (viewConcept) {
                  event.stopPropagation();
                  onSelectNode(contextId, event.metaKey || event.ctrlKey);
                }
              }}
            >
              {label}
            </button>
          ) : (
            <span
              className="truncate rounded bg-surface/85 px-1.5 py-0.5 text-secondary-foreground"
              title={label}
            >
              {label}
            </span>
          )}
          {headerExtra}
          {removals && (
            <Badge
              variant="outline"
              className="border-destructive-border bg-destructive-subtle text-destructive"
            >
              已删除{' '}
              {[
                removals.nodes ? `${removals.nodes} 个对象` : '',
                removals.edges ? `${removals.edges} 条关系` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </Badge>
          )}
        </div>
      </div>
      {children}
      <EdgeHandles />
    </div>
  );
  if (!viewConcept) return paperNode;
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{paperNode}</ContextMenuTrigger>
      <ContextMenuContent
        aria-label={`${label}的操作`}
        data-evidence-capture-hide=""
        onClick={(event) => event.stopPropagation()}
      >
        <ContextMenuGroup>
          <ContextMenuItem onSelect={() => onSelectNode(contextId, false)}>
            选择对象
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => viewConcept(contextId)}>
            查看概念词典
          </ContextMenuItem>
        </ContextMenuGroup>
      </ContextMenuContent>
    </ContextMenu>
  );
}
