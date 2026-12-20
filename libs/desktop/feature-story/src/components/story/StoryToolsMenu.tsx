import { Fragment, useId, useLayoutEffect, useRef } from 'react';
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
  KbdChord,
} from '@evidence/desktop-ui-kit';

export interface StoryToolAction {
  id: string;
  label: string;
  icon: LucideIcon;
  hint?: string;
  shortcut?: string;
  unavailable?: string;
  run: () => void;
}

export interface StoryToolGroup {
  id: string;
  label: string;
  actions: readonly StoryToolAction[];
}

export function StoryToolsMenu({
  flowTitle,
  compact,
  stepLabel,
  evidence,
  groups,
  ownerKey,
  open,
  disabled,
  onOpenChange,
  restoreFocus,
}: {
  flowTitle: string;
  compact?: boolean;
  stepLabel?: string;
  evidence?: string;
  groups: readonly StoryToolGroup[];
  ownerKey?: string;
  open: boolean;
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
  restoreFocus: () => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const selected = useRef<{ groupId: string; id: string; ownerKey?: string }>(
    undefined,
  );
  const latest = useRef({ groups, ownerKey, disabled, restoreFocus });
  useLayoutEffect(() => {
    latest.current = { groups, ownerKey, disabled, restoreFocus };
  }, [groups, ownerKey, disabled, restoreFocus]);
  useLayoutEffect(
    () => () => {
      selected.current = undefined;
    },
    [],
  );
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          ref={trigger}
          size="xs"
          variant="ghost"
          disabled={disabled}
          aria-label={compact ? flowTitle + ' · 故事工具' : undefined}
          data-story-tools=""
        >
          <ListFilter aria-hidden="true" data-icon="inline-start" />
          {!compact && '故事工具'}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={4}
        collisionPadding={8}
        className="max-h-(--radix-dropdown-menu-content-available-height) w-[312px] max-w-[min(calc(100dvw-16px),var(--radix-dropdown-menu-content-available-width))] overscroll-contain rounded-[10px]"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (
            trigger.current?.isConnected &&
            !trigger.current.disabled &&
            !trigger.current.closest('[hidden], [inert]')
          )
            trigger.current.focus({ preventScroll: true });
          else if (document.activeElement === document.body)
            latest.current.restoreFocus();
          const choice = selected.current;
          selected.current = undefined;
          const current = latest.current;
          if (
            !choice ||
            choice.ownerKey !== current.ownerKey ||
            current.disabled
          )
            return;
          const action = current.groups
            .find(({ id }) => id === choice.groupId)
            ?.actions.find(({ id }) => id === choice.id);
          if (action && !action.unavailable) action.run();
        }}
      >
        <DropdownMenuLabel className="flex min-w-0 gap-1 overflow-hidden whitespace-nowrap py-2 text-xs font-normal [&>span]:shrink-0">
          <span className="block text-foreground">{flowTitle}</span>
          <span>
            {stepLabel ?? '流程概览'}
            {evidence && ` · 《${evidence}》`}
          </span>
        </DropdownMenuLabel>
        {groups.map((group) => (
          <Fragment key={group.id}>
            <DropdownMenuSeparator />
            <DropdownMenuGroup aria-label={group.label}>
              {group.actions.map(
                ({
                  id: actionId,
                  icon: Icon,
                  label,
                  hint,
                  shortcut,
                  unavailable,
                }) => {
                  const item = `${id}-${group.id}-${actionId}`;
                  const description = [
                    hint && `${item}-hint`,
                    unavailable && `${item}-reason`,
                    shortcut && `${item}-shortcut`,
                  ]
                    .filter(Boolean)
                    .join(' ');
                  return (
                    <DropdownMenuItem
                      key={actionId}
                      textValue={label}
                      aria-labelledby={`${item}-label`}
                      aria-describedby={description || undefined}
                      aria-disabled={!!unavailable}
                      className="min-h-[34px] items-center gap-2 whitespace-nowrap px-2 text-[13px]"
                      onSelect={(event) => {
                        if (unavailable) event.preventDefault();
                        else
                          selected.current = {
                            groupId: group.id,
                            id: actionId,
                            ownerKey,
                          };
                      }}
                    >
                      <Icon
                        aria-hidden="true"
                        className="size-3.5 text-muted-foreground"
                      />
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        <span
                          id={`${item}-label`}
                          className="min-w-0 flex-1 truncate"
                        >
                          {label}
                        </span>
                        {hint && (
                          <span
                            id={`${item}-hint`}
                            className="max-w-[45%] truncate text-xs text-muted-foreground"
                          >
                            {hint}
                          </span>
                        )}
                        {unavailable && (
                          <span
                            id={`${item}-reason`}
                            className="max-w-[58%] text-right text-xs whitespace-normal text-warning"
                          >
                            {unavailable}
                          </span>
                        )}
                      </span>
                      {shortcut && (
                        <span id={`${item}-shortcut`}>
                          <KbdChord chord={shortcut} />
                        </span>
                      )}
                    </DropdownMenuItem>
                  );
                },
              )}
            </DropdownMenuGroup>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
