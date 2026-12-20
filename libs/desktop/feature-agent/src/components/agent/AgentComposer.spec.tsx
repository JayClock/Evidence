import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createRef, StrictMode, type ComponentProps } from 'react';
import { expect, it, vi } from 'vitest';
import { AgentComposer } from './AgentComposer';

function sketch(
  ready: boolean,
  start: (text: string) => Promise<boolean>,
  overrides?: Partial<ComponentProps<typeof AgentComposer>>,
) {
  return (
    <StrictMode>
      <AgentComposer
        agent={{
          messages: [],
          running: false,
          stop: vi.fn(),
          stopError: null,
          focusByMessageId: new Map(),
        }}
        modelActionsBlocked={false}
        activeFocus={{ kind: 'canvas' }}
        suggestions={[]}
        dispatchIntent={vi.fn()}
        retryLastTurn={vi.fn()}
        commandBarRef={createRef()}
        renderDock={(_, content) => content}
        label="全局画布"
        emptyModel
        threadOpen={false}
        openCanvasAi={vi.fn()}
        expandConversation={vi.fn()}
        closeCanvasAi={vi.fn()}
        focusComposer={vi.fn()}
        error={null}
        checkpoints={{
          history: [],
          latest: undefined,
          canRevert: false,
          revert: vi.fn(),
          restore: vi.fn(),
        }}
        onOpenStory={vi.fn()}
        initialPrompt="导入材料"
        ready={ready}
        startImportedSketch={start}
        {...overrides}
      />
    </StrictMode>
  );
}

it('edits only questions from the active subject and restores its draft without sending', () => {
  const sendReview = vi.fn();
  const onReviewDraftEdit = vi.fn();
  const view = (reviewScope: string) =>
    sketch(false, vi.fn(), {
      initialPrompt: undefined,
      threadOpen: true,
      reviewScope,
      sendReview,
      onReviewDraftEdit,
      agent: {
        running: false,
        stop: vi.fn(),
        stopError: null,
        focusByMessageId: new Map(),
        messages: [
          {
            id: 't:user',
            role: 'user',
            content: '原来的问题',
            metadata: { custom: { composerScope: '付款' } },
          },
          { id: 't', role: 'assistant', content: '原来的回复' },
        ],
      },
    });
  const { rerender } = render(view('付款'));
  const input = screen.getByRole('textbox', { name: '业务场景' });
  fireEvent.change(input, { target: { value: '我的草稿' } });
  fireEvent.click(screen.getByRole('button', { name: '编辑问题' }));
  expect(input).toHaveValue('原来的问题');
  expect(onReviewDraftEdit).toHaveBeenLastCalledWith('原来的问题');
  expect(screen.getByText('原来的回复')).toBeVisible();
  rerender(view('交付'));
  expect(input).toHaveValue('');
  expect(screen.queryByRole('button', { name: '编辑问题' })).toBeNull();
  expect(screen.queryByRole('button', { name: '恢复原草稿' })).toBeNull();
  rerender(view('付款'));
  fireEvent.click(screen.getByRole('button', { name: '恢复原草稿' }));
  expect(input).toHaveValue('我的草稿');
  expect(sendReview).not.toHaveBeenCalled();
});

it('preserves the reading viewport and counts uncapped modeling text across collapse', () => {
  const start = vi.fn();
  const view = (threadOpen: boolean) => sketch(false, start, { threadOpen });
  const { container, rerender } = render(view(true));
  const viewport = container.querySelector<HTMLElement>(
    '[data-slot="aui_thread-viewport"]',
  )!;
  const input = screen.getByRole('textbox', { name: '业务场景' });
  fireEvent.change(input, { target: { value: '稿'.repeat(701) } });
  expect(screen.getByText('701 字')).toBeVisible();
  expect(screen.getByRole('button', { name: '发送' })).toBeEnabled();
  viewport.scrollTop = 40;
  fireEvent.scroll(viewport);
  rerender(view(false));
  rerender(view(true));
  expect(container.querySelector('[data-slot="aui_thread-viewport"]')).toBe(
    viewport,
  );
  expect(viewport.scrollTop).toBe(40);
  expect(input).toHaveValue('稿'.repeat(701));
});

it('does not overwrite a draft edited before the model becomes ready', async () => {
  const start = vi.fn(async () => true);
  const { rerender } = render(sketch(false, start));
  const input = screen.getByRole('textbox', { name: '业务场景' });
  expect(input).toHaveValue('导入材料');
  fireEvent.change(input, { target: { value: '新材料' } });
  rerender(sketch(true, start));
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
  expect(start).not.toHaveBeenCalled();
  expect(input).toHaveValue('新材料');
});

it('submits the imported draft once and preserves input typed during the request', async () => {
  let finish!: (submitted: boolean) => void;
  const pending = new Promise<boolean>((resolve) => {
    finish = resolve;
  });
  const start = vi.fn(() => pending);
  const { rerender } = render(sketch(true, start));
  await waitFor(() => expect(start).toHaveBeenCalledWith('导入材料'));
  const input = screen.getByRole('textbox', { name: '业务场景' });
  fireEvent.change(input, { target: { value: '下一问' } });
  rerender(sketch(false, start));
  await act(async () => finish(true));
  rerender(sketch(true, start));
  expect(input).toHaveValue('下一问');
  expect(start).toHaveBeenCalledTimes(1);
});

it('keeps identical handwritten text separate from a controlled selection', async () => {
  const dispatchIntent = vi.fn(async () => true);
  const onQuestion = vi.fn(async () => undefined);
  render(
    sketch(false, vi.fn(), {
      initialPrompt: undefined,
      threadOpen: true,
      dispatchIntent,
      onQuestion,
      suggestions: [{ id: 'once', question: '核对合同？' }],
    }),
  );
  const input = screen.getByRole('textbox', { name: '业务场景' });
  fireEvent.compositionStart(input);
  expect(screen.queryByRole('group', { name: '建议问题' })).toBeNull();
  fireEvent.compositionEnd(input);
  fireEvent.change(input, { target: { value: '核对合同？' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  await waitFor(() =>
    expect(dispatchIntent).toHaveBeenCalledExactlyOnceWith({
      focus: { kind: 'canvas' },
      prompt: '核对合同？',
    }),
  );
  expect(onQuestion).not.toHaveBeenCalled();
  const button = await screen.findByRole('button', { name: '核对合同？' });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(onQuestion).toHaveBeenCalledExactlyOnceWith('once');
  expect(dispatchIntent).toHaveBeenCalledTimes(1);
});
