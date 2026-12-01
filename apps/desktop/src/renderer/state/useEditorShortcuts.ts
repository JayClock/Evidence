import { useEffect } from 'react';
import type { CanvasArchitectureOverlayMode } from '@evidence-poc/desktop-feature-canvas';

const ARCHITECTURE_SHORTCUTS: Partial<
  Record<string, CanvasArchitectureOverlayMode>
> = {
  Digit1: 'none',
  Digit2: 'elasticity',
  Digit3: 'evolution',
};

interface ShortcutHandlers {
  undo: () => void;
  redo: () => void;
  flush: () => void;
  /** Opens commands and business-object search (Mod+K). */
  openCommandPalette?: () => void;
  startStorming?: () => void;
  closeStorming?: () => void;
  closeInquiry?: () => void;
  /** Re-runs the AST gate and the sensors. */
  rerunSensors?: () => void;
  openDelivery?: () => void;
  clearSelection: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  /** Resets the canvas to 1:1 (Mod+0). */
  resetZoom?: () => void;
  /** Fits the model into the stage (Shift+1). */
  fitCanvas?: () => void;
  /** Frames the selected object (Shift+2). */
  zoomToSelection?: () => void;
  /** Exits story playback on Escape without clearing the selection. */
  clearFlow?: () => void;
  /** Collapses the inspector rail (Mod+I / Mod+\). */
  toggleRightRail?: () => void;
  /** Slides the problems panel in or out (Alt+X). */
  toggleProblems?: () => void;
  /** Switches the read-only architecture map layer (Alt+1/2/3). */
  setArchitectureOverlay?: (mode: CanvasArchitectureOverlayMode) => void;
  /**
   * Settles a pending agent patch.
   *
   * Escape and Mod+Enter belong to the review while one is open, because a
   * half-read patch is the most urgent thing on screen; the editor's own
   * Escape (clearing the selection) resumes once it is settled.
   */
  acceptPatch?: () => void;
  revertPatch?: () => void;
}

const isEditable = (target: EventTarget | null): boolean => {
  const element = target instanceof Element ? target : null;

  return (
    element?.closest(
      'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="listbox"], [role="menu"]',
    ) != null
  );
};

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
      const dialog =
        event.target instanceof Element
          ? event.target.closest(
              'dialog, [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]',
            )
          : null;
      if (
        mod &&
        !event.altKey &&
        key === 'k' &&
        (dialog === null ||
          (event.shiftKey && dialog.hasAttribute('data-evidence-inquiry')))
      ) {
        const action = event.shiftKey
          ? handlers.startStorming
          : handlers.openCommandPalette;
        if (action !== undefined) {
          event.preventDefault();
          if (!event.repeat) action();
          return;
        }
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
      if (event.altKey && !typing) {
        const mode = ARCHITECTURE_SHORTCUTS[event.code];
        if (
          !mod &&
          !event.shiftKey &&
          dialog === null &&
          mode &&
          handlers.setArchitectureOverlay
        ) {
          event.preventDefault();
          if (!event.repeat) handlers.setArchitectureOverlay(mode);
          return;
        }

        const altAction =
          event.code === 'KeyD'
            ? handlers.openDelivery
            : event.code === 'KeyX'
              ? handlers.toggleProblems
              : undefined;

        if (altAction !== undefined) {
          event.preventDefault();
          altAction();
          return;
        }
      }

      // Layout keys belong to the workspace, but a text field may want them for
      // its own formatting, so they only fire outside an input.
      if (mod && !typing) {
        // `Mod+\` is the chord the inspector's own fold prints.
        const toggle =
          key === 'i' || event.key === '\\'
            ? handlers.toggleRightRail
            : undefined;

        if (toggle !== undefined) {
          event.preventDefault();
          toggle();
          return;
        }
      }

      if (
        event.key === 'Escape' &&
        handlers.closeStorming !== undefined &&
        dialog === null
      ) {
        event.preventDefault();
        handlers.closeStorming();
        return;
      }

      if (event.key === 'Escape' && dialog === null && handlers.closeInquiry) {
        event.preventDefault();
        handlers.closeInquiry();
        return;
      }

      if (event.key === 'Escape' && dialog === null && handlers.revertPatch) {
        event.preventDefault();
        if (!event.repeat) handlers.revertPatch();
        return;
      }

      if (typing) {
        return;
      }

      if (
        event.key === 'Escape' &&
        dialog === null &&
        handlers.clearFlow !== undefined
      ) {
        event.preventDefault();
        handlers.clearFlow();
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

      if (event.key === 'Escape' && dialog === null) {
        handlers.clearSelection();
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

    // Editors and chat composers consume Enter before a bubbling window listener.
    const onReviewKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229 ||
        event.shiftKey ||
        event.altKey ||
        !(event.metaKey || event.ctrlKey)
      )
        return;
      const target = event.target instanceof Element ? event.target : null;
      const overlay = target?.closest(
        '[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]',
      );
      if (overlay && !overlay.hasAttribute('data-evidence-inquiry')) return;
      const action =
        event.key === 'Enter' && (!isEditable(target) || overlay)
          ? handlers.acceptPatch
          : event.key === 'Backspace' && !isEditable(target)
            ? handlers.revertPatch
            : undefined;
      if (!action) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) action();
    };
    window.addEventListener('keydown', onReviewKey, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onReviewKey, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [handlers]);
};
