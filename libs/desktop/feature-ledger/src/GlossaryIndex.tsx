import { useLayoutEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  Button,
  CATEGORY_TOKENS,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Empty,
  EmptyTitle,
  ScrollArea,
  cn,
} from '@evidence/desktop-ui-kit';
import {
  semanticTermKey as termKey,
  type GlossaryTerm,
  type SemanticTerm as TermRef,
} from '@evidence/model-core';
import type { GlossaryCategory, ScrollPosition } from './useGlossarySession';

type TermGroup = Exclude<GlossaryCategory, 'all' | 'recent'>;

export const GLOSSARY_GROUP_LABELS: Record<TermGroup, string> = {
  evidence: CATEGORY_TOKENS.evidence.label,
  participant: CATEGORY_TOKENS.participant.label,
  role: CATEGORY_TOKENS.role.label,
  context: CATEGORY_TOKENS.context.label,
  field: '字段与指标',
  rule: '业务规则',
};

export function glossaryGroupOf(term: GlossaryTerm): TermGroup {
  return term.kind === 'object' ? term.entity.category : term.kind;
}

interface GlossaryIndexProps {
  terms: readonly GlossaryTerm[];
  selected?: TermRef;
  engineering: boolean;
  searched: boolean;
  recent: boolean;
  className?: string;
  getScroll: () => ScrollPosition | undefined;
  onScrollPositionChange: (position: ScrollPosition) => void;
  collapsedGroups: readonly string[];
  onSetCollapsed: (group: string, collapsed: boolean) => void;
  onSelect: (term: TermRef) => void;
  onClear?: () => void;
}

export function GlossaryIndex({
  terms,
  selected,
  engineering,
  searched,
  recent,
  className,
  getScroll,
  onScrollPositionChange,
  collapsedGroups,
  onSetCollapsed,
  onSelect,
  onClear,
}: GlossaryIndexProps) {
  const scrollArea = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const viewport = scrollArea.current?.querySelector<HTMLElement>(
      '[data-radix-scroll-area-viewport]',
    );
    const scroll = getScroll();
    if (viewport && scroll) {
      viewport.scrollTop = scroll.top;
      viewport.scrollLeft = scroll.left;
    }
  }, [getScroll]);

  const grouped = new Map<string, GlossaryTerm[]>();
  if (recent) grouped.set('最近查看', []);
  else if (!searched) {
    for (const label of Object.values(GLOSSARY_GROUP_LABELS))
      grouped.set(label, []);
  }
  for (const term of terms) {
    const label = searched
      ? '搜索结果'
      : recent
        ? '最近查看'
        : GLOSSARY_GROUP_LABELS[glossaryGroupOf(term)];
    const group = grouped.get(label);
    if (group) group.push(term);
    else grouped.set(label, [term]);
  }
  const selectedKey = selected ? termKey(selected) : undefined;

  return (
    <nav
      aria-label="概念索引"
      className={cn('min-h-0 min-w-0 border-r border-border', className)}
    >
      <ScrollArea
        ref={scrollArea}
        data-glossary-index=""
        className="h-full [&_[data-radix-scroll-area-viewport]]:overscroll-contain"
        onScrollCapture={(event) => {
          if (
            !(event.target instanceof HTMLElement) ||
            !event.target.matches('[data-radix-scroll-area-viewport]')
          )
            return;
          onScrollPositionChange({
            top: event.target.scrollTop,
            left: event.target.scrollLeft,
          });
        }}
      >
        <div
          role="status"
          className="px-3 pt-3 text-xs text-muted-foreground tabular-nums"
        >
          {terms.length} 个词条
        </div>
        {terms.length === 0 ? (
          <Empty className="p-3">
            <EmptyTitle>
              {recent && !searched ? '暂无最近查看。' : '没有匹配的词条。'}
            </EmptyTitle>
            {onClear && (
              <Button size="xs" variant="ghost" onClick={onClear}>
                清空筛选
              </Button>
            )}
          </Empty>
        ) : (
          <div className="flex flex-col gap-2 p-2">
            {[...grouped].map(([label, group]) => {
              if (!group.length) return null;
              return (
                <Collapsible
                  key={label}
                  open={!collapsedGroups.includes(label) || searched}
                  onOpenChange={(open) => onSetCollapsed(label, !open)}
                >
                  {!searched && (
                    <h2>
                      <CollapsibleTrigger asChild>
                        <Button
                          size="xs"
                          variant="ghost"
                          className="group w-full justify-start px-2 text-muted-foreground"
                        >
                          <ChevronDown
                            aria-hidden="true"
                            className="group-data-[state=closed]:-rotate-90"
                          />
                          {label}
                          <span className="ml-auto tabular-nums">
                            {group.length}
                          </span>
                        </Button>
                      </CollapsibleTrigger>
                    </h2>
                  )}
                  <CollapsibleContent>
                    <ul role="list" className="flex flex-col gap-0.5">
                      {group.map((term) => {
                        const key = termKey(term.ref);
                        const detail =
                          term.kind === 'field'
                            ? [
                                term.entity.label || term.entity.name,
                                term.context?.label || term.context?.name,
                                engineering ? term.name : undefined,
                              ]
                                .filter(Boolean)
                                .join(' · ')
                            : engineering && term.name !== term.label
                              ? term.name
                              : undefined;
                        return (
                          <li key={key}>
                            <Button
                              data-glossary-term={key}
                              aria-current={
                                key === selectedKey ? 'page' : undefined
                              }
                              size="sm"
                              variant={
                                key === selectedKey ? 'secondary' : 'ghost'
                              }
                              className="h-auto min-h-control w-full justify-start px-2 py-1 text-left whitespace-normal"
                              onClick={() => onSelect(term.ref)}
                            >
                              {term.kind === 'object' ? (
                                <span
                                  aria-hidden="true"
                                  className="size-1.5 shrink-0 rounded-full"
                                  style={{
                                    backgroundColor:
                                      CATEGORY_TOKENS[term.entity.category]
                                        .stroke,
                                  }}
                                />
                              ) : null}
                              <span className="min-w-0 wrap-anywhere">
                                <span className="block">{term.label}</span>
                                {detail ? (
                                  <span className="block text-xs text-muted-foreground">
                                    {detail}
                                  </span>
                                ) : null}
                              </span>
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                  </CollapsibleContent>
                </Collapsible>
              );
            })}
          </div>
        )}
      </ScrollArea>
    </nav>
  );
}
