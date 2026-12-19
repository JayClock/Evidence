import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { CallReceipt } from '@evidence/desktop-contracts/chainDebug';
import type { RouteNegativeCase } from '@evidence/desktop-contracts/delivery';
import { forbiddenRoleDefense } from '@evidence/desktop-testing/liveDelivery';
import { NegativeCasesTable } from './NegativeCasesTable';

const derived = forbiddenRoleDefense;
const missing = { ...derived, id: 'missing', status: 404, title: '找不到资源' };
const rule: RouteNegativeCase = {
  ...derived,
  origin: 'rule_counterexample',
  id: 'counterexample',
  status: 422,
  title: '数量越界',
  counterexample: {
    sourceFlowId: 'purchase',
    sourceStepRef: 'purchase#ship',
    ruleRef: 'rule.quantity',
    counterexampleId: 'counterexample',
    title: '数量越界',
  },
};
const cases = [derived, missing, rule];

function Runner() {
  const [receipts, setReceipts] = useState<Record<string, CallReceipt>>({});
  return (
    <NegativeCasesTable
      cases={cases}
      receipts={receipts}
      busy={false}
      onRun={(ids, onResult) => {
        for (const id of ids) {
          const item = cases.find((candidate) => candidate.id === id)!;
          const receipt: CallReceipt = {
            id,
            flow: id,
            name: item.title,
            tier:
              item.origin === 'derived'
                ? 'derived_negative'
                : 'rule_counterexample',
            method: 'POST',
            url: 'http://stub.evidence.invalid/ship',
            passed: id === derived.id,
            expectedStatus: item.status,
            status: id === derived.id ? item.status : 500,
            skipped: false,
            errored: false,
            durationMs: 2,
            assertions: [],
            captures: {},
            navigation: [],
            body: {},
          };
          setReceipts((previous) => ({ ...previous, [id]: receipt }));
          onResult(id, receipt);
        }
      }}
      renderReceipt={(receipt) => <p>回执：{receipt.name}</p>}
    />
  );
}

it('counts outcomes and opens only the first failing receipt in a batch', () => {
  render(<Runner />);
  const statistics = screen.getByRole('status', { name: '负向用例统计' });
  expect(statistics).toHaveTextContent('未跑 3');
  fireEvent.click(screen.getByRole('button', { name: /运行全部/ }));
  expect(statistics).toHaveTextContent('通过 1');
  expect(statistics).toHaveTextContent('失败 2');
  expect(statistics).toHaveTextContent('未跑 0');
  expect(screen.getByText('回执：找不到资源')).toBeVisible();
  expect(screen.queryByText('回执：数量越界')).toBeNull();
  expect(screen.queryByText(`回执：${derived.title}`)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^找不到资源/ }));
  expect(screen.queryByText('回执：找不到资源')).toBeNull();
  fireEvent.click(
    screen.getByRole('button', { name: new RegExp(`^${derived.title}`) }),
  );
  expect(screen.getByText(`回执：${derived.title}`)).toBeVisible();
});

it('filters by outcome and origin and opens a single failure', () => {
  render(<Runner />);
  fireEvent.click(screen.getByRole('radio', { name: '仅失败' }));
  expect(screen.getByText('没有匹配的负向用例。')).toBeVisible();
  fireEvent.click(screen.getByRole('radio', { name: '规则反例' }));
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: '运行：数量越界' }));
  expect(screen.getByText('回执：数量越界')).toBeVisible();
  fireEvent.click(screen.getByRole('radio', { name: '自动派生' }));
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.queryByText('回执：数量越界')).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: '仅失败' }));
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(screen.getByText('回执：数量越界')).toBeVisible();
});
