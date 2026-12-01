import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ToggleGroup, ToggleGroupItem } from './ToggleGroup';

it('moves keyboard focus in a named group and selects one value', async () => {
  render(
    <ToggleGroup type="single" defaultValue="one" aria-label="视图">
      <ToggleGroupItem value="one">画布</ToggleGroupItem>
      <ToggleGroupItem value="two">台账</ToggleGroupItem>
    </ToggleGroup>,
  );
  const [canvas, ledger] = screen.getAllByRole('radio');
  expect(canvas).toHaveAttribute('aria-checked', 'true');
  canvas.focus();
  fireEvent.keyDown(canvas, { key: 'ArrowRight' });
  await vi.waitFor(() => expect(ledger).toHaveFocus());
  fireEvent.click(ledger);
  expect(ledger).toHaveAttribute('aria-checked', 'true');
  expect(canvas).toHaveAttribute('aria-checked', 'false');
});
