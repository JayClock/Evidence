import { indexDeliveryOccurrences } from '@evidence/acceptance-compiler';
import { createCatalogModel } from '@evidence/model-core/testing';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { chooseOption } from '@evidence/desktop-testing/select';
import {
  flowReviewPreview,
  forbiddenRoleDefense,
  reviewAcceptanceStep,
  reviewNegativeAcceptanceFlow,
} from '@evidence/desktop-testing/liveDelivery';
import type {
  CallReceipt,
  ChainSnapshot,
  ChainTarget,
} from '@evidence/desktop-contracts/chainDebug';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { acceptanceReceipts } from '../../model/acceptanceReceipts';
import {
  acceptanceCasesOf,
  resolveAcceptanceTarget,
  resolveDeliveryStepDebug,
} from '../../model/acceptanceCases';
import {
  contractRows,
  resolveContractTarget,
} from '../../model/contractBrowser';
import {
  DeliveryAcceptancePreview,
  type DeliveryAcceptanceCaseState,
} from './DeliveryAcceptancePreview';

const authorCase = flowReviewPreview().preview.negativeDefenses.refund![0]!;
const derivedCase = {
  ...forbiddenRoleDefense,
  occurrence: {
    ...forbiddenRoleDefense.occurrence,
    routeId: 'refund',
    path: '/refund',
  },
  sourceOccurrence: {
    flowId: 'late',
    occurrenceId: 'late#3',
    routeId: 'refund',
    method: 'POST' as const,
    path: '/refund',
  },
  derivation: {
    ...forbiddenRoleDefense.derivation,
    sourceFlowId: 'late',
    sourceStepRef: 'late#3',
  },
};
const compiled = (ref: string, path: string, status: number) => ({
  ref,
  method: 'POST' as const,
  path,
  status,
  navigation: { kind: 'entry' as const, path },
  inputs: { days: ref === 'late#1' ? 1 : 3 },
  assertions: {},
  captures: {},
});

function acceptanceFixture(): LiveDeliveryPreview {
  const analysis = flowReviewPreview();
  const [purchase, refund] = analysis.storyFlows;
  const callStack = [
    {
      parentStoryId: 'purchase',
      slotStepId: 'refund-slot',
      roleEntityRef: 'role.buyer',
    },
  ];
  const secondRefund = reviewAcceptanceStep(
    analysis,
    'late',
    'late#3',
    'refund',
    202,
  );
  const positive = {
    ...analysis,
    storyFlows: [
      {
        ...purchase!,
        steps: [
          ...purchase!.steps,
          {
            ...purchase!.steps[1]!,
            ref: 'purchase#missing',
            routeId: null,
            bindingError: '缺少接口绑定',
          },
        ],
      },
      {
        ...refund!,
        steps: refund!.steps.map((step) =>
          step.ref === 'late#3' ? { ...step, callStack } : step,
        ),
      },
    ],
    acceptanceFlows: [
      {
        id: 'purchase',
        steps: [
          reviewAcceptanceStep(
            analysis,
            'purchase',
            'purchase#ship',
            'ship',
            201,
          ),
        ],
      },
      {
        id: 'late',
        steps: [
          reviewAcceptanceStep(analysis, 'late', 'purchase#ship', 'ship', 201),
          {
            ...reviewAcceptanceStep(analysis, 'late', 'late#1', 'refund', 202),
            inputs: { days: 1 },
          },
          {
            ...secondRefund,
            provenance: { ...secondRefund.provenance!, callStack },
            inputs: { days: 3 },
          },
        ],
      },
    ],
  } satisfies LiveDeliveryPreview;
  return {
    ...positive,
    acceptanceFlows: [
      ...positive.acceptanceFlows,
      reviewNegativeAcceptanceFlow(positive, authorCase),
      reviewNegativeAcceptanceFlow(positive, derivedCase),
    ],
    preview: {
      ...analysis.preview,
      negativeDefenses: { refund: [authorCase, derivedCase] },
    },
  };
}

