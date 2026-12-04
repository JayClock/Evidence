import { useScrollLock } from '@assistant-ui/react';
import { cn } from '@evidence-poc/desktop-ui-kit';
import { ChevronDownIcon } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import {
  CollapsibleContent,
  CollapsibleRoot,
  CollapsibleTrigger,
} from './collapsible-root';

const statusDot = {
  running: 'bg-primary motion-safe:animate-pulse',
  ok: 'bg-success',
  warn: 'bg-warning',
  error: 'bg-destructive',
  cancelled: 'bg-muted-foreground',
};
export type ToolCardStatus = keyof typeof statusDot;

export function ToolCardShell({
  title,
  toolName,
  status,
  children,
}: {
  title: string;
  toolName: string;
  status: ToolCardStatus;
  children?: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const lockScroll = useScrollLock(root, 200);
  const header = (
    <>
      <span
        aria-hidden
        className={cn('size-[7px] shrink-0 rounded-full', statusDot[status])}
      />
      <span className="min-w-0 flex-1 font-medium">{title}</span>
      <code
        className="max-w-2/5 truncate text-muted-foreground"
        title={toolName}
      >
        {toolName}
      </code>
    </>
  );
  const headerClass =
    'flex w-full items-center gap-2 px-3 py-2 text-start text-xs';
  return (
    <CollapsibleRoot
      ref={root}
      onOpenChange={lockScroll}
      data-status={status}
      className="overflow-hidden rounded-lg border border-border bg-background"
    >
      {children ? (
        <>
          <CollapsibleTrigger
            className={cn(
              headerClass,
              'group hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
            )}
          >
            {header}
            <ChevronDownIcon
              aria-hidden
              className="size-3 shrink-0 -rotate-90 text-muted-foreground motion-safe:transition-transform motion-safe:duration-200 group-aria-expanded:rotate-0"
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="overflow-hidden duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-safe:data-[state=closed]:animate-collapsible-up motion-safe:data-[state=open]:animate-collapsible-down">
            <div className="flex flex-col gap-1.5 border-t border-border bg-surface px-3 py-2 text-xs text-secondary-foreground">
              {children}
            </div>
          </CollapsibleContent>
        </>
      ) : (
        <div className={headerClass}>{header}</div>
      )}
    </CollapsibleRoot>
  );
}
