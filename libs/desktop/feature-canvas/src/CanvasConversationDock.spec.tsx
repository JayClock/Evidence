import { createRef } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CanvasConversationDock } from './CanvasConversationDock';

describe('CanvasConversationDock', () => {
  it('clears only an idle conversation with messages', () => {
    const onClear = vi.fn();
    const aiSession = {
      hasMessages: true,
      onClose: vi.fn(),
      onClear,
      content: null,
    };
    const renderDock = (busy: boolean, hasMessages = true) => (
      <CanvasConversationDock
        id="ai"
        ref={createRef()}
        session={{ ...aiSession, hasMessages }}
        whatIf={false}
        busy={busy}
      />
    );
    const { rerender } = render(renderDock(true));
    const dock = screen.getByRole('region', { name: '画布 AI 对话' });
    const controls = within(dock);
    expect(controls.getByText('单线程 · 绑定画布')).toBeVisible();
    expect(controls.getByRole('status')).toHaveTextContent('思考中…');
    const clear = controls.getByRole('button', { name: '清空会话' });
    expect(clear).toBeDisabled();
    fireEvent.click(clear);
    expect(onClear).not.toHaveBeenCalled();
    expect(controls.queryByRole('button', { name: '配置模型' })).toBeNull();

    rerender(renderDock(false));
    expect(clear).toBeEnabled();
    fireEvent.click(clear);
    expect(onClear).toHaveBeenCalledOnce();
    expect(dock).toHaveFocus();

    rerender(renderDock(false, false));
    expect(clear).toBeDisabled();
  });

  it('expands the dock for reading and clamps pointer and keyboard resizing', () => {
    render(
      <CanvasConversationDock
        id="ai"
        inline
        ref={createRef()}
        session={{
          hasMessages: true,
          onClose: vi.fn(),
          content: <p>长回复</p>,
        }}
        whatIf={false}
        busy={false}
      />,
    );
    const dock = screen.getByRole('region', { name: '画布 AI 对话' });
    const controls = within(dock);
    fireEvent.click(
      controls.getByRole('button', { name: '展开阅读', pressed: false }),
    );
    fireEvent.click(
      controls.getByRole('button', { name: '恢复大小', pressed: true }),
    );
    expect(
      controls.getByRole('button', { name: '展开阅读', pressed: false }),
    ).toBeVisible();

    vi.spyOn(dock, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 100, 500, 320),
    );
    const handle = controls.getByRole('button', { name: /调整对话高度/ });
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientY: 100 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientY: 60 });
    expect(dock.style.height).toBe('360px');
    fireEvent.pointerMove(handle, { pointerId: 1, clientY: -2000 });
    expect(dock.style.height).toBe(`${window.innerHeight - 220}px`);
    fireEvent.pointerMove(handle, { pointerId: 1, clientY: 2000 });
    expect(dock.style.height).toBe('220px');
    fireEvent.lostPointerCapture(handle, { pointerId: 1 });
    fireEvent.click(controls.getByRole('button', { name: '展开阅读' }));
    fireEvent.click(controls.getByRole('button', { name: '恢复大小' }));
    fireEvent.pointerMove(handle, { pointerId: 1, clientY: 60 });
    expect(dock.style.height).toBe('220px');
    fireEvent.keyDown(handle, { key: 'ArrowUp' });
    expect(dock.style.height).toBe('344px');
  });
});
