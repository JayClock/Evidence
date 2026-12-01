import { useCallback, useEffect, useEffectEvent, useState } from 'react';

export type WorkspaceSurface = 'canvas' | 'ledger';

export const useWorkspaceViewMode = (onGraphShortcut?: () => void) => {
  const [surface, setSurface] = useState<WorkspaceSurface>('canvas');

  const toggleLedger = useCallback(() => {
    setSurface((current) => (current === 'ledger' ? 'canvas' : 'ledger'));
  }, []);

  const returnToGraph = useCallback(() => setSurface('canvas'), []);
  const returnToGraphFromShortcut = useEffectEvent(() => {
    returnToGraph();
    onGraphShortcut?.();
  });

  useEffect(() => {
    if (surface !== 'ledger') return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.defaultPrevented ||
        event.isComposing ||
        !event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.code !== 'Digit1' ||
        (target instanceof Element &&
          target.closest(
            'input, textarea, select, [contenteditable], dialog, [role="dialog"], [role="alertdialog"], [role="textbox"], [role="combobox"], [role="listbox"], [role="menu"]',
          ))
      )
        return;
      event.preventDefault();
      returnToGraphFromShortcut();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [surface]);

  return { surface, setSurface, toggleLedger, returnToGraph } as const;
};
