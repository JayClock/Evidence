import { chooseOption } from '@evidence-poc/desktop-testing/select';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CanvasFloatingHud } from './CanvasFloatingHud';

const setup = (
  density: 'simplified' | 'standard' | 'expanded' = 'standard',
) => {
  const handlers = {
    onDensityChange: vi.fn(),
    onArchitectureOverlayChange: vi.fn(),
    onClearSelection: vi.fn(),
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
    resetZoom: vi.fn(),
    fitToContent: vi.fn(),
    onGridChange: vi.fn(),
  };

  render(
    <CanvasFloatingHud
      {...handlers}
      density={density}
      architectureOverlay="none"
      hasSelection
      zoom={0.75}
      grid="dots"
      minimapOpen={false}
      onToggleMinimap={vi.fn()}
    />,
  );
  return handlers;
};

describe('CanvasFloatingHud', () => {
  it('keeps density and zoom in the main toolbar', () => {
    const handlers = setup();
    const density = screen.getByLabelText('密度');
    expect(density).toHaveTextContent('标准图');
    chooseOption(density, '简化图');
    expect(handlers.onDensityChange).toHaveBeenCalledWith('simplified');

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

  it.each(['simplified', 'standard', 'expanded'] as const)(
    'shows the layer selector in %s density',
    (density) => {
      const handlers = setup(density);
      const layers = screen.getByRole('combobox', { name: '图层' });
      expect(layers).toHaveTextContent('业务模型');
      chooseOption(layers, '弹性与服务');
      chooseOption(layers, '变化与演化');
      expect(handlers.onArchitectureOverlayChange.mock.calls).toEqual([
        ['elasticity'],
        ['evolution'],
      ]);
    },
  );
});
