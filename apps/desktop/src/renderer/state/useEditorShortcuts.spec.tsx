import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useEditorShortcuts } from './useEditorShortcuts';

const setup = (
  overrides: Partial<Parameters<typeof useEditorShortcuts>[0]> = {},
) => {
  const handlers = {
    undo: vi.fn(),
    redo: vi.fn(),
    flush: vi.fn(),
    openCommandPalette: vi.fn(),
    focusComposer: vi.fn(),
    clearSelection: vi.fn(),
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
    resetZoom: vi.fn(),
    fitCanvas: vi.fn(),
    toggleCompanionGraph: vi.fn(),
    ...overrides,
  };

  renderHook(() => useEditorShortcuts(handlers));

  return handlers;
};

describe('useEditorShortcuts', () => {
  it('leaves a key to the surface that already consumed it', () => {
    const handlers = setup();
    const escape = new KeyboardEvent('keydown', {
      key: 'Escape',
      cancelable: true,
    });

    escape.preventDefault();
    window.dispatchEvent(escape);

    expect(handlers.clearSelection).not.toHaveBeenCalled();
  });

  it('clears the selection on an unconsumed Escape', () => {
    const handlers = setup();

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(handlers.clearSelection).toHaveBeenCalled();
  });

  it('collapses the dock before clearing the selection', () => {
    const closeCanvasAi = vi.fn();
    const handlers = setup({ closeCanvasAi });
    render(<button type="button">历史焦点</button>);

    fireEvent.keyDown(screen.getByRole('button'), { key: 'Escape' });
    fireEvent.keyDown(window, { key: 'Escape', repeat: true });

    expect(closeCanvasAi).toHaveBeenCalledOnce();
    expect(handlers.clearSelection).not.toHaveBeenCalled();
  });

  it('keeps undo out of text fields', () => {
    const handlers = setup();
    const input = document.createElement('input');

    document.body.append(input);
    fireEvent.keyDown(input, { key: 'z', metaKey: true });

    expect(handlers.undo).not.toHaveBeenCalled();
    input.remove();
  });

  it('maps companion graph chords and leaves the retired diagnostics chord unhandled', () => {
    const handlers = setup();

    fireEvent.keyDown(window, { key: 'i', metaKey: true });
    fireEvent.keyDown(window, { key: '\\', metaKey: true });
    expect(fireEvent.keyDown(window, { code: 'KeyX', altKey: true })).toBe(
      true,
    );
    expect(handlers.toggleCompanionGraph).toHaveBeenCalledTimes(2);
  });

  it.each([{ metaKey: true }, { ctrlKey: true }])(
    'toggles the glossary globally and respects text editing and composition (%j)',
    (modifier) => {
      const toggleGlossary = vi.fn();
      setup({ toggleGlossary });
      render(<input aria-label="业务名称" />);
      const chord = { key: '1', ...modifier };

      expect(fireEvent.keyDown(screen.getByRole('textbox'), chord)).toBe(true);
      for (const ignored of [
        { isComposing: true },
        { keyCode: 229 },
        { repeat: true },
        { shiftKey: true },
        { altKey: true },
      ]) {
        expect(fireEvent.keyDown(window, { ...chord, ...ignored })).toBe(true);
      }
      expect(toggleGlossary).not.toHaveBeenCalled();
      expect(fireEvent.keyDown(window, chord)).toBe(false);
      expect(toggleGlossary).toHaveBeenCalledOnce();
    },
  );

  it('lets the glossary close from search or hand off to commands, and yields to a child menu', () => {
    const toggleGlossary = vi.fn();
    const handoffModal = vi.fn((action: () => void) => action());
    const handlers = setup({ toggleGlossary, handoffModal });
    render(
      <div role="dialog" data-workbench-glossary="" data-state="open">
        <input aria-label="搜索词典" />
        <div role="menu" aria-label="词典操作" />
      </div>,
    );
    const search = screen.getByRole('textbox');
    const menu = screen.getByRole('menu');
    const chord = { key: '1', ctrlKey: true };

    expect(fireEvent.keyDown(menu, chord)).toBe(true);
    expect(fireEvent.keyDown(search, { ...chord, isComposing: true })).toBe(
      true,
    );
    expect(toggleGlossary).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(search, chord)).toBe(false);
    expect(toggleGlossary).toHaveBeenCalledOnce();
    fireEvent.keyDown(search, { key: 'k', ctrlKey: true });
    expect(handoffModal).toHaveBeenCalledExactlyOnceWith(
      handlers.openCommandPalette,
    );
    expect(handlers.openCommandPalette).toHaveBeenCalledOnce();
  });

  it('opens the engineering canvas once on Shift+D', () => {
    const toggleCanvasLens = vi.fn();
    setup({ toggleCanvasLens });
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    expect(toggleCanvasLens).toHaveBeenCalledOnce();
  });

  it('leaves layer chords alone in editors, dialogs and IME composition', () => {
    const toggleCanvasLens = vi.fn();
    setup({ toggleCanvasLens });
    render(
      <>
        <input aria-label="业务名称" />
        <div contentEditable="plaintext-only" data-testid="plaintext" />
        <dialog open>
          <button type="button">弹窗按钮</button>
        </dialog>
      </>,
    );
    const event = { key: 'D', shiftKey: true };
    for (const target of [
      screen.getByRole('textbox'),
      screen.getByTestId('plaintext'),
      screen.getByRole('button', { name: '弹窗按钮' }),
    ])
      expect(fireEvent.keyDown(target, event)).toBe(true);
    fireEvent.keyDown(window, { ...event, isComposing: true });
    fireEvent.keyDown(window, { ...event, ctrlKey: true });
    fireEvent.keyDown(window, { ...event, repeat: true });
    expect(toggleCanvasLens).not.toHaveBeenCalled();
  });

  it('binds the two chords the floating island prints', () => {
    const handlers = setup();

    render(<div data-region="canvas-stage" data-testid="canvas" />);
    const canvas = screen.getByTestId('canvas');
    fireEvent.keyDown(canvas, { key: '0', metaKey: true });
    fireEvent.keyDown(canvas, { code: 'Digit1', shiftKey: true });

    expect(handlers.resetZoom).toHaveBeenCalledTimes(1);
    expect(handlers.fitCanvas).toHaveBeenCalledTimes(1);
  });

  it('uses Mod+K for commands and Mod+Shift+K for the composer', () => {
    const handlers = setup();

    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(handlers.openCommandPalette).toHaveBeenCalledOnce();
    expect(handlers.focusComposer).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'K', ctrlKey: true, shiftKey: true });

    expect(handlers.focusComposer).toHaveBeenCalledOnce();
    expect(handlers.openCommandPalette).toHaveBeenCalledOnce();
  });

  it('focuses the canvas composer with / and leaves slash to text editors', () => {
    const focusComposer = vi.fn();
    setup({ focusComposer });
    render(<input aria-label="名称" />);
    fireEvent.keyDown(screen.getByRole('textbox'), { key: '/' });
    fireEvent.keyDown(window, { key: '/', isComposing: true });
    expect(focusComposer).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: '/' });
    expect(focusComposer).toHaveBeenCalledOnce();
  });

  it('exposes the gate and navigation chords the palette prints', () => {
    const handlers = setup({
      rerunSensors: vi.fn(),
      toggleDelivery: vi.fn(),
    });

    fireEvent.keyDown(window, { key: 'R', metaKey: true, shiftKey: true });
    fireEvent.keyDown(window, { code: 'KeyD', altKey: true });

    expect(handlers.rerunSensors).toHaveBeenCalledTimes(1);
    expect(handlers.toggleDelivery).toHaveBeenCalledTimes(1);
    // Mod+Shift+Z must stay redo, not become another shifted action.
    fireEvent.keyDown(window, { key: 'Z', metaKey: true, shiftKey: true });
    expect(handlers.redo).toHaveBeenCalledTimes(1);
  });

  it('delegates Escape to the active flow', () => {
    const handlers = setup({ escapeFlow: vi.fn(), clearSelection: vi.fn() });

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(handlers.escapeFlow).toHaveBeenCalledTimes(1);
    expect(handlers.clearSelection).not.toHaveBeenCalled();
  });

  it('frames the selection with Shift+2', () => {
    const handlers = setup({ zoomToSelection: vi.fn() });

    render(<div data-region="canvas-stage" data-testid="canvas" />);
    fireEvent.keyDown(window, { code: 'Digit2', shiftKey: true });
    fireEvent.keyDown(screen.getByTestId('canvas'), {
      code: 'Digit2',
      shiftKey: true,
    });

    expect(handlers.zoomToSelection).toHaveBeenCalledTimes(1);
  });

  it('steps once inside story reading and leaves arrows to local controls', () => {
    const nextStep = vi.fn();
    setup({ nextStep });
    render(
      <>
        <div data-workbench-story-reading="" data-testid="reading">
          <div role="tablist">
            <button type="button" role="tab">
              请求
            </button>
          </div>
          <input aria-label="备注" />
        </div>
        <div role="tree" aria-label="流程树" />
        <div role="separator" aria-label="分隔条" />
      </>,
    );
    for (const target of [
      window,
      screen.getByRole('tab'),
      screen.getByRole('textbox'),
      screen.getByRole('tree'),
      screen.getByRole('separator'),
    ]) {
      expect(fireEvent.keyDown(target, { key: 'ArrowRight' })).toBe(true);
    }
    const reading = screen.getByTestId('reading');
    fireEvent.keyDown(reading, { key: 'ArrowRight', repeat: true });
    fireEvent.keyDown(reading, { key: 'ArrowRight', isComposing: true });
    fireEvent.keyDown(reading, { key: 'ArrowRight' });
    expect(nextStep).toHaveBeenCalledOnce();
  });

  it('gives modal layers exclusive shortcuts even if the event targets the window', () => {
    const handlers = setup({
      rerunSensors: vi.fn(),
      toggleDelivery: vi.fn(),
      toggleGlossary: vi.fn(),
    });
    render(<div role="dialog" data-state="open" data-workbench-delivery="" />);
    expect(fireEvent.keyDown(window, { key: '1', metaKey: true })).toBe(true);
    expect(handlers.toggleGlossary).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 's', metaKey: true });
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    fireEvent.keyDown(window, { key: 'R', ctrlKey: true, shiftKey: true });
    fireEvent.keyDown(window, { key: 'e', ctrlKey: true, repeat: true });
    fireEvent.keyDown(window, { key: 'e', ctrlKey: true });
    expect(handlers.flush).not.toHaveBeenCalled();
    expect(handlers.openCommandPalette).not.toHaveBeenCalled();
    expect(handlers.rerunSensors).not.toHaveBeenCalled();
    expect(handlers.toggleDelivery).toHaveBeenCalledOnce();
  });

  it('leaves the alt chords to a text field that is being typed in', () => {
    const handlers = setup({ toggleDelivery: vi.fn() });
    const input = document.createElement('input');

    document.body.append(input);
    fireEvent.keyDown(input, { code: 'KeyD', altKey: true });

    expect(handlers.toggleDelivery).not.toHaveBeenCalled();
    input.remove();
  });
});
