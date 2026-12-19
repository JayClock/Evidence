import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createRef, StrictMode } from 'react';
import { expect, it, vi } from 'vitest';
import { AgentComposer } from './AgentComposer';

function sketch(ready: boolean, start: (text: string) => Promise<boolean>) {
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
      />
    </StrictMode>
  );
}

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
