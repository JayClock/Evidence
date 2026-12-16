import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Input } from './Input';
import { Label } from '../label/Label';

it('labels the field and carries invalid, disabled and density states', () => {
  const { rerender } = render(
    <>
      <Label htmlFor="name">名称</Label>
      <Input id="name" aria-invalid />
    </>,
  );
  const field = screen.getByRole('textbox', { name: '名称' });
  expect(field).toHaveClass('h-control');
  expect(field).toBeInvalid();
  rerender(<Input size="md" disabled />);
  expect(screen.getByRole('textbox')).toHaveClass('h-control-md');
  expect(screen.getByRole('textbox')).toBeDisabled();
});
