import { useHotkeys, type UseHotkeyDefinition } from '@tanstack/react-hotkeys';

type Chord = Extract<
  UseHotkeyDefinition['hotkey'],
  { key: unknown } | { code: unknown }
>;
export type CommandKey = Chord & { mod?: boolean };

export const commandKeys = {
  settings: [{ key: ',', mod: true }],
  palette: [{ key: 'K', mod: true }],
  glossary: [{ key: '1', mod: true }],
  delivery: [
    { key: 'E', mod: true },
    { code: 'KeyD', alt: true },
  ],
  canvasLens: [{ key: 'D', shift: true }],
  zoomFit: [{ code: 'Digit1', shift: true }],
  zoomSelection: [{ code: 'Digit2', shift: true }],
  zoomReset: [{ key: '0', mod: true }],
  zoomIn: [{ key: '=' }, { key: '+' }],
  zoomOut: [{ key: '-' }],
  sidebar: [
    { key: 'B', mod: true },
    { key: '3', mod: true },
  ],
  composer: [
    { key: 'L', mod: true },
    { key: '/' },
    { key: 'K', mod: true, shift: true },
  ],
  companion: [
    { key: 'I', mod: true },
    { key: '\\', mod: true },
  ],
  previousStep: [{ key: 'ArrowLeft' }],
  nextStep: [{ key: 'ArrowRight' }],
  back: [{ code: 'BracketLeft', alt: true }],
  forward: [{ code: 'BracketRight', alt: true }],
  dismiss: [{ key: 'Escape' }],
  runChainStep: [{ key: 'Enter', mod: true }],
  flush: [{ key: 'S', mod: true }],
  undo: [{ key: 'Z', mod: true }],
  redo: [
    { key: 'Z', mod: true, shift: true },
    { key: 'Y', mod: true },
  ],
  rerun: [{ key: 'R', mod: true, shift: true }],
  openProject: [{ key: 'O', mod: true }],
  createProject: [{ key: 'N', mod: true }],
  focusRecent: [{ key: 'F', mod: true }],
  focusDashboardComposer: [{ key: 'I', mod: true }],
  recentPrevious: [{ key: 'ArrowUp' }],
  recentNext: [{ key: 'ArrowDown' }],
  recentOpen: [{ key: 'Enter' }],
} as const satisfies Record<string, readonly CommandKey[]>;

const displayKeys: Readonly<Record<string, string>> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  BracketLeft: '[',
  BracketRight: ']',
  Escape: 'Esc',
};

const keyName = ({ key, code }: CommandKey) =>
  key ?? code.replace(/^(Key|Digit)/, '');

export function shortcutLabel(key: CommandKey, isMac = true): string {
  const name = keyName(key);
  return [
    key.mod && (isMac ? '⌘' : 'Ctrl'),
    key.alt && 'Alt',
    key.shift && 'Shift',
    displayKeys[name] ?? name,
  ]
    .filter(Boolean)
    .join('+');
}

export function ariaShortcuts(keys: readonly CommandKey[]): string {
  return keys
    .flatMap((key) =>
      (key.mod ? ['Meta', 'Control'] : ['']).map((modifier) =>
        [modifier, key.alt && 'Alt', key.shift && 'Shift', keyName(key)]
          .filter(Boolean)
          .join('+'),
      ),
    )
    .join(' ');
}

export interface CommandHotkey {
  keys: readonly CommandKey[];
  run: (event: KeyboardEvent, key: CommandKey) => void;
  repeat?: boolean;
}

export const ignoredCommandKey = (event: KeyboardEvent): boolean =>
  event.defaultPrevented || event.isComposing || event.keyCode === 229;

export const commandEditor =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], .cm-editor';
export const commandLocalNavigation =
  '[role="tree"], [role="tablist"], [role="radiogroup"], [role="separator"], [role="slider"]';
export const commandLayer =
  'dialog[open], :is([role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]):not([data-state="closed"]):not([data-workbench-chain-debug]):not([hidden], [hidden] *)';

export function activeCommandLayer(
  target: Element | null,
): Element | undefined {
  const layers = document.querySelectorAll(commandLayer);
  const last = layers[layers.length - 1];
  const focused = target?.closest(commandLayer);
  // A portal menu or a newly opened dialog may already own the window before focus moves.
  return last?.matches('[role="menu"], [role="alertdialog"]') ||
    !focused ||
    (last && focused.contains(last))
    ? last
    : focused;
}

/** Register logical keys and physical codes on the same router. The consuming scope owns cancellation. */
export function useCommandHotkeys(
  bindings: readonly CommandHotkey[],
  target?: NonNullable<Parameters<typeof useHotkeys>[1]>['target'],
): void {
  useHotkeys(
    bindings.flatMap(({ keys, run, repeat }) =>
      keys.flatMap((key) => {
        const { mod, ...chord } = key;
        const hotkeys = mod
          ? [
              { ...chord, meta: true },
              { ...chord, ctrl: true },
            ]
          : [chord];
        return hotkeys.map((hotkey) => ({
          hotkey,
          callback: (event: KeyboardEvent) => {
            if (ignoredCommandKey(event) || (!repeat && event.repeat)) return;
            // Keep modifiers exact except for Shift used to type the canvas zoom key '+'.
            if (
              event.ctrlKey !== !!hotkey.ctrl ||
              event.metaKey !== !!hotkey.meta ||
              event.altKey !== !!hotkey.alt ||
              (event.shiftKey !== !!hotkey.shift && key.key !== '+')
            )
              return;
            // The library can fall back to a US physical position. Logical commands use the produced key.
            if (
              key.key !== undefined &&
              key.key.toLowerCase() !== event.key.toLowerCase()
            )
              return;
            run(event, key);
          },
        }));
      }),
    ),
    {
      target: target ?? (typeof window === 'undefined' ? undefined : window),
      ignoreInputs: false,
      preventDefault: false,
      stopPropagation: false,
    },
  );
}
