import { useId, type ReactNode } from 'react';
import { ArrowLeft, MoreHorizontal } from 'lucide-react';
import type { InspectorHeaderMeta } from '@evidence-poc/desktop-feature-inspector';

import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuTrigger,
  cn,
} from '@evidence-poc/desktop-ui-kit';

interface InspectorShellProps {
  header: InspectorHeaderMeta;
  moreActions?: ReactNode;
  collapsed: boolean;
  engineeringLens?: boolean;
  onReturnToCanvas: () => void;
  returnOnEscape?: boolean;
  children: ReactNode;
}

export const InspectorShell = ({
  header: { badge, title, subtitle },
  moreActions,
  collapsed,
  engineeringLens = false,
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
        'flex h-full min-h-0 flex-col',
        engineeringLens ? 'bg-canvas-dev-bg' : 'bg-background',
      )}
    >
      <header
        data-workbench-chrome=""
        className="relative flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3"
      >
        {engineeringLens && (
          <span
            aria-hidden="true"
            data-evidence-capture-hide=""
            className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-dev-accent"
          />
        )}
        <div className="flex min-w-0 items-center gap-1.5">
          {badge && (
            <Badge variant={badge.variant} className="shrink-0">
              {badge.label}
            </Badge>
          )}
          <h2
            id={headingId}
            title={title}
            className="min-w-0 truncate text-xs font-semibold"
          >
            {title}
          </h2>
          {subtitle && (
            <>
              <span aria-hidden="true" className="text-muted-foreground">
                ·
              </span>
              <span
                title={subtitle}
                className="min-w-0 truncate text-xs text-muted-foreground"
              >
                {subtitle}
              </span>
            </>
          )}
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
