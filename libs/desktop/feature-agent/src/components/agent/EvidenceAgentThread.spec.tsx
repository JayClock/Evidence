import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PiConversation } from '../../state/usePiConversation';
import { EvidenceAgentThread } from './EvidenceAgentThread';

const mount = (messages: PiConversation['messages'], showComposer = true) => {
  const submit = vi.fn(async () => ({ success: true as const }));
  const view = render(
    <EvidenceAgentThread
      focus={{
        kind: 'relationship',
        edgeId: 'payment-reference',
        inquiry: 'trace',
      }}
      conversation={{
        messages,
        running: false,
        stopError: null,
        stop: vi.fn(),
      }}
      sendDisabled={false}
      showComposer={showComposer}
      onSubmit={submit}
    />,
  );
  return { view, submit };
};

describe('EvidenceAgentThread', () => {
  it('renders replies without a second input when the canvas owns the composer', () => {
    mount(
      [{ id: 'reply', role: 'assistant', content: '已核对付款期限' }],
      false,
    );
    expect(screen.getByText('已核对付款期限')).toBeVisible();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('does not send while composing Chinese text', async () => {
    const { submit } = mount([]);
    const composer = screen.getByRole('textbox', { name: '访谈内容' });
    fireEvent.change(composer, { target: { value: '业务问题' } });
    fireEvent.keyDown(composer, { key: 'Enter', isComposing: true });
    expect(submit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '发送' }));
    expect(submit).toHaveBeenCalledExactlyOnceWith('业务问题', {
      kind: 'relationship',
      edgeId: 'payment-reference',
      inquiry: 'trace',
    });
  });
});
