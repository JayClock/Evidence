import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CanvasFloatingHud } from './CanvasFloatingHud';

const setup = (
  canvasLens: 'business' | 'engineering' = 'business',
  minimapOpen = false,
) => {
  const handlers = {
    onToggleCanvasLens: vi.fn(),
    onClearSelection: vi.fn(),
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
    resetZoom: vi.fn(),
    fitToContent: vi.fn(),
    onGridChange: vi.fn(),
    onToggleMinimap: vi.fn(),
  };

  render(
    <CanvasFloatingHud
      {...handlers}
      canvasLens={canvasLens}
      hasSelection
      zoom={0.75}
      grid="dots"
      minimapOpen={minimapOpen}
    />,
  );
  return handlers;
};

describe('CanvasFloatingHud', () => {
  it('keeps zoom in the main toolbar', () => {
    const handlers = setup();
    expect(screen.queryByRole('combobox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '放大' }));
    fireEvent.click(screen.getByRole('button', { name: '缩小' }));
    fireEvent.click(screen.getByRole('button', { name: /75%.*重置为 100%/ }));
    fireEvent.click(screen.getByRole('button', { name: '适应画布' }));
    expect(handlers.zoomIn).toHaveBeenCalled();
    expect(handlers.zoomOut).toHaveBeenCalled();
    expect(handlers.resetZoom).toHaveBeenCalled();
    expect(handlers.fitToContent).toHaveBeenCalled();
  });

  it('keeps secondary tools available without adding them to the capture', () => {
    const handlers = setup();
    const more = screen.getByRole('button', { name: '更多画布工具' });
    fireEvent.keyDown(more, { key: 'ArrowDown' });
    expect(screen.getByRole('menu', { name: '更多画布工具' })).toHaveAttribute(
      'data-evidence-capture-hide',
    );
    fireEvent.click(screen.getByRole('menuitemradio', { name: '网格' }));
    expect(handlers.onGridChange).toHaveBeenCalledWith('lines');
    fireEvent.keyDown(more, { key: 'ArrowDown' });
    fireEvent.click(screen.getByRole('menuitem', { name: '清除选择' }));
    expect(handlers.onClearSelection).toHaveBeenCalled();
  });

  it.each([false, true])(
    'toggles the radar from the menu when open is %s',
    (open) => {
      const handlers = setup('business', open);
      fireEvent.keyDown(screen.getByRole('button', { name: '更多画布工具' }), {
        key: 'ArrowDown',
      });
      fireEvent.click(
        screen.getByRole('menuitem', {
          name: open ? '收起画布雷达' : '展开画布雷达',
        }),
      );
      expect(handlers.onToggleMinimap).toHaveBeenCalledOnce();
    },
  );

  it('indicates engineering mode in the viewport toolbar', () => {
    const handlers = setup('engineering');
    const lens = screen.getByRole('button', {
      name: '画布工程透视',
      pressed: true,
    });
    expect(lens).toHaveClass('bg-dev-accent', 'text-white');
    expect(screen.getByRole('group', { name: '画布工具' })).toHaveClass(
      'ring-dev-border',
    );
    fireEvent.click(lens);
    expect(handlers.onToggleCanvasLens).toHaveBeenCalledOnce();
    expect(screen.queryByRole('combobox')).toBeNull();
  });
});
