import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { installDesktopApi } from '@evidence/desktop-testing/desktopApi';
import { chooseOption } from '@evidence/desktop-testing/select';
import type { BusinessCounterexample } from '@evidence/desktop-contracts/story';
import { BusinessRegressionSet } from './BusinessRegressionSet';
import { SaveBusinessCounterexample } from './SaveBusinessCounterexample';

it('saves input and a user-selected refusal separately, then shows refusal and execution error on current-model runs', async () => {
  const api = installDesktopApi().story;
  const source = {
    kind: 'what_if',
    flowId: 'delivery',
    flowTitle: '签收流程',
    stepRef: 'delivery#request',
    entityRef: 'delivery-request',
    entityLabel: '交付请求',
    category: 'late_confirmation',
    triggerId: 'late',
    label: '迟到确认',
    summary: '到期后提交确认',
  } as const;
  const input = { confirmedAt: '2026-09-27T11:00:00Z' };
  const refusal = {
    kind: 'rejection',
    entityRef: 'receipt',
    ruleId: 'on-time',
  } as const;
  let saved: BusinessCounterexample | undefined;
  vi.spyOn(api, 'counterexamples').mockImplementation(async () =>
    saved ? [saved] : [],
  );
  const save = vi
    .spyOn(api, 'saveCounterexample')
    .mockRejectedValueOnce(new Error('写入失败'))
    .mockImplementation(async ({ name, expected }) => {
      saved = { id: 'case-id', name, expected, input, source };
      return saved;
    });
  const run = vi
    .spyOn(api, 'runCounterexamples')
    .mockResolvedValueOnce([
      { id: 'case-id', verdict: 'matched', actual: refusal },
    ])
    .mockResolvedValueOnce([
      {
        id: 'case-id',
        verdict: 'execution_failed',
        stage: 'rule',
        message: '除数为零',
      },
    ]);
  const trigger = {
    id: source.triggerId,
    category: source.category,
    label: source.label,
    triggerSummary: source.summary,
    expectedItems: [],
    hypothesis: input,
  };
  const client = new QueryClient();
  const workspace = { api, rootPath: '/workspace', revision: 4 };
  render(
    <QueryClientProvider client={client}>
      <SaveBusinessCounterexample
        {...workspace}
        flowId={source.flowId}
        flowTitle={source.flowTitle}
        stepRef={source.stepRef}
        entityLabel={source.entityLabel}
        trigger={trigger}
        evaluation={{
          trigger,
          breached: false,
          ruleOutcomes: [],
          attempts: [
            {
              entityRef: refusal.entityRef,
              entityLabel: '交付确认',
              ok: false,
              status: 422,
              rejectionRuleId: refusal.ruleId,
            },
          ],
        }}
      />
      <BusinessRegressionSet {...workspace} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByText('保存业务反例'));
  expect(screen.getByText(/确认时点 · 2026-09-27/)).toBeVisible();
  expect(screen.getByText('来源 · What-If 推演')).toBeVisible();
  const submit = screen.getByRole('button', { name: '保存到业务回归集' });
  expect(submit).toBeDisabled();
  chooseOption(screen.getByRole('combobox', { name: '预期业务结果' }), /拒收/);
  const name = screen.getByRole('textbox', { name: '反例名称' });
  fireEvent.change(name, { target: { value: '确认超过时限' } });
  fireEvent.click(submit);
  expect(await screen.findByRole('alert')).toHaveTextContent('写入失败');
  expect(name).toHaveValue('确认超过时限');
  fireEvent.click(
    screen.getByRole('button', { name: '保存业务反例', expanded: true }),
  );
  fireEvent.click(
    screen.getByRole('button', { name: '保存业务反例', expanded: false }),
  );
  expect(screen.getByRole('textbox', { name: '反例名称' })).toHaveValue(
    '确认超过时限',
  );
  fireEvent.click(screen.getByRole('button', { name: '重试保存' }));
  expect(await screen.findByText('已保存到业务回归集。')).toBeVisible();
  expect(save).toHaveBeenLastCalledWith(
    expect.objectContaining({
      name: '确认超过时限',
      revision: 4,
      expected: refusal,
      stepRef: source.stepRef,
    }),
  );
  const row = await screen.findByRole('button', {
    name: /确认超过时限 · 待复测/,
  });
  fireEvent.click(row);
  expect(screen.getByText('预期 · 规则 on-time 拒收 receipt')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '用当前模型复测全部' }));
  expect(await screen.findByText('判定 · 拒收符合预期')).toBeVisible();
  expect(run).toHaveBeenNthCalledWith(1, {
    rootPath: '/workspace',
    revision: 4,
    id: undefined,
  });
  fireEvent.click(screen.getByRole('button', { name: '复测 确认超过时限' }));
  expect(await screen.findByText('判定 · 规则执行失败')).toBeVisible();
  expect(screen.getByText('除数为零')).toBeVisible();
  expect(run).toHaveBeenNthCalledWith(2, {
    rootPath: '/workspace',
    revision: 4,
    id: 'case-id',
  });
});

it('retries a failed read and reruns only the failed counterexample', async () => {
  const api = installDesktopApi().story;
  const expected = { kind: 'result', value: 'breached' } as const;
  vi.spyOn(api, 'counterexamples')
    .mockRejectedValueOnce(new Error('读取中断'))
    .mockResolvedValue([
      {
        id: 'late',
        name: '超时',
        expected,
        input: {},
        source: {
          kind: 'what_if',
          flowId: 'delivery',
          flowTitle: '签收流程',
          stepRef: 'delivery#request',
          entityRef: 'delivery-request',
          entityLabel: '交付请求',
          category: 'late_confirmation',
          triggerId: 'late',
          label: '迟到确认',
          summary: '到期后提交确认',
        },
      },
    ]);
  const run = vi
    .spyOn(api, 'runCounterexamples')
    .mockRejectedValueOnce(new Error('复测中断'))
    .mockResolvedValueOnce([
      { id: 'late', verdict: 'matched', actual: expected },
    ]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BusinessRegressionSet api={api} rootPath="/workspace" revision={4} />
    </QueryClientProvider>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('读取中断');
  fireEvent.click(screen.getByRole('button', { name: '重试读取' }));
  fireEvent.click(await screen.findByRole('button', { name: /超时 · 待复测/ }));
  fireEvent.click(screen.getByRole('button', { name: '复测 超时' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('复测中断');
  fireEvent.click(screen.getByRole('button', { name: '重新复测' }));
  expect(await screen.findByText('判定 · 符合预期')).toBeVisible();
  expect(run).toHaveBeenLastCalledWith({
    rootPath: '/workspace',
    revision: 4,
    id: 'late',
  });
});
