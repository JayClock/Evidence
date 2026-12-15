import { useEffect } from 'react';
interface ShortcutHandlers {
  undo: () => void;
  redo: () => void;
  flush: () => void;
  /** Opens commands and business-object search (Mod+K). */
  openCommandPalette?: () => void;
  focusComposer?: () => void;
  closeCanvasAi?: () => void;
  /** Re-runs the AST gate and the sensors. */
  rerunSensors?: () => void;
  toggleDelivery?: () => void;
  clearSelection: () => void;
  focusCanvas?: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  /** Resets the canvas to 1:1 (Mod+0). */
  resetZoom?: () => void;
  /** Fits the model into the stage (Shift+1). */
  fitCanvas?: () => void;
  /** Frames the selected object (Shift+2). */
  zoomToSelection?: () => void;
  /** Backs out of flow inspection or playback on Escape. */
  escapeFlow?: () => void;
  /** Toggles the context panel (Mod+I / Mod+\). */
  toggleCompanionGraph?: () => void;
  /** Slides the problems panel in or out (Alt+X). */
  toggleProblems?: () => void;
  toggleCanvasLens?: () => void;
  toggleSidebar?: () => void;
  toggleLedger?: () => void;
  returnToGraph?: () => void;
}

const isEditable = (target: EventTarget | null): boolean => {
  const element = target instanceof Element ? target : null;

  return (
    element?.closest(
      'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="listbox"], [role="menu"]',
    ) != null
  );
};

const blockingSurface =
  'dialog, [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

/**
 * Window-level shortcuts. Text fields keep their own undo stack, so the editor
 * history only intercepts the keys when the user is not typing.
 */