const receipt = (flow: string, name: string, status: number): CallReceipt => ({
  id: flow + '/1',
  flow,
  name,
  tier: 'happy',
  method: 'POST',
  url: 'http://stub.example/refund',
  status,
  expectedStatus: status,
  passed: true,
  skipped: false,
  errored: false,
  durationMs: 1,
  assertions: [],
  body: undefined,
  captures: {},
  navigation: [],
});

function snapshot(caseIds: string[]): ChainSnapshot {
  return {
    flowId: 'late',
    steps: [
      {
        ...compiled('late#3', '/refund', 202),
        routeId: 'refund',
        entityId: 'refund',
        url: 'http://stub.example/refund',
        dependencies: [],
        roleRef: 'role.buyer',
        allowedRoles: [],
        callback: false,
        variables: {},
        receipt: undefined,
        caseIds,
      },
    ],
    caseReceipts: {
      [derivedCase.id]: receipt(
        derivedCase.id,
        derivedCase.occurrence.occurrenceId,
        403,
      ),
    },
  };
}

it('filters by flow and case type, counts repeated invocations, and exposes compilation gaps', async () => {
  function Preview() {
    const [storyId, onSelectStory] = useState<string | null>(null);
    return (
      <DeliveryAcceptancePreview
        analysis={acceptanceFixture()}
        storyId={storyId}
        onSelectStory={onSelectStory}
        expanded
        onExpanded={() => undefined}
      />
    );
  }
  render(<Preview />);
  const cases = () => within(screen.getByRole('list', { name: '验收用例' }));
  expect(cases().getAllByText('POST /ship')).toHaveLength(2);
  expect(cases().getByText('缺少接口绑定')).toBeVisible();
  await chooseOption(
    screen.getByRole('combobox', { name: '验收流程' }),
    '采购履约',
  );
  expect(cases().getAllByText('POST /ship')).toHaveLength(1);
  fireEvent.click(screen.getByRole('radio', { name: '反例 · 0' }));
  expect(screen.getByText('没有符合筛选条件的验收用例。')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '重置用例筛选' }));
  expect(screen.getByRole('radio', { name: '全部 · 3' })).toBeChecked();
  fireEvent.click(screen.getByRole('radio', { name: '反例 · 0' }));
  await chooseOption(
    screen.getByRole('combobox', { name: '验收流程' }),
    '全部流程',
  );
  expect(cases().getAllByText('POST /ship')).toHaveLength(2);
  expect(cases().getByRole('heading', { name: '采购履约' })).toBeVisible();
  fireEvent.click(screen.getByRole('radio', { name: '反例 · 2' }));
  await chooseOption(
    screen.getByRole('combobox', { name: '验收流程' }),
    '采购履约',
  );
  expect(cases().getAllByText('POST /ship')).toHaveLength(1);
  expect(screen.getByRole('status')).toHaveTextContent('已显示全部用例');
});

it('finds domain lifecycle cases by Chinese title without exposing a generated flow ID as the name', async () => {
  const analysis = acceptanceFixture();
  const document = createCatalogModel();
  function Preview() {
    const [storyId, onSelectStory] = useState<string | null>(null);
    return (
      <DeliveryAcceptancePreview
        analysis={analysis}
        document={document}
        storyId={storyId}
        onSelectStory={onSelectStory}
        expanded
        onExpanded={vi.fn()}
      />
    );
  }
  render(<Preview />);
  const search = screen.getByRole('searchbox', { name: '搜索验收流程' });
  fireEvent.change(search, { target: { value: '出版' } });
  const trigger = screen.getByRole('combobox', { name: '验收流程' });
  await chooseOption(trigger, '出版');
  expect(trigger).toHaveTextContent('出版');
  expect(screen.getByRole('list', { name: '验收用例' })).toHaveTextContent(
    '第 2 步',
  );
  expect(screen.getByText(/3 个业务步骤 · 0 条已编译 HTTP 请求/)).toBeVisible();
});

