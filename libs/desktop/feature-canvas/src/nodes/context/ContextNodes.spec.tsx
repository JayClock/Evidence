import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { NODE_STRATEGY_MANIFEST } from '../index';
import { testNodeProps, TestNodeProviders } from '../testSupport';

it('keeps folding specific to contract paper and shares deletion markers and colors', () => {
  const onFoldContext = vi.fn();
  const types = [
    'context.contract',
    'context.pre_contract',
    'context.domain',
  ] as const;
  const tree = (focusedContractId?: string) => (
    <TestNodeProviders
      viewMode="standard"
      interaction={{ onFoldContext, focusedContractId }}
    >
      {types.map((type) => {
        const { component: Strategy } = NODE_STRATEGY_MANIFEST[type];
        return (
          <Strategy
            key={type}
            {...testNodeProps(type)}
            type={type}
            data={{
              contextId: type,
              label: type,
              highlighted: false,
              dimmed: false,
              outOfScope: false,
              removals: { nodes: 1, edges: 2 },
            }}
          />
        );
      })}
    </TestNodeProviders>
  );
  const { rerender } = render(tree());
  const contract = within(
    screen.getByRole('group', { name: 'context.contract' }),
  );
  const fold = contract.getByRole('button', { name: /合约上下文角色化/ });
  expect(fold).toHaveAttribute('aria-expanded', 'true');
  fireEvent.click(fold);
  expect(onFoldContext).toHaveBeenCalledExactlyOnceWith(
    'context.contract',
    true,
  );
  expect(contract.getByText(/已删除 1 个对象 · 2 条关系/)).toBeVisible();
  expect(screen.getAllByRole('button')).toHaveLength(1);
  expect(
    screen.getByRole('group', { name: 'context.domain' }).getAttribute('style'),
  ).toContain('--color-domain-participant-border');
  rerender(tree('context.contract'));
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