export const useEditorShortcuts = (handlers: ShortcutHandlers): void => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // A surface that already consumed the key owns it: Escape in the ledger
      // studio closes the studio, and must not also clear the selection the
      // inspector behind it is showing.
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229
      ) {
        return;
      }

      const mod = event.metaKey || event.ctrlKey;
      const typing = isEditable(event.target);
      if (mod && event.key.toLowerCase() === 's') {
        event.preventDefault();
        handlers.flush();
        return;
      }

      const key = event.key.toLowerCase();
      const target = event.target instanceof Element ? event.target : null;
      const containingSurface = target?.closest(blockingSurface) ?? null;
      const inEngineeringDrawer =
        containingSurface?.matches('[data-workbench-chain-debug]') ?? false;
      const dialog = inEngineeringDrawer ? null : containingSurface;
      const inLedger = dialog?.matches('[data-workbench-ledger]') ?? false;
      const inDelivery = dialog?.matches('[data-workbench-delivery]') ?? false;
      if (
        !mod &&
        !event.altKey &&
        !event.shiftKey &&
        !typing &&
        dialog === null &&
        key === '/' &&
        handlers.focusComposer
      ) {
        event.preventDefault();
        if (!event.repeat) handlers.focusComposer();
        return;
      }
      if (
        mod &&
        !event.altKey &&
        !event.shiftKey &&
        key === 'l' &&
        (!dialog || inLedger || inDelivery) &&
        handlers.focusComposer
      ) {
        event.preventDefault();
        if (!event.repeat) handlers.focusComposer();
        return;
      }
      if (
        mod &&
        !event.altKey &&
        !event.shiftKey &&
        key === 'e' &&
        (!dialog || inDelivery) &&
        handlers.toggleDelivery
      ) {
        event.preventDefault();
        if (!event.repeat) handlers.toggleDelivery();
        return;
      }
      if (
        mod &&
        !event.altKey &&
        key === 'k' &&
        (!dialog || inLedger || (inDelivery && event.shiftKey))
      ) {
        const action = event.shiftKey
          ? handlers.focusComposer
          : handlers.openCommandPalette;
        if (action !== undefined) {
          event.preventDefault();
          if (!event.repeat) action();
          return;
        }
      }

      if (
        key === 'd' &&
        event.shiftKey &&
        !mod &&
        !event.altKey &&
        !typing &&
        !dialog &&
        handlers.toggleCanvasLens &&
        !(
          event.target instanceof Element &&
          event.target.closest('.cm-editor, [contenteditable]')
        )
      ) {
        if (event.repeat) return;
        event.preventDefault();
        handlers.toggleCanvasLens();
        return;
      }

      if (mod && event.shiftKey) {
        const shifted = event.key.toLowerCase();
        const shiftedAction =
          shifted === 'r' ? handlers.rerunSensors : undefined;

        if (shiftedAction !== undefined) {
          event.preventDefault();
          shiftedAction();
          return;
        }
      }

      // Alt chords stay off a text field: a modeler typing a CEL expression
      // wants the character, not the panel behind it.
      if (
        event.altKey &&
        !mod &&
        !event.shiftKey &&
        !typing &&
        (!dialog || (inLedger && event.code === 'Digit1'))
      ) {
        const altAction =
          event.code === 'KeyD'
            ? handlers.toggleDelivery
            : event.code === 'KeyX'
              ? handlers.toggleProblems
              : event.code === 'Digit1'
                ? handlers.returnToGraph
                : undefined;

        if (altAction !== undefined) {
          event.preventDefault();
          if (!event.repeat) altAction();
          return;
        }
      }

      // Layout keys belong to the workspace, but a text field may want them for
      // its own formatting, so they only fire outside an input.
      if (
        mod &&
        !event.shiftKey &&
        !event.altKey &&
        !typing &&
        (!dialog || (inLedger && key === '1'))
      ) {
        const action =
          key === '1'
            ? handlers.toggleLedger
            : key === '2'
              ? handlers.toggleProblems
              : key === 'b' || key === '3'
                ? handlers.toggleSidebar
                : undefined;
        if (action) {
          event.preventDefault();
          if (!event.repeat) action();
          return;
        }
      }

      if (mod && !typing && !dialog) {
        // `Mod+\` is the chord the inspector's own fold prints.
        const toggle =
          key === 'i' || event.key === '\\'
            ? handlers.toggleCompanionGraph
            : undefined;

        if (toggle !== undefined) {
          event.preventDefault();
          toggle();
          return;
        }
      }

      if (event.key === 'Escape' && dialog === null && !inEngineeringDrawer) {
        if (event.repeat) return;
        if (handlers.closeCanvasAi) {
          event.preventDefault();
          handlers.closeCanvasAi();
          return;
        }
        const composer = target?.closest('[data-canvas-composer]');
        if (typing && !composer) return;
        event.preventDefault();
        if (handlers.escapeFlow) handlers.escapeFlow();
        else {
          if (composer) handlers.focusCanvas?.();
          handlers.clearSelection();
        }
        return;
      }

      if (typing) {
        return;
      }

      if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault();

        if (event.shiftKey) {
          handlers.redo();
        } else {
          handlers.undo();
        }
        return;
      }

      if (mod && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        handlers.redo();
        return;
      }

      // The HUD advertises these two, so the keys have to exist: Mod+0 is the
      // 100% button and Shift+1 is the fit button.
      if (mod && event.key === '0' && handlers.resetZoom !== undefined) {
        event.preventDefault();
        handlers.resetZoom();
        return;
      }

      if (event.shiftKey && event.code === 'Digit1' && handlers.fitCanvas) {
        event.preventDefault();
        handlers.fitCanvas();
        return;
      }

      if (
        event.shiftKey &&
        event.code === 'Digit2' &&
        handlers.zoomToSelection
      ) {
        event.preventDefault();
        handlers.zoomToSelection();
        return;
      }

      if (event.key === '+' || event.key === '=') {
        handlers.zoomIn();
        return;
      }

      if (event.key === '-') {
        handlers.zoomOut();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [handlers]);
};