it('keeps negative execution flows out of positive enumeration', () => {
  const analysis = acceptanceFixture();
  const positive = acceptanceCasesOf(analysis, {
    storyId: null,
    filter: 'positive',
  });
  const negative = acceptanceCasesOf(analysis, {
    storyId: null,
    filter: 'negative',
  });

  expect(positive.flows.map(({ id }) => id)).not.toEqual(
    expect.arrayContaining([authorCase.id, derivedCase.id]),
  );
  expect(positive.cases.every(({ type }) => type === 'positive')).toBe(true);
  expect(
    acceptanceCasesOf(analysis, {
      storyId: authorCase.id,
      filter: 'positive',
    }).cases,
  ).toEqual([]);
  expect(negative.cases.map(({ selection }) => selection.caseId)).toEqual(
    expect.arrayContaining([authorCase.id, derivedCase.id]),
  );
  expect(
    resolveAcceptanceTarget(
      analysis,
      { routeId: 'refund', caseId: derivedCase.id },
      acceptanceReceipts(snapshot([derivedCase.id])),
    ),
  ).toMatchObject({
    target: { intent: { mode: 'negative', stepRef: 'late#3' } },
  });
});

it('opens a counterexample next to its own step without first selecting the row', () => {
  const debug = vi.fn();
  render(
    <DeliveryAcceptancePreview
      analysis={acceptanceFixture()}
      storyId="late"
      expanded
      onExpanded={vi.fn()}
      onDebugStep={debug}
    />,
  );
  const list = within(screen.getByRole('list', { name: '验收用例' }));
  const rows = list.getAllByRole('listitem');
  const row = list
    .getByRole('button', { name: /规则反例.*退款时效已过/, pressed: false })
    .closest('li')!;
  const previous = rows[rows.indexOf(row) - 1]!;
  expect(
    within(previous).getByRole('button', { name: /正向 · 第 3 步/ }),
  ).toBeVisible();
  expect(debug).not.toHaveBeenCalled();
  fireEvent.click(within(row).getByRole('button', { name: /^打开联调/ }));
  expect(debug).toHaveBeenCalledExactlyOnceWith('late', {
    mode: 'negative',
    stepRef: 'late#1',
    sequence: 3,
    routeId: 'refund',
    caseId: authorCase.id,
  });
  expect(within(row).getByRole('button', { pressed: true })).toBeVisible();
});

it('preserves the exact case and expanded evidence across remount and rejects a removed case', () => {
  const initial: DeliveryAcceptanceCaseState = {
    filter: 'negative',
    selection: { storyId: 'late', stepRef: 'late#1', caseId: authorCase.id },
    expanded: true,
  };
  const onDebugStep = vi.fn();
  const analysis = acceptanceFixture();
  const show = (state: DeliveryAcceptanceCaseState, current = analysis) => (
    <DeliveryAcceptancePreview
      analysis={current}
      storyId="late"
      expanded
      onExpanded={() => undefined}
      caseState={state}
      onDebugStep={onDebugStep}
    />
  );
  const first = render(show(initial));
  expect(screen.getByLabelText('预期 ProblemDetails')).toHaveTextContent(
    'REFUND_CLOSED',
  );
  first.unmount();
  const second = render(show(initial));
  expect(screen.getByLabelText('预期 ProblemDetails')).toHaveTextContent(
    'REFUND_CLOSED',
  );
  expect(onDebugStep).toHaveBeenCalledTimes(0);
  fireEvent.click(screen.getByRole('button', { name: '打开联调' }));
  expect(onDebugStep).toHaveBeenCalledExactlyOnceWith('late', {
    mode: 'negative',
    stepRef: 'late#1',
    sequence: 3,
    routeId: 'refund',
    caseId: authorCase.id,
  });
  second.rerender(
    show(initial, {
      ...analysis,
      preview: {
        ...analysis.preview,
        negativeDefenses: { refund: [derivedCase] },
      },
    }),
  );
  expect(screen.getByText('所选验收用例已失效，请重新选择。')).toBeVisible();
  expect(screen.queryByRole('button', { name: '打开联调' })).toBeNull();
  expect(onDebugStep).toHaveBeenCalledTimes(1);
});

