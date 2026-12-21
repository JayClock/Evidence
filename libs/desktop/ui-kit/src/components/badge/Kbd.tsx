import type { ComponentProps } from 'react';

import { cn } from '../../utils';

/**
 * A key cap.
 *
 * Shortcuts are printed on the control that owns them rather than hidden in a
 * help screen, so this is the one place that decides what `⌘K` looks like. It
 * splits `Mod+Shift+K` into separate caps so each modifier reads as a key.
 */
export const Kbd = ({
  className,
  children,
  ...props
}: ComponentProps<'kbd'>) => (
  <kbd
    data-slot="kbd"
    className={cn(
      'inline-flex h-[18px] min-w-[18px] items-center justify-center rounded border border-border',
      'bg-muted px-1 font-sans text-[10px] leading-none font-medium text-muted-foreground',
      className,
    )}
    {...props}
  >
    {children}
  </kbd>
);

const pcKeyLabels: Record<string, string> = {
  '⌘': 'Ctrl',
  '⌥': 'Alt',
  '⇧': 'Shift',
  '⌫': 'Backspace',
  '↵': 'Enter',
};

/** Prints each shortcut using the keyboard labels for the current desktop. */
export const KbdChord = ({
  chord,
  className,
}: {
  chord: string;
  className?: string;
}) => {
  const isMac = /Macintosh/i.test(globalThis.navigator?.userAgent ?? '');
  return (
    <span
      data-slot="kbd-chord"
      className={cn('flex items-center gap-0.5', className)}
    >
      {(chord === '+' ? [chord] : chord.split('+')).map((key) => (
        <Kbd key={key}>{isMac ? key : (pcKeyLabels[key] ?? key)}</Kbd>
      ))}
    </span>
  );
};
