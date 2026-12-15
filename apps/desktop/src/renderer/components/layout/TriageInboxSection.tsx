import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Button } from '@evidence/desktop-ui-kit';
import type { TriageItem } from '../../screens/editor/triageItems';

export function TriageInboxSection({
  items,
  onSelect,
}: {
  items: readonly TriageItem[];
  onSelect: (item: TriageItem) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  if (!items.length) return null;
  const collapsed = items.length > 4 && !expanded;
  return (
    <section
      aria-label="待确认收件箱"
      className="mb-2 rounded-md border border-warning-border bg-warning-subtle p-1.5"
    >
      <h3 className="px-1 py-1 text-xs font-semibold text-warning">
        待确认收件箱 · {items.length}
      </h3>
      <ul>
        {(collapsed ? items.slice(0, 3) : items).map((item) => (
          <li key={`${item.kind}:${item.id}`}>
            <button
              type="button"
              onClick={() => onSelect(item)}
              className="flex w-full items-center gap-1 rounded px-1 py-1 text-start text-xs hover:bg-background focus-visible:outline-primary"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate" title={item.title}>
                  {item.title}
                </span>
                <span
                  className="block truncate text-[11px] text-muted-foreground"
                  title={item.flowTitle}
                >
                  {item.kind === 'assumption' ? '口径' : '争议'} ·{' '}
                  {item.flowTitle} · 第 {item.sequence} 步
                </span>
              </span>
              <ArrowUpRight aria-hidden="true" className="size-3 shrink-0" />
            </button>
          </li>
        ))}
      </ul>
      {items.length > 4 && (
        <Button
          size="xs"
          variant="ghost"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {collapsed ? `展开其余 ${items.length - 3} 项` : '收起'}
        </Button>
      )}
    </section>
  );
}
