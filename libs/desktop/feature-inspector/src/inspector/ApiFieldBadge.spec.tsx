import { render, screen } from '@testing-library/react';
import { it, expect } from 'vitest';
import { ApiFieldBadge } from './ApiFieldBadge';

it.each([
  ['caller', true, '必填'],
  ['caller', false, '可选'],
  ['derived', true, '只读'],
  ['service-time', false, '只读'],
  ['service-id', true, '只读'],
  ['service-value', true, '只读'],
] as const)(
  'shows API access for %s (required=%s)',
  (reason, required, label) => {
    render(
      <ApiFieldBadge
        field={{
          name: 'amount',
          label: '金额',
          valueType: 'money',
          meaning: '本次金额',
          reason,
          required,
        }}
      />,
    );
    expect(screen.getByLabelText(`金额：${label}`)).toHaveTextContent(label);
  },
);
