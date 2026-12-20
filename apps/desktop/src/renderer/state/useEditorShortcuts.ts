import { useEffect, useEffectEvent } from 'react';

interface ShortcutHandlers {
  undo?: () => void;
  redo?: () => void;
  flush?: () => void;
  openCommandPalette?: () => void;
  openSettings?: () => void;
  handoffModal?: (action: () => void) => void;
  focusComposer?: () => void;
  closeCanvasAi?: () => void;
  closeTemporaryPane?: () => void;
  rerunSensors?: () => void;
  toggleDelivery?: () => void;
  clearSelection: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom?: () => void;
  fitCanvas?: () => void;
  zoomToSelection?: () => void;
  escapeFlow?: () => void;
  previousStep?: () => void;
  nextStep?: () => void;
  back?: () => void;
  forward?: () => void;
  toggleCompanionGraph?: () => void;
  toggleCanvasLens?: () => void;
  toggleSidebar?: () => void;
  toggleGlossary?: () => void;
}

const editor =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], .cm-editor';
const localNavigation =
  '[role="tree"], [role="tablist"], [role="radiogroup"], [role="separator"], [role="slider"]';
const readingControl = `${localNavigation}, button, a, [role="button"]:not([data-story-step-toggle])`;
const activeLayer =
  'dialog[open], :is([role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]):not([data-state="closed"]):not([data-workbench-chain-debug])';

export const useEditorShortcuts = (handlers: ShortcutHandlers): void => {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.keyCode === 229 ||
      event.repeat
    )
      return;

    const target = event.target instanceof Element ? event.target : null;
    const typing = !!target?.closest(editor);
    const mod = event.metaKey || event.ctrlKey;
    const key = event.key.toLowerCase();
    const layer =
      target?.closest(activeLayer) ?? document.querySelector(activeLayer);
    const run = (action?: () => void) => {
      if (!action) return;
      event.preventDefault();
      action();
    };

    if (layer) {
      // A modal owns the keyboard, including when focus is moving into it.
      const inGlossary = layer.matches('[data-workbench-glossary]');
      const inDelivery = layer.matches('[data-workbench-delivery]');
      if (mod && !event.altKey && (inGlossary || inDelivery)) {
        const successor =
          (key === 'l' && !event.shiftKey) || (key === 'k' && event.shiftKey)
            ? handlers.focusComposer
            : key === 'k' && inGlossary
              ? handlers.openCommandPalette
              : undefined;
        if (successor && handlers.handoffModal)
          return run(() => handlers.handoffModal?.(successor));
      }
      if (mod && !event.altKey && !event.shiftKey) {
        if (key === '1' && inGlossary) run(handlers.toggleGlossary);
        if (key === 'e' && inDelivery) run(handlers.toggleDelivery);
      }
      return;
    }

    const inDrawer = !!target?.closest('[data-workbench-chain-debug]');
    if (key === 'escape' && !mod && !event.altKey && !event.shiftKey) {
      if (inDrawer) return;
      if (
        typing &&
        !target?.closest('[data-canvas-composer]') &&
        !(
          handlers.closeTemporaryPane &&
          target instanceof HTMLInputElement &&
          target.hasAttribute('data-workbench-flow-search') &&
          !target.value
        )
      )
        return;
      return run(
        handlers.closeTemporaryPane ??
          handlers.closeCanvasAi ??
          handlers.escapeFlow ??
          handlers.clearSelection,
      );
    }

    const inCanvas = !!target?.closest('[data-region="canvas-stage"]');
    const inStory =
      !!target?.closest('[data-workbench-story-reading]') &&
      (!target.closest(readingControl) ||
        !!target.closest('[data-story-step-toggle]'));

    if (mod && !event.altKey) {
      if (event.shiftKey) {
        if (key === 'k') return run(handlers.focusComposer);
        if (key === 'r') return run(handlers.rerunSensors);
        if (key === 'z' && !typing) return run(handlers.redo);
        return;
      }
      switch (key) {
        case 's':
          return run(handlers.flush);
        case 'k':
          return run(handlers.openCommandPalette);
        case 'l':
          return run(handlers.focusComposer);
        case ',':
          return run(handlers.openSettings);
        case 'e':
          return run(handlers.toggleDelivery);
      }
      if (typing) return;
      switch (key) {
        case 'z':
          return run(handlers.undo);
        case 'y':
          return run(handlers.redo);
        case '1':
          return run(handlers.toggleGlossary);
        case 'b':
        case '3':
          return run(handlers.toggleSidebar);
        case 'i':
        case '\\':
          return run(handlers.toggleCompanionGraph);
        case '0':
          if (inCanvas) run(handlers.resetZoom);
          return;
      }
      return;
    }

    if (mod || typing) return;
    if (
      key === '/' &&
      !event.altKey &&
      !event.shiftKey &&
      !target?.closest(localNavigation)
    )
      return run(handlers.focusComposer);
    if (inDrawer) return;
    if (event.altKey) {
      if (event.shiftKey) return;
      if (event.code === 'KeyD') return run(handlers.toggleDelivery);
      if (inStory || inCanvas) {
        if (event.code === 'BracketLeft') return run(handlers.back);
        if (event.code === 'BracketRight') return run(handlers.forward);
      }
      return;
    }

    if (event.shiftKey) {
      if (key === 'd') return run(handlers.toggleCanvasLens);
      if (inCanvas && !target?.closest(localNavigation)) {
        if (event.code === 'Digit1') return run(handlers.fitCanvas);
        if (event.code === 'Digit2') return run(handlers.zoomToSelection);
        if (key === '+') return run(handlers.zoomIn);
      }
      return;
    }

    if (inStory) {
      if (key === 'arrowleft') return run(handlers.previousStep);
      if (key === 'arrowright') return run(handlers.nextStep);
    }
    if (inCanvas && !target?.closest(localNavigation)) {
      if (key === '=' || key === '+') return run(handlers.zoomIn);
      if (key === '-') return run(handlers.zoomOut);
    }
  });

  useEffect(() => {
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
};