it('uses assertion outcomes for the current negative receipt and checks runtime ownership', () => {
  const analysis = acceptanceFixture();
  const onDebugStep = vi.fn();
  const show = (
    chainSnapshot?: ChainSnapshot,
    stale = false,
    target?: ChainTarget,
  ) => (
    <DeliveryAcceptancePreview
      analysis={analysis}
      storyId="late"
      expanded
      onExpanded={() => undefined}
      caseState={{
        filter: 'negative',
        selection: {
          storyId: 'late',
          stepRef: 'late#3',
          caseId: derivedCase.id,
        },
      }}
      acceptanceReceipts={acceptanceReceipts(chainSnapshot, target)}
      stale={stale}
      onDebugStep={onDebugStep}
    />
  );
  const { rerender } = render(show(snapshot([derivedCase.id])));
  const result = () => screen.getByRole('region', { name: '执行回执' });
  expect(result()).toHaveTextContent('通过 · HTTP 403');
  const target = {
    mode: 'backend',
    baseUrl: 'http://service.example',
  } as const;
  rerender(show(snapshot([derivedCase.id]), false, target));
  expect(result()).toHaveTextContent('服务实测回执 · 通过 · HTTP 403');
  const contextId = analysis.reviewRoutes.find(
    ({ id }) => id === 'refund',
  )!.contextRef!;
  rerender(
    show(snapshot([derivedCase.id]), false, {
      ...target,
      stubMap: { [contextId]: null },
    }),
  );
  expect(result()).toHaveTextContent('本地模拟回执 · 通过 · HTTP 403');
  const upstream = snapshot([derivedCase.id]);
  upstream.caseReceipts[derivedCase.id] = {
    ...upstream.caseReceipts[derivedCase.id]!,
    name: 'prerequisite',
    status: undefined,
    passed: false,
    resultUnknown: true,
  };
  rerender(show(upstream, false, target));
  expect(result()).toHaveTextContent('反例前置请求 · 结果未知');
  fireEvent.click(screen.getByRole('button', { name: '打开联调' }));
  expect(onDebugStep).toHaveBeenCalledExactlyOnceWith('late', {
    mode: 'negative',
    stepRef: 'late#3',
    sequence: 4,
    routeId: 'refund',
    caseId: derivedCase.id,
  });
  rerender(show(snapshot([authorCase.id])));
  expect(result()).toHaveTextContent('无当前回执');
  expect(screen.queryByRole('button', { name: '打开联调' })).toBeNull();
  rerender(show({ ...snapshot([derivedCase.id]), flowId: 'another-flow' }));
  expect(result()).toHaveTextContent('未运行');
  rerender(show(snapshot([derivedCase.id]), true));
  expect(result()).toHaveTextContent('未运行');
  expect(screen.queryByRole('button', { name: '打开联调' })).toBeNull();
  rerender(show());
  expect(result()).toHaveTextContent('未运行');
  expect(onDebugStep).toHaveBeenCalledTimes(1);
});

