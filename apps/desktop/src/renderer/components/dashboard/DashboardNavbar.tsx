import { FolderOpen } from 'lucide-react';
import {
  ariaShortcuts,
  Button,
  commandKeys,
  Kbd,
  shortcutLabel,
  cn,
} from '@evidence/desktop-ui-kit';
import { AiModelStatusPill } from '../settings/AiModelStatusPill';
import { SettingsButton } from '../settings/SettingsButton';

export function DashboardNavbar({
  openDisabled,
  onOpen,
  isMac,
}: {
  openDisabled: boolean;
  onOpen: () => void;
  isMac: boolean;
}) {
  return (
    <header
      onDoubleClick={(event) => {
        const target = event.target;
        if (
          target instanceof Element &&
          target.closest('button, a, input, textarea, select, [role="button"]')
        )
          return;
        void window.evidenceAPI.system.toggleWindowMaximize();
      }}
      className={cn(
        'evidence-drag-region flex min-h-dashboard-navbar-height shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-border bg-surface px-8 py-2',
        isMac && 'pl-[var(--evidence-traffic-light-space)]',
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-7 shrink-0 place-items-center rounded-md bg-primary text-sm text-primary-foreground"
        >
          ❖
        </span>
        <span className="text-sm font-bold text-foreground">
          Evidence Studio
        </span>
      </div>
      <div className="evidence-no-drag flex flex-wrap items-center gap-2.5">
        <AiModelStatusPill compact />
        <SettingsButton />
        <Button
          aria-keyshortcuts={ariaShortcuts(commandKeys.openProject)}
          variant="outline"
          disabled={openDisabled}
          onClick={onOpen}
          size="md"
          type="button"
        >
          <FolderOpen
            aria-hidden="true"
            className="size-4"
            data-icon="inline-start"
          />
          打开本地项目
          <Kbd aria-hidden="true">
            {shortcutLabel(commandKeys.openProject[0], isMac).replace(
              '⌘+',
              '⌘',
            )}
          </Kbd>
        </Button>
      </div>
    </header>
  );
}
