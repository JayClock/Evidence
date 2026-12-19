import { Command as CommandPrimitive } from 'cmdk';
import { Search } from 'lucide-react';
import { useRef, type ComponentProps } from 'react';

import { cn } from '../../utils';
import { KbdChord } from '../badge/Kbd';
import { Dialog, DialogContent, DialogTitle } from '../dialog/Dialog';

export { defaultFilter as commandFilter } from 'cmdk';

/**
 * Command-palette primitives around `cmdk`.
 *
 * `cmdk` owns filtering, roving focus and `aria-activedescendant`; this file
 * only decides that the palette is a dense list of one-line rows with a group
 * caption and a right-aligned chord, because that is the shape a modeller can
 * scan at 200 items without reading.
 */
export const Command = ({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive>) => (
  <CommandPrimitive
    data-slot="command"
    className={cn('flex h-full w-full flex-col overflow-hidden', className)}
    {...props}
  />
);

export interface CommandDialogProps
  extends Omit<ComponentProps<typeof CommandPrimitive>, 'label'> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Accessible name for the palette; also its only heading. */
  label: string;
  className?: string;
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  onCloseAutoFocus?: (event: Event, invoker: HTMLElement | null) => void;
}

/**
 * The palette as a modal.
 *
 * It is anchored near the top rather than centred: a list that grows downward
 * should grow into the empty half of the window, and a centred box would jump
 * every time the query narrowed.
 */
export const CommandDialog = ({
  open,
  onOpenChange,
  label,
  className,
  children,
  onEscapeKeyDown,
  onCloseAutoFocus,
  ...props
}: CommandDialogProps) => {
  const invoker = useRef<HTMLElement | null>(null);
  const dismissed = useRef(false);
  // A command may immediately open another surface. Release the modal on close.
  if (!open) return null;
  return (
    <Dialog
      open
      onOpenChange={(next) => {
        dismissed.current = !next;
        onOpenChange(next);
      }}
    >
      <DialogContent
        showClose={false}
        instant
        onEscapeKeyDown={onEscapeKeyDown}
        onOpenAutoFocus={() => {
          dismissed.current = false;
          const active = document.activeElement;
          invoker.current = active instanceof HTMLElement ? active : null;
        }}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event, invoker.current);
          if (event.defaultPrevented) return;
          if (dismissed.current && invoker.current?.isConnected) {
            event.preventDefault();
            invoker.current.focus({ preventScroll: true });
          }
        }}
        className={cn(
          'top-[15%] w-[calc(100%-2rem)] max-w-[500px] translate-y-0 overflow-hidden rounded-xl p-0',
          'border-border shadow-overlay',
          className,
        )}
      >
        <DialogTitle className="sr-only">{label}</DialogTitle>
        <Command label={label} className="max-h-[80dvh]" {...props}>
          {children}
        </Command>
      </DialogContent>
    </Dialog>
  );
};

export const CommandInput = ({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Input>) => (
  <div
    data-slot="command-input-wrapper"
    className="flex h-[42px] shrink-0 items-center gap-2 border-b border-border px-3.5"
  >
    <Search className="size-3.5 shrink-0 text-muted-foreground" />
    <CommandPrimitive.Input
      data-slot="command-input"
      className={cn(
        'h-full w-full bg-transparent text-[13px] text-foreground outline-none',
        'placeholder:text-muted-foreground disabled:opacity-50',
        className,
      )}
      {...props}
    />
  </div>
);

export const CommandList = ({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.List>) => (
  <CommandPrimitive.List
    data-slot="command-list"
    className={cn(
      'max-h-[380px] min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-2',
      className,
    )}
    {...props}
  />
);

export const CommandEmpty = ({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Empty>) => (
  <CommandPrimitive.Empty
    data-slot="command-empty"
    className={cn(
      'py-6 text-center text-[11px] text-muted-foreground',
      className,
    )}
    {...props}
  />
);

export const CommandGroup = ({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Group>) => (
  <CommandPrimitive.Group
    data-slot="command-group"
    className={cn(
      'overflow-hidden text-foreground',
      '[&_[cmdk-group-heading]]:px-1.5 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1',
      '[&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:uppercase',
      className,
    )}
    {...props}
  />
);

export const CommandItem = ({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Item>) => (
  <CommandPrimitive.Item
    data-slot="command-item"
    className={cn(
      'flex cursor-default items-center gap-2 rounded-md px-2.5 py-1.5 text-xs outline-none select-none',
      'data-[selected=true]:bg-accent data-[selected=true]:text-foreground',
      'data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-40',
      className,
    )}
    {...props}
  />
);

/** The chord printed at the right edge of a row. */
export const CommandShortcut = ({ chord }: { chord: string }) => (
  <KbdChord chord={chord} className="ml-auto shrink-0" />
);
