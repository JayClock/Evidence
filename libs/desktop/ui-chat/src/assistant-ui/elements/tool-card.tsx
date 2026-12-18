import { cn } from '@evidence/desktop-ui-kit';
import { ChevronDownIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  CollapsibleDisclosure,
  CollapsibleRoot,
  CollapsibleTrigger,
} from './collapsible-root';

const statusDot = {
  running:
    'border-2 border-primary border-t-transparent motion-safe:animate-spin',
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
          className="size-3 -rotate-90 motion-safe:transition-[rotate] duration-(--duration-disclosure) ease-(--ease-enter) group-aria-expanded:rotate-0"
        />
        调用明细
      </CollapsibleTrigger>
      <CollapsibleDisclosure unmount>
        <div className="space-y-2 pt-2">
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
        </div>
      </CollapsibleDisclosure>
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
  const header = (
    <>
      <span
        aria-hidden
        className={cn(
          'shrink-0 rounded-full',
          status === 'running' ? 'size-3' : 'size-[7px]',
          statusDot[status],
        )}
      />
      <span className="min-w-0 flex-1 font-medium">{title}</span>
    </>
  );
  const headerClass =
    'flex w-full items-center gap-2 px-3 py-2 text-start text-xs';
  return (
    <CollapsibleRoot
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
              className="size-3 shrink-0 -rotate-90 text-muted-foreground motion-safe:transition-[rotate] duration-(--duration-disclosure) ease-(--ease-enter) group-aria-expanded:rotate-0"
            />
          </CollapsibleTrigger>
          <CollapsibleDisclosure>
            <div className="flex flex-col gap-1.5 border-t border-border bg-surface px-3 py-2 text-xs text-secondary-foreground">
              {children}
              {engineeringDetails && (
                <ToolEngineeringDetails {...engineeringDetails} />
              )}
            </div>
          </CollapsibleDisclosure>
        </>
      ) : (
        <div className={headerClass}>{header}</div>
      )}
    </CollapsibleRoot>
  );
}