it('resolves expanded rows and compiled occurrences without choosing by route, author ref, or sequence', () => {
  const analysis = JSON.parse(
    JSON.stringify(acceptanceFixture()),
  ) as LiveDeliveryPreview;
  const rows = contractRows(
    analysis,
    'stories',
    indexDeliveryOccurrences(analysis),
  );
  expect(resolveContractTarget(rows, { routeId: 'refund' })).toEqual({
    status: 'ambiguous',
  });
  expect(resolveContractTarget(rows, { stepRef: 'purchase#ship' })).toEqual({
    status: 'ambiguous',
  });
  expect(
    resolveContractTarget(rows, {
      storyId: 'late',
      stepRef: 'late#renamed',
      sequence: 3,
    }),
  ).toEqual({ status: 'missing' });
  for (const [stepRef, sequence] of [
    ['late#1', 3],
    ['late#3', 4],
  ] as const) {
    const target = { routeId: 'refund', storyId: 'late', stepRef };
    expect(resolveContractTarget(rows, { ...target, sequence })).toMatchObject({
      status: 'found',
      row: { target },
    });
    expect(resolveAcceptanceTarget(analysis, target)).toMatchObject({
      target: { intent: { stepRef, sequence } },
    });
  }
  const target = { routeId: 'refund', storyId: 'late', stepRef: 'late#1' };
  const row = rows.find(
    ({ target: row }) =>
      row.storyId === target.storyId && row.stepRef === target.stepRef,
  )!;
  expect(
    resolveContractTarget(
      [...rows, { ...row, target: { ...row.target, sequence: 99 } }],
      { ...target, sequence: 3 },
    ).status,
  ).toBe('ambiguous');
  const late = analysis.acceptanceFlows!.find(({ id }) => id === 'late')!;
  const step = late.steps.find(({ ref }) => ref === target.stepRef)!;
  const withSteps = (steps: typeof late.steps) => ({
    ...analysis,
    acceptanceFlows: [{ ...late, steps }],
  });
  expect(
    resolveAcceptanceTarget(withSteps([step, step]), target).unavailableReason,
  ).toMatch(/多个/);
  expect(
    resolveAcceptanceTarget(
      withSteps([
        { ...step, occurrence: { ...step.occurrence!, routeId: 'wrong' } },
      ]),
      target,
    ).target,
  ).toBeUndefined();
  expect(
    resolveAcceptanceTarget(analysis, { ...target, caseId: derivedCase.id })
      .target,
  ).toBeUndefined();
  expect(
    resolveAcceptanceTarget(analysis, { ...target, caseId: authorCase.id })
      .target?.intent,
  ).toMatchObject({
    mode: 'negative',
    stepRef: target.stepRef,
    caseId: authorCase.id,
  });
  expect(
    resolveAcceptanceTarget(
      {
        ...analysis,
        storyFlows: analysis.storyFlows.map((flow) => ({
          ...flow,
          template: true,
        })),
      },
      target,
    ).target,
  ).toBeUndefined();
});

it('opens the same exact negative target as the acceptance list and rejects old revisions and wrong sources', () => {
  const analysis = acceptanceFixture();
  const { revision } = analysis;
  const selection = {
    mode: 'negative',
    stepRef: 'late#3',
    caseId: derivedCase.id,
  } as const;
  const expected = resolveAcceptanceTarget(analysis, {
    storyId: 'late',
    stepRef: selection.stepRef,
    routeId: 'refund',
    caseId: selection.caseId,
  }).target?.intent;
  expect(expected).toMatchObject({ stepRef: 'late#3', sequence: 4 });
  expect(
    resolveDeliveryStepDebug(analysis, revision, 'late', selection)?.intent,
  ).toEqual(expected);
  expect(
    resolveDeliveryStepDebug(analysis, revision, 'late', {
      ...selection,
      stepRef: 'late#1',
    }),
  ).toBeUndefined();
  expect(
    resolveDeliveryStepDebug(analysis, revision, 'purchase', selection),
  ).toBeUndefined();
  expect(
    resolveDeliveryStepDebug(analysis, revision, 'late', {
      ...selection,
      routeId: 'ship',
    }),
  ).toBeUndefined();
  expect(
    resolveDeliveryStepDebug(analysis, revision + 1, 'late', selection),
  ).toBeUndefined();

  const reordered = {
    ...analysis,
    revision: revision + 1,
    storyFlows: analysis.storyFlows.map((flow) =>
      flow.storyId === 'late'
        ? {
            ...flow,
            steps: flow.steps
              .map((step) =>
                step.ref === 'late#3'
                  ? { ...step, sequence: 3 }
                  : step.ref === 'late#1'
                    ? { ...step, sequence: 4 }
                    : step,
              )
              .toSorted((left, right) => left.sequence - right.sequence),
          }
        : flow,
    ),
  };
  expect(
    resolveDeliveryStepDebug(reordered, reordered.revision, 'late', selection)
      ?.intent,
  ).toMatchObject({ stepRef: 'late#3', sequence: 3 });
  expect(
    resolveDeliveryStepDebug(reordered, reordered.revision, 'late', {
      ...selection,
      sequence: 4,
    }),
  ).toBeUndefined();
});

