import { useEffect, useMemo, useState } from 'react';

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@evidence/desktop-ui-kit';

import {
  FREQUENT_COMMAND_IDS,
  groupCommands,
  type CommandItem as Command,
} from '../../state/commandRegistry';

/** One business object the palette may jump to. */
export interface CommandTarget {
  /** Node id the canvas, ledger and inspector all select by. */
  id: string;
  label: string;
  /** Category printed after the object name. */
  category: string;
  /** Enclosing contexts, root first; shown as the row's trail. */
  path?: readonly string[];
}

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  commands: readonly Command[];
  targets: readonly CommandTarget[];
  onFocusTarget: (nodeId: string) => void;
}

/**
 * The keyboard entry point to everything the editor can do.
 *
 * Two kinds of row share one list because they answer the same question — "where
 * do I want to be?" — with the same three keys. Typing narrows both, `↑↓` moves,
 * `Enter` commits. Commands come first so an empty query is a menu of actions
 * rather than a wall of entity names; objects appear once the query has
 * something to match against.
 */
export const CommandPalette = ({
  open,
  onOpenChange,
  commands,
  targets,
  onFocusTarget,
}: CommandPaletteProps) => {
  const [query, setQuery] = useState('');
  const searching = query.trim() !== '';
  const { frequent, buckets } = useMemo(() => {
    if (searching) return { frequent: [], buckets: groupCommands(commands) };
    const byId = new Map(commands.map((command) => [command.id, command]));
    const frequent = FREQUENT_COMMAND_IDS.flatMap((id) => {
      const command = byId.get(id);
      return command ? [command] : [];
    });
    const pinned = new Set(frequent.map(({ id }) => id));
    return {
      frequent,
      buckets: groupCommands(commands.filter(({ id }) => !pinned.has(id))),
    };
  }, [commands, searching]);

  // A dismissed palette must reopen as a menu, not as the previous query.
  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const run = (command: Command) => {
    if (command.disabled === true) return;
    // Close first: an export opens a native save dialog, and a modal that keeps
    // the focus trap while the OS takes over cannot be escaped afterwards.
    onOpenChange(false);
    void command.perform();
  };

  const renderCommand = (command: Command) => {
    const Icon = command.icon;
    return (
      <CommandItem
        key={command.id}
        value={command.id}
        keywords={[
          command.title,
          command.subtitle ?? '',
          ...(command.keywords ?? []),
        ]}
        disabled={command.disabled}
        onSelect={() => run(command)}
      >
        {Icon === undefined ? null : (
          <Icon
            aria-hidden="true"
            className="size-3.5 shrink-0 text-muted-foreground"
          />
        )}
        <span className="shrink-0">{command.title}</span>
        {command.subtitle === undefined ? null : (
          <span className="truncate text-[10px] text-muted-foreground">
            {command.subtitle}
          </span>
        )}
        {command.shortcut === undefined ? null : (
          <CommandShortcut chord={command.shortcut} />
        )}
      </CommandItem>
    );
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      label="快速命令"
      shouldFilter
    >
      <CommandInput
        aria-label="搜索命令或业务对象"
        placeholder="输入命令，或搜索业务对象…"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList aria-label="命令与业务对象">
        <CommandEmpty>没有匹配的命令或业务对象</CommandEmpty>

        {searching && targets.length > 0 ? (
          <CommandGroup heading="业务对象">
            {targets.map((target) => (
              <CommandItem
                key={target.id}
                value={`entity:${target.id}`}
                keywords={[
                  target.label,
                  target.category,
                  ...(target.path ?? []),
                ]}
                onSelect={() => {
                  onOpenChange(false);
                  onFocusTarget(target.id);
                }}
              >
                <span className="truncate">{target.label}</span>
                <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                  {target.path === undefined || target.path.length === 0
                    ? target.category
                    : `${target.path.join(' / ')} · ${target.category}`}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}

        {frequent.length > 0 && (
          <CommandGroup heading="常用">
            {frequent.map(renderCommand)}
          </CommandGroup>
        )}
        {buckets.map(({ group, items }) => (
          <CommandGroup key={group.id} heading={group.label}>
            {items.map(renderCommand)}
          </CommandGroup>
        ))}
      </CommandList>

      <footer
        data-slot="command-footer"
        className="flex h-7 shrink-0 items-center gap-3 border-t border-border px-3 text-[10px] text-muted-foreground"
      >
        <span>↑↓ 选择</span>
        <span>↵ 执行</span>
        <span>Esc 关闭</span>
      </footer>
    </CommandDialog>
  );
};
