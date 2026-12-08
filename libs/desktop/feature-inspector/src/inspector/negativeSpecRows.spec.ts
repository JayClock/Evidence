import type { RouteNegativeCase } from '@evidence-poc/desktop-contracts/delivery';
import { forbiddenRoleDefense } from '@evidence-poc/desktop-testing/liveDelivery';
import { expect, it } from 'vitest';
import { buildNegativeSpecRows } from './negativeSpecRows';

const forbidden = { ...forbiddenRoleDefense, origin: 'derived' } as const;

function counterexample({
  id,
  title,
  ...fields
}: Omit<
  Extract<RouteNegativeCase, { origin: 'rule_counterexample' }>,
  'origin' | 'counterexample' | 'actingRoleLabel' | 'reusedSteps'
>): RouteNegativeCase {
  return {
    ...fields,
    id,
    title,
    origin: 'rule_counterexample',
    counterexample: {
      counterexampleId: id,
      title,
      ruleRef: 'rule.fulfill',
      sourceFlowId: 'purchase',
      sourceStepRef: 'purchase#ship',
    },
    actingRoleLabel: '',
    reusedSteps: [],
  };
}

it('shows the simulated and allowed roles and the outcome, not the error code or status', () => {
  const rows = buildNegativeSpecRows(forbidden, undefined, ['采购方']);
  expect(rows).toContainEqual({
    label: '调用身份',
    field: 'X-Acting-Role',
    value: '访客',
    note: '契约仅允许：采购方',
  });
  expect(rows).toContainEqual({
    label: '拒收结果',
    value: '拒绝调用，不执行写入',
  });
  expect(JSON.stringify(rows)).not.toMatch(/403|role\.forbidden/);
});

it.each([
  ['input.missing_required', {}, '(已移除)', '契约要求必填'],
  ['input.forbidden_field', { amount: 1 }, '1', '禁止客户端传入服务端字段'],
] as const)(
  'uses the %s derivation without needing a positive request',
  (rule, requestBody, value, note) => {
    const rows = buildNegativeSpecRows({
      ...forbidden,
      status: 422,
      derivation: {
        ...forbidden.derivation,
        rule,
        distinguishingKey: 'amount',
      },
      requestBody,
    });
    expect(rows).toContainEqual({
      label: '入参变异',
      field: 'amount',
      value,
      note,
    });
  },
);

it('only lists changed fields and extracts response details without repeating the code', () => {
  const item = counterexample({
    id: 'over-limit',
    status: 422,
    title: '数量越界',
    responseBody: { code: 'input.invalid' },
    requestBody: { quantity: 120, item: { b: 2, a: 1 } },
    assertions: {
      '$.code': 'input.invalid',
      '$["field"]': 'quantity',
      '$.missing': ['reason'],
    },
  });
  const rows = buildNegativeSpecRows(item, {
    quantity: 100,
    reason: 'ok',
    item: { a: 1, b: 2 },
  });
  expect(rows).toEqual([
    { label: '入参变异', field: 'quantity', value: '120', note: '正例：100' },
    { label: '入参变异', field: 'reason', value: '(已移除)', note: '正例：ok' },
    { label: '拒收结果', field: 'field', value: 'quantity' },
    { label: '拒收结果', field: 'missing', value: 'reason' },
  ]);
});

it('shows state preconditions and inline result details for conflicts', () => {
  const rows = buildNegativeSpecRows({
    ...forbidden,
    status: 409,
    derivation: { ...forbidden.derivation, rule: 'state.duplicate_singleton' },
    responseBody: { code: 'state.conflict' },
  });
  expect(rows).toContainEqual({
    label: '前置状态',
    value: '同一业务请求已提交',
  });
  const authored = buildNegativeSpecRows(
    counterexample({
      id: 'already-fulfilled',
      status: 409,
      title: '重复生成结算凭证',
      requestBody: {},
      responseBody: { code: 'state.conflict' },
      assertions: { '$.details.current_state': 'fulfilled' },
    }),
  );
  expect(authored).toEqual([
    { label: '拒收结果', field: 'current_state', value: 'fulfilled' },
  ]);
  expect(JSON.stringify([...rows, ...authored])).not.toMatch(
    /409|state\.conflict/,
  );
});
