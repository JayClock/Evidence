import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CanvasStormingBar } from './CanvasStormingBar';

const props = () => ({
  busy: false,
  blocked: false,
  onSubmit: vi.fn(async () => true),
  onStop: vi.fn(),
});

describe('CanvasStormingBar', () => {
  it('shows the empty-canvas entry without stealing focus', () => {
    render(<CanvasStormingBar {...props()} />);

    expect(
      screen.getByRole('form', { name: '业务场景头脑风暴' }),
    ).toBeVisible();
    expect(screen.getByLabelText('业务场景')).not.toHaveFocus();
    expect(screen.getByRole('button', { name: /生成业务草图/ })).toBeDisabled();
  });

  it('explains why a new sketch must wait for the current review', () => {
    const bar = props();
    render(<CanvasStormingBar {...bar} blocked />);
    const input = screen.getByLabelText('业务场景');
    fireEvent.change(input, { target: { value: '采购合同' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(bar.onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '生成业务草图' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(
      '请先完成当前澄清或确认待审修改。',
    );
  });

  it('submits a trimmed scenario on Enter, not while composing or inserting a newline', async () => {
    const bar = props();
    render(<CanvasStormingBar {...bar} />);
    const input = screen.getByLabelText('业务场景');
    fireEvent.change(input, { target: { value: '  买家询价\n摊主报价  ' } });
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    expect(bar.onSubmit).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(bar.onSubmit).toHaveBeenCalledExactlyOnceWith('买家询价\n摊主报价');
    await waitFor(() => expect(input).toHaveValue(''));
  });

  it('keeps a failed draft and offers a retry', async () => {
    const bar = props();
    bar.onSubmit.mockResolvedValueOnce(false);
    render(<CanvasStormingBar {...bar} />);
    const input = screen.getByLabelText('业务场景');
    const submit = screen.getByRole('button', { name: /生成业务草图/ });
    fireEvent.change(input, { target: { value: '一份合同' } });
    fireEvent.click(submit);
    expect(input).toHaveValue('一份合同');
    fireEvent.click(submit);
    await waitFor(() => expect(input).toHaveValue(''));
  });

  it('offers model configuration inline in the empty-canvas guide', () => {
    const onConfigureAi = vi.fn();
    render(
      <CanvasStormingBar
        {...props()}
        aiConfigured={false}
        onConfigureAi={onConfigureAi}
      />,
    );
    const configure = screen.getByRole('button', { name: '配置 AI 模型' });
    expect(screen.getByLabelText('业务场景')).toHaveAttribute('readonly');
    fireEvent.click(configure);
    expect(onConfigureAi).toHaveBeenCalledOnce();
  });
});
