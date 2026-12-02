import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Alert, AlertDescription, AlertTitle } from '../../index';

describe('Alert', () => {
  it.each([
    [undefined, 'status', 'border-border bg-muted text-foreground'],
    [
      'success',
      'status',
      'border-success-border bg-success-subtle text-success',
    ],
    [
      'destructive',
      'alert',
      'border-destructive-border bg-destructive-subtle text-destructive',
    ],
    [
      'warning',
      'status',
      'border-warning-border bg-warning-subtle text-warning',
    ],
    ['info', 'status', 'border-info-border bg-info-subtle text-info'],
  ] as const)('uses the %s palette and %s role', (variant, role, classes) => {
    render(
      <Alert variant={variant}>
        <AlertTitle>连接结果</AlertTitle>
        <AlertDescription>提供商已响应。</AlertDescription>
      </Alert>,
    );

    const alert = screen.getByRole(role);
    expect(alert).toHaveClass(...classes.split(' '));
    expect(within(alert).getByText('连接结果')).toHaveAttribute(
      'data-slot',
      'alert-title',
    );
    expect(within(alert).getByText('提供商已响应。')).toHaveAttribute(
      'data-slot',
      'alert-description',
    );
  });

  it('accepts a role override', () => {
    render(
      <Alert role="status" variant="destructive">
        配置异常
      </Alert>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('配置异常');
  });
});
