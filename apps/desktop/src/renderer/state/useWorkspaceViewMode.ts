import { useCallback, useEffect, useEffectEvent, useState } from 'react';

export type WorkspaceSurface = 'canvas' | 'ledger';

export const useWorkspaceViewMode = (
  onGraphShortcut?: () => void,
  canEnterLedger?: () => boolean,
) => {
  const [surface, setCurrentSurface] = useState<WorkspaceSurface>('canvas');
  const setSurface = useCallback(
    (next: WorkspaceSurface) => {
      if (next === 'canvas' || canEnterLedger?.() !== false)
        setCurrentSurface(next);
    },
    [canEnterLedger],
  );

  const toggleLedger = useCallback(() => {
    setSurface(surface === 'ledger' ? 'canvas' : 'ledger');
  }, [surface, setSurface]);

  const returnToGraph = useCallback(() => setCurrentSurface('canvas'), []);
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
