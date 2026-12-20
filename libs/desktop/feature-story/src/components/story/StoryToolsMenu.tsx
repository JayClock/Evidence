import { useId, useRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ListFilter } from 'lucide-react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@evidence/desktop-ui-kit';

export interface StoryToolAction {
  label: string;
  icon: LucideIcon;
  unavailable?: string;
  run: () => void;
}

export function StoryToolsMenu({
  flowTitle,
  stepLabel,
  evidence,
  actions,
  open,
  disabled,
  onOpenChange,
  restoreFocus,
}: {
  flowTitle: string;
  stepLabel?: string;
  evidence?: string;
  actions: readonly StoryToolAction[];
  open: boolean;
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
  restoreFocus: () => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const next = useRef<(() => void) | null>(null);
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          ref={trigger}
          size="xs"
          variant="ghost"
          disabled={disabled}
          data-story-tools=""
        >
          <ListFilter aria-hidden="true" data-icon="inline-start" />
          故事工具
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="max-h-(--radix-dropdown-menu-content-available-height) w-64 max-w-(--radix-dropdown-menu-content-available-width) overflow-y-auto"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (
            trigger.current?.isConnected &&
            !trigger.current.disabled &&
            !trigger.current.closest('[hidden], [inert]')
          )
            trigger.current.focus({ preventScroll: true });
          else if (document.activeElement === document.body) restoreFocus();
          const action = next.current;
          next.current = null;
          action?.();
        }}
      >
        <DropdownMenuLabel className="whitespace-normal wrap-anywhere">
          <span className="block text-foreground">{flowTitle}</span>
          <span>
            {stepLabel ?? '流程概览'}
            {evidence && ` · 《${evidence}》`}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {actions.map(({ icon: Icon, label, unavailable, run }, index) => (
            <DropdownMenuItem
              key={label}
              textValue={label}
              aria-labelledby={`${id}-tool-${index}`}
              aria-describedby={
                unavailable ? `${id}-reason-${index}` : undefined
              }
              aria-disabled={!!unavailable}
              className="items-start whitespace-normal"
              onSelect={(event) => {
                if (unavailable) event.preventDefault();
                else next.current = run;
              }}
            >
              <Icon aria-hidden="true" />
              <span>
                <span id={`${id}-tool-${index}`} className="block">
                  {label}
                </span>
                {unavailable && (
                  <span
                    id={`${id}-reason-${index}`}
                    className="block text-xs text-muted-foreground"
                  >
                    {unavailable}
                  </span>
                )}
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
