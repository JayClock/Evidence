import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { buildCommands } from './commandRegistry';
import { useEditorShortcuts } from './useEditorShortcuts';

const setup = (actions: Record<string, () => void>) => {
  const commands = buildCommands(actions);
  const interruptRehearsal = vi.fn();
  renderHook(() =>
    useEditorShortcuts(commands, {
      handoffModal: (action) => action(),
      interruptRehearsal,
      temporaryPaneOpen: false,
    }),
  );
  return interruptRehearsal;
};

describe('useEditorShortcuts', () => {
  it.each([{ metaKey: true }, { ctrlKey: true }])(
    'fires one glossary action for one Mod+1 (%j)',
    (modifier) => {
      const toggle = vi.fn();
      setup({ 'view.concept-glossary': toggle });
      fireEvent.keyDown(window, { key: '1', code: 'Digit1', ...modifier });
      expect(toggle).toHaveBeenCalledOnce();
      fireEvent.keyDown(window, {
        key: '1',
        code: 'Digit1',
        shiftKey: true,
        ...modifier,
      });
      expect(toggle).toHaveBeenCalledOnce();
    },
  );

  it.each([
    ['view.sidebar', '3', 'Digit3'],
    ['view.zoom-reset', '0', 'Digit0'],
  ])('ignores a stray Shift modifier on %s', (command, key, code) => {
    const action = vi.fn();
    setup({ [command]: action });
    render(<div data-region="canvas-stage" data-testid="canvas" />);
    const canvas = screen.getByTestId('canvas');
    fireEvent.keyDown(canvas, { key, code, ctrlKey: true, shiftKey: true });
    expect(action).not.toHaveBeenCalled();
    fireEvent.keyDown(canvas, { key, code, ctrlKey: true });
    expect(action).toHaveBeenCalledOnce();
  });

  it('does not dispatch from text editing, IME composition, or repeats', () => {
    const toggle = vi.fn();
    setup({ 'view.concept-glossary': toggle });
    const input = document.createElement('input');
    document.body.append(input);
    fireEvent.keyDown(input, { key: '1', ctrlKey: true });
    fireEvent.keyDown(window, { key: '1', ctrlKey: true, isComposing: true });
    fireEvent.keyDown(window, { key: '1', ctrlKey: true, keyCode: 229 });
    fireEvent.keyDown(window, { key: '1', ctrlKey: true, repeat: true });
    expect(toggle).not.toHaveBeenCalled();
    input.remove();
  });

  it('lets the active delivery layer own its command and rejects glossary there', () => {
    const glossary = vi.fn();
    const delivery = vi.fn();
    setup({ 'view.concept-glossary': glossary, 'delivery.contract': delivery });
    render(<div role="dialog" data-state="open" data-workbench-delivery="" />);
    fireEvent.keyDown(window, { key: '1', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'e', ctrlKey: true });
    expect(glossary).not.toHaveBeenCalled();
    expect(delivery).toHaveBeenCalledOnce();
  });

  it('steps once in story reading while leaving input and local controls alone', () => {
    const next = vi.fn();
    const interruptRehearsal = setup({ 'story.next-step': next });
    render(
      <>
        <div data-workbench-story-reading data-testid="story">
          <input aria-label="备注" />
          <div role="tree" aria-label="流程树" />
          <button onKeyDown={(event) => event.preventDefault()}>控件</button>
        </div>
      </>,
    );
    fireEvent.keyDown(screen.getByTestId('story'), { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByTestId('story'), {
      key: 'ArrowRight',
      repeat: true,
    });
    fireEvent.keyDown(screen.getByTestId('story'), {
      key: 'ArrowRight',
      isComposing: true,
    });
    fireEvent.keyDown(document.querySelector('input')!, { key: 'ArrowRight' });
    fireEvent.keyDown(document.querySelector('[role="tree"]')!, {
      key: 'ArrowRight',
    });
    fireEvent.keyDown(screen.getByRole('button', { name: '控件' }), {
      key: 'ArrowRight',
    });
    expect(next).toHaveBeenCalledOnce();
    expect(interruptRehearsal).toHaveBeenCalledOnce();
  });

  it('gives Escape to a temporary pane before clearing the selection', () => {
    const close = vi.fn();
    const clear = vi.fn();
    renderHook(() =>
      useEditorShortcuts(
        buildCommands({
          'view.dismiss': close,
        }),
        {
          handoffModal: (action) => action(),
          interruptRehearsal: vi.fn(),
          temporaryPaneOpen: true,
        },
      ),
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(close).toHaveBeenCalledOnce();
    expect(clear).not.toHaveBeenCalled();
  });

  it.each([
    ['ArrowLeft', undefined, 'story.previous-step'],
    ['ArrowRight', undefined, 'story.next-step'],
    ['Escape', undefined, 'view.dismiss'],
    ['[', { altKey: true, code: 'BracketLeft' }, 'story.back'],
    [']', { altKey: true, code: 'BracketRight' }, 'story.forward'],
  ] as const)(
    'routes %s through one unified action',
    (key, options, command) => {
      const action = vi.fn();
      const interruptRehearsal = setup({ [command]: action });
      render(<div data-workbench-story-reading data-testid="story" />);

      fireEvent.keyDown(screen.getByTestId('story'), { key, ...options });

      expect(action).toHaveBeenCalledOnce();
      expect(interruptRehearsal).toHaveBeenCalledOnce();
    },
  );
});
