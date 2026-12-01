import { useId, type ReactNode } from 'react';
import { ArrowLeft, MoreHorizontal } from 'lucide-react';

import {
  Badge,
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuTrigger,
} from '@evidence-poc/desktop-ui-kit';

interface InspectorShellProps {
  title: string;
  modeBadge: string;
  devMode: boolean;
  moreActions?: ReactNode;
  collapsed: boolean;
  onReturnToCanvas: () => void;
  returnOnEscape?: boolean;
  children: ReactNode;
}

export const InspectorShell = ({
  title,
  modeBadge,
  devMode,
  moreActions,
  collapsed,
  onReturnToCanvas,
  returnOnEscape = true,
  children,
}: InspectorShellProps) => {
  const headingId = useId();
  return (
    <section
      data-region="right-inspector"
      aria-labelledby={headingId}
      inert={collapsed}
      onKeyDown={(event) => {
        if (
          event.key !== 'Escape' ||
          event.defaultPrevented ||
          event.nativeEvent.isComposing ||
          !returnOnEscape ||
          (event.target instanceof Element &&
            event.target.closest(
              'input, textarea, select, [contenteditable="true"], [role="dialog"]',
            ))
        )
          return;
        event.preventDefault();
        onReturnToCanvas();
      }}
      className={cn(
        'flex h-full min-h-0 flex-col bg-surface',
        devMode && 'border-l border-l-dev-accent',
      )}
    >
      <header
        data-workbench-chrome=""
        className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-3"
      >
        <div className="flex min-w-0 items-center gap-2">
          <h2 id={headingId} className="truncate text-xs font-semibold">
            {title}
          </h2>
          <Badge
            className={
              devMode
                ? 'border-dev-border bg-dev-subtle text-dev-accent'
                : 'bg-muted text-secondary-foreground'
            }
          >
            {modeBadge}
          </Badge>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {moreActions && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="更多操作"
                >
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" aria-label="更多操作">
                <DropdownMenuGroup>{moreActions}</DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="返回画布"
            title={returnOnEscape ? '返回画布（Esc）' : '返回画布'}
            onClick={onReturnToCanvas}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
        </div>
      </header>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
    </section>
  );
};