it('does not bind a wrong negative source occurrence in either browse or execution', () => {
  const analysis = acceptanceFixture();
  const changedCase = {
    ...derivedCase,
    sourceOccurrence: {
      ...derivedCase.sourceOccurrence,
      occurrenceId: 'late#1',
    },
  };
  const tampered = {
    ...analysis,
    preview: {
      ...analysis.preview,
      negativeDefenses: { refund: [changedCase] },
    },
  };
  const exact = contractRows(
    analysis,
    'negative',
    indexDeliveryOccurrences(analysis),
  ).find(({ target }) => target.caseId === derivedCase.id);
  expect(exact?.call?.location).toMatchObject({
    flowId: 'late',
    stepKey: 'late#3',
  });
  const target = { routeId: 'refund', caseId: derivedCase.id };
  const index = indexDeliveryOccurrences(tampered);
  const row = resolveContractTarget(
    contractRows(tampered, 'negative', index),
    target,
  );
  expect(row.status).toBe('found');
  expect(row.status === 'found' && row.row.call).toBeUndefined();
  expect(resolveAcceptanceTarget(tampered, target)).toEqual({
    unavailableReason: '反例缺少可验证的来源步骤。',
  });
  expect(
    resolveDeliveryStepDebug(tampered, tampered.revision, 'late', {
      mode: 'negative',
      stepRef: 'late#3',
      caseId: derivedCase.id,
    }),
  ).toBeUndefined();
});

it.each([
  {
    author: 'the other occurrence of the same route',
    provenance: { stepRef: '1' },
  },
  { author: 'a different call stack', provenance: { callStack: [] } },
])('rejects a negative execution with $author', ({ provenance }) => {
  const analysis = acceptanceFixture();
  const selection = { routeId: 'refund', caseId: derivedCase.id };
  const tampered: LiveDeliveryPreview = {
    ...analysis,
    acceptanceFlows: analysis.acceptanceFlows!.map((flow) =>
      flow.id === derivedCase.id
        ? {
            ...flow,
            steps: flow.steps.map((step) => ({
              ...step,
              provenance: { ...step.provenance!, ...provenance },
            })),
          }
        : flow,
    ),
  };
  const index = indexDeliveryOccurrences(tampered);
  const row = resolveContractTarget(
    contractRows(tampered, 'negative', index),
    selection,
  );
  expect(row).toMatchObject({ status: 'found', row: { call: undefined } });
  expect(
    resolveAcceptanceTarget(
      tampered,
      selection,
      acceptanceReceipts(snapshot([derivedCase.id])),
    ),
  ).toEqual({ unavailableReason: '反例缺少可验证的执行步骤。' });
});

it('checks the independent negative execution occurrence before resolving an intent or receipt', () => {
  const analysis = acceptanceFixture();
  const selection = { routeId: 'refund', caseId: derivedCase.id };
  const receipts = acceptanceReceipts(snapshot([derivedCase.id]));
  const resolve = (current: LiveDeliveryPreview) =>
    resolveAcceptanceTarget(current, selection, receipts);
  expect(resolve(analysis)).toMatchObject({
    target: { intent: { mode: 'negative', stepRef: 'late#3' } },
    receipt: { status: 403 },
  });

  for (const occurrenceId of ['late#1', '']) {
    expect(
      resolve({
        ...analysis,
        preview: {
          ...analysis.preview,
          negativeDefenses: {
            refund: [
              {
                ...derivedCase,
                occurrence: { ...derivedCase.occurrence, occurrenceId },
              },
            ],
          },
        },
      }),
    ).toEqual({ unavailableReason: '反例缺少可验证的执行步骤。' });
  }

  expect(
    resolve({
      ...analysis,
      acceptanceFlows: analysis.acceptanceFlows!.filter(
        ({ id }) => id !== derivedCase.id,
      ),
    }),
  ).toEqual({ unavailableReason: '反例缺少可验证的执行步骤。' });
  expect(
    resolve({
      ...analysis,
      acceptanceFlows: analysis.acceptanceFlows!.map((flow) =>
        flow.id === derivedCase.id
          ? { ...flow, steps: [...flow.steps, ...flow.steps] }
          : flow,
      ),
    }),
  ).toEqual({ unavailableReason: '验收目标存在多个匹配项，请重新选择。' });
});

