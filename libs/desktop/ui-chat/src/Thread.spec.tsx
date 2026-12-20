import {
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from '@testing-library/react';
import { assert, describe, expect, it, vi } from 'vitest';
import {
  Thread,
  ThreadComposer,
  ToolCardShell,
  ThreadFollowupSuggestions,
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
  it('copies only the answer and selects its rendered text if the clipboard refuses', async () => {
    const writeText = vi
      .fn()
      .mockRejectedValueOnce(new Error('denied'))
      .mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    try {
      mount([
        { id: 'ask', role: 'user', content: '问题' },
        { id: 'reply', role: 'assistant', content: '**答案**' },
      ]);
      const copy = screen.getByRole('button', { name: '复制' });
      fireEvent.click(copy);
      expect(await screen.findByText('已选中回复，请手动复制。')).toBeVisible();
      expect(window.getSelection()?.toString()).toBe('答案');
      expect(writeText).toHaveBeenCalledExactlyOnceWith('**答案**');
      fireEvent.click(copy);
      expect(
        await screen.findByRole('button', { name: '已复制' }),
      ).toBeVisible();
      expect(screen.queryByText(/请手动复制/)).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('discloses tool details independently of their semantic status', () => {
    render(
      <ToolCardShell title="业务一致性检查 · 1 项阻塞" status="error">
        <p>缺少付款方</p>
      </ToolCardShell>,
    );
    const trigger = screen.getByRole('button', {
      name: '业务一致性检查 · 1 项阻塞',
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    expect(screen.getByText('缺少付款方')).toBeVisible();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('exposes labeled controls and custom actions on their assistant reply', () => {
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
      screen.getByRole('button', { name: '回到最新' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '重新生成' })).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(button);
    expect(action).toHaveBeenCalledExactlyOnceWith('edited');
  });

  it('keeps a denied retry error visible and leaves recovery available on other replies', () => {
    const onReload = vi.fn(async () => undefined);
    render(
      <ExternalThreadProvider
        adapter={{
          messages: [
            { id: 'inquiry', role: 'user', content: '解释资金规则' },
            {
              id: 'read-only',
              role: 'assistant',
              content: '',
              status: {
                type: 'incomplete',
                reason: 'error',
                error: '词条版本已过期',
              },
            },
            { id: 'ordinary-question', role: 'user', content: '普通问询' },
            {
              id: 'ordinary',
              role: 'assistant',
              content: '',
              status: {
                type: 'incomplete',
                reason: 'error',
                error: '稍后重试',
              },
            },
          ],
          convertMessage: (message) => message,
          onNew: vi.fn(),
          onReload,
        }}
      >
        <Thread components={{ canReloadMessage: (id) => id !== 'read-only' }} />
      </ExternalThreadProvider>,
    );
    const blocked = screen
      .getByText('词条版本已过期')
      .closest<HTMLElement>('[data-role="assistant"]');
    assert(blocked);
    expect(within(blocked).queryByRole('button', { name: '继续' })).toBeNull();
    expect(within(blocked).queryByRole('button', { name: '重试' })).toBeNull();
    expect(
      within(blocked).queryByRole('button', { name: '重新生成' }),
    ).toBeNull();
    expect(screen.getByRole('button', { name: '重试' })).toBeInTheDocument();
  });

  it('selects a question by id without automatic dispatch and hides it while typing', async () => {
    const onNew = vi.fn(async () => undefined);
    const select = vi.fn();
    render(
      <ExternalThreadProvider
        adapter={{
          messages: [],
          convertMessage: (m) => m,
          suggestions: [
            {
              title: '如何核对期限？',
              prompt: '如何核对期限？',
              label: 'token',
            },
          ],
          onNew,
        }}
      >
        <ThreadFollowupSuggestions onSelect={select} />
        <ThreadComposer
          ComposerExtra={() => <button type="button">切换引擎</button>}
          placeholder="继续提问"
          multiline
          data-canvas-composer=""
        />
      </ExternalThreadProvider>,
    );
    const suggestions = screen.getByRole('group', { name: '建议问题' });
    expect(suggestions).toHaveClass('flex-nowrap', 'overflow-x-auto');
    const chip = within(suggestions).getByRole('button', {
      name: '如何核对期限？',
    });
    fireEvent.click(chip);
    expect(select).toHaveBeenCalledExactlyOnceWith('token');
    expect(onNew).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: '添加附件' })).toBeNull();
    const input = screen.getByPlaceholderText('继续提问');
    expect(input).toHaveAttribute('data-canvas-composer');
    expect(input).toHaveAttribute('rows', '3');
    expect(screen.getByRole('button', { name: '切换引擎' })).toBeVisible();
    fireEvent.change(input, { target: { value: '我自己的问题' } });
    expect(screen.queryByRole('group', { name: '建议问题' })).toBeNull();
    expect(input).toHaveValue('我自己的问题');
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    fireEvent.keyDown(input, { key: 'Enter', repeat: true });
    expect(onNew).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(onNew).toHaveBeenCalledTimes(1));
    expect(input).toHaveValue('');
  });

  it('keeps an over-limit draft editable and blocks sending until it fits', async () => {
    const onNew = vi.fn(async () => undefined);
    render(
      <ExternalThreadProvider
        adapter={{ messages: [], convertMessage: (message) => message, onNew }}
      >
        <ThreadComposer characterLimit={4} />
      </ExternalThreadProvider>,
    );
    const input = screen.getByRole('textbox');
    const send = screen.getByRole('button', { name: '发送' });
    fireEvent.change(input, { target: { value: '中文审阅稿' } });
    expect(input).toHaveValue('中文审阅稿');
    expect(send).toBeDisabled();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onNew).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: '中文审阅' } });
    expect(send).toBeEnabled();
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(onNew).toHaveBeenCalledOnce());
  });

  it('regenerates the selected reply and downloads its Markdown', async () => {
    const onReload = vi.fn(async () => undefined);
    const createObjectURL = vi.fn(() => 'blob:reply');
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.download).toMatch(/\.md$/);
        expect(this.href).toBe('blob:reply');
      });
    vi.stubGlobal(
      'URL',
      class extends URL {
        static override createObjectURL = createObjectURL;
        static override revokeObjectURL = vi.fn();
      },
    );
    try {
      render(
        <ExternalThreadProvider
          adapter={{
            messages: [
              { id: 'user', role: 'user', content: '问' },
              { id: 'reply', role: 'assistant', content: '**答**' },
            ],
            convertMessage: (m) => m,
            onNew: vi.fn(),
            onReload,
          }}
        >
          <Thread />
        </ExternalThreadProvider>,
      );
      for (const label of ['复制', '重新生成', '导出 Markdown']) {
        expect(
          within(screen.getByRole('button', { name: label })).getByText(label),
        ).not.toHaveClass('sr-only');
      }
      fireEvent.click(screen.getByRole('button', { name: '导出 Markdown' }));
      expect(createObjectURL).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'text/markdown',
          size: new Blob(['**答**']).size,
        }),
      );
      expect(click).toHaveBeenCalledOnce();
      fireEvent.click(screen.getByRole('button', { name: '重新生成' }));
      await waitFor(() =>
        expect(onReload).toHaveBeenCalledWith('user', expect.anything()),
      );
    } finally {
      click.mockRestore();
      vi.unstubAllGlobals();
    }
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
    const reasoning = screen.getByRole('button', { name: /思考过程/ });
    expect(reasoning.closest('[data-slot="reasoning-root"]')).toHaveAttribute(
      'data-variant',
      'ghost',
    );
    expect(reasoning).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(reasoning);
    expect(await screen.findByText('对照台账')).toBeVisible();
    const toolGroup = screen.getByRole('button', {
      name: '处理业务请求 · 已完成',
    });
    fireEvent.click(toolGroup);
    expect(
      view.container.querySelector('[data-status="ok"]'),
    ).toHaveTextContent('处理业务请求 · 已完成');
    expect(screen.queryByText('run_sensors')).toBeNull();
  });
});
