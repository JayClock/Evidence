import { useScrollLock } from '@assistant-ui/react';
import { cn } from '@evidence/desktop-ui-kit';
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

type EngineeringDetails = {
  toolName: string;
  args: unknown;
  result: unknown;
};

function formatToolData(value: unknown) {
  if (typeof value === 'string') {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  return value === undefined ? '—' : JSON.stringify(value, null, 2);
}

function ToolEngineeringDetails({
  toolName,
  args,
  result,
}: EngineeringDetails) {
  return (
    <CollapsibleRoot className="border-t border-border pt-1.5 text-muted-foreground">
      <CollapsibleTrigger className="group flex items-center gap-1 rounded-sm text-start hover:text-foreground focus-visible:outline-ring">
        <ChevronDownIcon
          aria-hidden
          className="size-3 -rotate-90 group-aria-expanded:rotate-0"
        />
        调用明细
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-2 pt-2">
        <code className="break-all">{toolName}</code>
        <div>
          <p>入参</p>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap wrap-anywhere">
            {formatToolData(args)}
          </pre>
        </div>
        <div>
          <p>出参</p>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap wrap-anywhere">
            {formatToolData(result)}
          </pre>
        </div>
      </CollapsibleContent>
    </CollapsibleRoot>
  );
}

export function ToolCardShell({
  title,
  status,
  children,
  engineeringDetails,
}: {
  title: string;
  status: ToolCardStatus;
  children?: ReactNode;
  engineeringDetails?: EngineeringDetails;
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
      {children || engineeringDetails ? (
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
              {engineeringDetails && (
                <ToolEngineeringDetails {...engineeringDetails} />
              )}
            </div>
          </CollapsibleContent>
        </>
      ) : (
        <div className={headerClass}>{header}</div>
      )}
    </CollapsibleRoot>
  );
}
