import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SelectField, SelectItem } from './Select';

it('selects an enabled option with the keyboard and restores trigger focus', async () => {
  const change = vi.fn();
  render(
    <SelectField
      aria-label="范围"
      size="xs"
      defaultValue="a"
      onValueChange={change}
    >
      <SelectItem value="a">全部</SelectItem>
      <SelectItem value="b" disabled>
        禁用
      </SelectItem>
      <SelectItem value="c">合同</SelectItem>
    </SelectField>,
  );
  const trigger = screen.getByRole('combobox', { name: '范围' });
  expect(trigger).toHaveClass('h-6');
  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  const current = await screen.findByRole('option', { name: '全部' });
  fireEvent.keyDown(current, { key: 'End' });
  const last = screen.getByRole('option', { name: '合同' });
  await vi.waitFor(() => expect(last).toHaveFocus());
  fireEvent.keyDown(last, { key: 'Enter' });
  expect(change).toHaveBeenCalledWith('c');
  expect(trigger).toHaveTextContent('合同');
  await vi.waitFor(() => expect(trigger).toHaveFocus());
});
