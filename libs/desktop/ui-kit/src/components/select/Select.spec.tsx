import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SelectField, SelectItem } from './Select';

it('submits and clears an optional form value while displaying its placeholder', () => {
  render(
    <form aria-label="业务角色">
      <SelectField
        aria-label="承担者"
        name="actor"
        defaultValue=""
        placeholder="待明确"
      >
        <SelectItem value="">待明确</SelectItem>
        <SelectItem value="buyer">买方</SelectItem>
      </SelectField>
    </form>,
  );
  const form = screen.getByRole<HTMLFormElement>('form', { name: '业务角色' });
  const trigger = screen.getByRole('combobox', { name: '承担者' });
  expect(new FormData(form).get('actor')).toBe('');
  for (const [label, value] of [
    ['买方', 'buyer'],
    ['待明确', ''],
  ] as const) {
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.click(screen.getByRole('option', { name: label }));
    expect(trigger).toHaveTextContent(label);
    expect(new FormData(form).get('actor')).toBe(value);
  }
});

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
  expect(trigger).toHaveClass('h-control-xs');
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