it('keeps a standalone compiled request read-only until an exact domain binding is available', () => {
  const preview = acceptanceFixture();
  const ref = 'domain#refund';
  const analysis: LiveDeliveryPreview = {
    ...preview,
    acceptanceFlows: [
      {
        id: 'domain',
        steps: [
          {
            ...reviewAcceptanceStep(preview, 'domain', ref, 'refund', 202),
            provenance: {
              kind: 'aggregate',
              storyId: 'domain',
              stepRef: 'refund',
            },
          },
        ],
      },
    ],
  };
  const debug = vi.fn();
  const show = (
    domainSteps?: readonly { ref: string; routeId: string; sequence: number }[],
  ) => (
    <DeliveryAcceptancePreview
      analysis={analysis}
      storyId="domain"
      standaloneTitle="领域验收"
      domainSteps={domainSteps}
      onExpanded={vi.fn()}
      onDebugStep={debug}
    />
  );
  const { rerender } = render(show());
  expect(screen.getByText('POST /refund')).toBeVisible();
  expect(screen.queryByRole('button', { name: '打开联调' })).toBeNull();
  rerender(show([{ ref, routeId: 'ship', sequence: 1 }]));
  expect(screen.queryByRole('button', { name: '打开联调' })).toBeNull();
  rerender(
    show([
      { ref, routeId: 'refund', sequence: 1 },
      { ref, routeId: 'refund', sequence: 2 },
    ]),
  );
  expect(screen.queryByRole('button', { name: '打开联调' })).toBeNull();
  rerender(show([{ ref, routeId: 'refund', sequence: 1 }]));
  fireEvent.click(screen.getByRole('button', { name: '打开联调' }));
  expect(debug).toHaveBeenCalledExactlyOnceWith('domain', {
    mode: 'positive',
    stepRef: ref,
    sequence: 1,
    routeId: 'refund',
  });
});

it('keeps a compiled read-only snippet out of debug even with a matching route binding', () => {
  const preview = acceptanceFixture();
  const ref = 'readonly#inspect';
  const analysis: LiveDeliveryPreview = {
    ...preview,
    acceptanceFlows: [
      {
        id: 'readonly',
        steps: [
          {
            ...reviewAcceptanceStep(preview, 'readonly', ref, 'read-ship', 200),
            provenance: {
              kind: 'read',
              storyId: 'readonly',
              stepRef: 'inspect',
            },
          },
        ],
      },
    ],
  };
  const { cases } = acceptanceCasesOf(analysis, {
    storyId: 'readonly',
    filter: 'all',
    domainSteps: [{ ref, routeId: 'read-ship', sequence: 1 }],
  });
  expect(cases[0]).toMatchObject({
    expectedStatus: 200,
    unavailableReason: '此验收请求仅供查阅。',
  });
  expect(cases[0]?.target).toBeUndefined();
});

it('extracts only bound receipt outcomes and routing information from the current session', () => {
  const current = snapshot([derivedCase.id]);
  const request = current.steps[0]!;
  const result = acceptanceReceipts({
    ...current,
    steps: [
      {
        ...request,
        receipt: {
          ...receipt('late', request.ref, 202),
          body: { private: 'response' },
        },
      },
    ],
    caseReceipts: {
      ...current.caseReceipts,
      [authorCase.id]: receipt('wrong-flow', 'reject', 409),
    },
  });
  expect(result).toEqual({
    flowId: 'late',
    steps: [
      {
        ref: request.ref,
        routeId: 'refund',
        method: 'POST',
        path: '/refund',
        caseIds: [derivedCase.id],
        receipt: { passed: true, skipped: false, status: 202 },
      },
    ],
    caseReceipts: new Map([
      [
        derivedCase.id,
        {
          passed: true,
          skipped: false,
          status: 403,
          requestRef: derivedCase.occurrence.occurrenceId,
        },
      ],
    ]),
  });
  expect(result?.steps[0]?.caseIds).not.toBe(request.caseIds);
  expect(acceptanceReceipts(undefined)).toBeNull();
});
