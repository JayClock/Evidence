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
    toggleRightRail: vi.fn(),
    toggleProblems: vi.fn(),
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

  it('handles composer and review chords from the dock while leaving dialogs in control', () => {
    const acceptPatch = vi.fn();
    const revertPatch = vi.fn();
    const handlers = setup({ acceptPatch, revertPatch });
    render(
      <>
        <section aria-label="画布 AI 对话" data-canvas-ai="dock">
          <button type="button">历史焦点</button>
        </section>
        <dialog open>
          <button type="button">弹窗按钮</button>
        </dialog>
      </>,
    );
    const dockButton = screen.getByRole('button', { name: '历史焦点' });
    const dialogButton = screen.getByRole('button', { name: '弹窗按钮' });
    for (const target of [dockButton, dialogButton]) {
      fireEvent.keyDown(target, { key: '/' });
      fireEvent.keyDown(target, { key: 'K', metaKey: true, shiftKey: true });
      fireEvent.keyDown(target, { key: 'Enter', metaKey: true });
      fireEvent.keyDown(target, { key: 'Backspace', metaKey: true });
    }
    expect(handlers.focusComposer).toHaveBeenCalledTimes(2);
    expect(acceptPatch).toHaveBeenCalledOnce();
    expect(revertPatch).toHaveBeenCalledOnce();
  });

  it('keeps undo out of text fields', () => {
    const handlers = setup();
    const input = document.createElement('input');

    document.body.append(input);
    fireEvent.keyDown(input, { key: 'z', metaKey: true });

    expect(handlers.undo).not.toHaveBeenCalled();
    input.remove();
  });

  it('maps the inspector and tool chords', () => {
    const handlers = setup();

    fireEvent.keyDown(window, { key: 'i', metaKey: true });
    fireEvent.keyDown(window, { key: '\\', metaKey: true });
    fireEvent.keyDown(window, { code: 'KeyX', altKey: true });

    expect(handlers.toggleRightRail).toHaveBeenCalledTimes(2);
    expect(handlers.toggleProblems).toHaveBeenCalledTimes(1);
  });

  it('toggles the canvas lens once on Shift+D', () => {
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
        <input aria-label="英文业务名" />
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

    fireEvent.keyDown(window, { key: '0', metaKey: true });
    fireEvent.keyDown(window, { code: 'Digit1', shiftKey: true });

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
      openDelivery: vi.fn(),
    });

    fireEvent.keyDown(window, { key: 'R', metaKey: true, shiftKey: true });
    fireEvent.keyDown(window, { code: 'KeyD', altKey: true });

    expect(handlers.rerunSensors).toHaveBeenCalledTimes(1);
    expect(handlers.openDelivery).toHaveBeenCalledTimes(1);
    // Mod+Shift+Z must stay redo, not become another shifted action.
    fireEvent.keyDown(window, { key: 'Z', metaKey: true, shiftKey: true });
    expect(handlers.redo).toHaveBeenCalledTimes(1);
  });

  it('exits story playback on Escape without clearing the selection', () => {
    const handlers = setup({ clearFlow: vi.fn(), clearSelection: vi.fn() });

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(handlers.clearFlow).toHaveBeenCalledTimes(1);
    expect(handlers.clearSelection).not.toHaveBeenCalled();
  });

  it('frames the selection with Shift+2', () => {
    const handlers = setup({ zoomToSelection: vi.fn() });

    fireEvent.keyDown(window, { code: 'Digit2', shiftKey: true });

    expect(handlers.zoomToSelection).toHaveBeenCalledTimes(1);
  });

  it('leaves the alt chords to a text field that is being typed in', () => {
    const handlers = setup({ openDelivery: vi.fn() });
    const input = document.createElement('input');

    document.body.append(input);
    fireEvent.keyDown(input, { code: 'KeyD', altKey: true });

    expect(handlers.openDelivery).not.toHaveBeenCalled();
    input.remove();
  });
});
