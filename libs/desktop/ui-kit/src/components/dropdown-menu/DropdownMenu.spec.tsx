import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from './DropdownMenu';

it('opens from the keyboard and reports a radio menu selection', async () => {
  const change = vi.fn();
  render(
    <DropdownMenu>
      <DropdownMenuTrigger>底纹</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuRadioGroup value="dots" onValueChange={change}>
          <DropdownMenuRadioItem value="dots">点阵</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="none">无</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>,
  );
  fireEvent.keyDown(screen.getByRole('button', { name: '底纹' }), {
    key: 'ArrowDown',
  });
  const current = await screen.findByRole('menuitemradio', { name: '点阵' });
  expect(current).toHaveAttribute('aria-checked', 'true');
  fireEvent.keyDown(current, { key: 'ArrowDown' });
  const next = screen.getByRole('menuitemradio', { name: '无' });
  await vi.waitFor(() => expect(next).toHaveFocus());
  fireEvent.keyDown(next, { key: 'Enter' });
  expect(change).toHaveBeenCalledWith('none');
});
