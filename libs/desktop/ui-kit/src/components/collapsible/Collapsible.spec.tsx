import { act, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DisclosureContent } from './Collapsible';

it('disables a closing disclosure immediately and cancels removal on reversal', async () => {
  const exited = vi.fn();
  const row = (open: boolean) => (
    <DisclosureContent
      open={open}
      unmount
      onExited={exited}
      data-slot="chat-tools"
    >
      {open && <button>Tool</button>}
    </DisclosureContent>
  );
  const { rerender } = render(row(true));
  const button = screen.getByRole('button');
  const root = button.closest('[data-motion-disclosure]')!;
  let finish!: () => void;
  const finished = new Promise<void>((resolve) => {
    finish = resolve;
  });
  Object.defineProperty(root, 'getAnimations', {
    value: () => [{ finished }],
  });
  rerender(row(false));
  expect(root).toHaveAttribute('inert');
  expect(root).toHaveAttribute('aria-hidden', 'true');
  expect(root).toContainElement(button);
  rerender(row(true));
  await act(async () => finish());
  expect(screen.getByRole('button')).toBe(button);
  expect(exited).not.toHaveBeenCalled();
});

it('settles without transition events and retains only persistent children', () => {
  const exited = vi.fn();
  const rows = (open: boolean) => (
    <>
      <DisclosureContent open={open} instant>
        Tree
      </DisclosureContent>
      <DisclosureContent open={open} unmount onExited={exited}>
        Detail
      </DisclosureContent>
    </>
  );
  const { rerender } = render(rows(true));
  rerender(rows(false));
  expect(screen.getByText('Tree').closest('[data-instant]')).toHaveAttribute(
    'inert',
  );
  expect(screen.queryByText('Detail')).toBeNull();
  expect(exited).toHaveBeenCalledOnce();
});
