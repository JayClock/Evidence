import { fireEvent, render, screen, within } from '@testing-library/react';
import { assert, describe, expect, it, vi } from 'vitest';
import {
  Thread,
  ExternalThreadProvider,
  type ThreadMessageLike,
} from './index';

const mount = (messages: ThreadMessageLike[]) =>
  render(
    <ExternalThreadProvider
      adapter={{
        messages,
        convertMessage: (message: ThreadMessageLike) => message,
        onNew: vi.fn(),
      }}
    >
      <Thread />
    </ExternalThreadProvider>,
  );

describe('Thread', () => {
  it('exposes localized tooltips and custom actions on their assistant reply', () => {
    const action = vi.fn();
    render(
      <ExternalThreadProvider
        adapter={{
          messages: [
            { id: 'edited', role: 'assistant', content: '已更新交付请求' },
            { id: 'read-only', role: 'assistant', content: '已完成核对' },
          ],
          convertMessage: (message: ThreadMessageLike) => message,
          onNew: vi.fn(),
        }}
      >
        <Thread
          showComposer={false}
          components={{
            renderAssistantActionBarExtra: (messageId) =>
              messageId === 'edited' ? (
                <button type="button" onClick={() => action(messageId)}>
                  消息操作
                </button>
              ) : null,
          }}
        />
      </ExternalThreadProvider>,
    );
    const button = screen.getByRole('button', { name: '消息操作' });
    const message = button.closest<HTMLElement>('[data-role="assistant"]');
    assert(message);
    expect(message).toHaveTextContent('已更新交付请求');
    expect(within(message).getByRole('button', { name: '复制' })).toBeVisible();
    expect(
      screen.getByRole('button', { name: '回到底部' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Refresh|More/ })).toBeNull();
    fireEvent.click(button);
    expect(action).toHaveBeenCalledExactlyOnceWith('edited');
  });

  it('renders Markdown and official reasoning/tool disclosures without activating model HTML or URLs', async () => {
    const view = mount([
      { id: 'user', role: 'user', content: '来源是？' },
      {
        id: 'assistant',
        role: 'assistant',
        content: [
          { type: 'reasoning', text: '对照台账' },
          {
            type: 'tool-call',
            toolCallId: 'call-1',
            toolName: 'run_sensors',
            args: {},
            result: '通过',
          },
          {
            type: 'text',
            text: '**结果**：[网页](https://example.com) ![图像](https://example.com/p.png)\n\n<mark>HTML</mark>',
          },
        ],
      },
    ]);
    expect(
      await screen.findByText('结果', { selector: 'strong' }),
    ).toBeVisible();
    expect(screen.getByText('网页')).not.toHaveAttribute('href');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(view.container.querySelector('mark')).toBeNull();
    const reasoning = screen.getByRole('button', { name: /Reasoning/ });
    expect(reasoning.closest('[data-slot="reasoning-root"]')).toHaveAttribute(
      'data-variant',
      'ghost',
    );
    expect(reasoning).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(reasoning);
    expect(await screen.findByText('对照台账')).toBeVisible();
    const toolGroup = view.container.querySelector<HTMLElement>(
      '[data-slot="tool-group-trigger"]',
    );
    if (toolGroup) fireEvent.click(toolGroup);
    expect(await screen.findByText('run_sensors')).toBeVisible();
  });
});
