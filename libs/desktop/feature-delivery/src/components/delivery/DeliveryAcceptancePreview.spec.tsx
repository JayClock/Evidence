import { fireEvent, render, screen, within } from '@testing-library/react';
import { chooseOption } from '@evidence/desktop-testing/select';
import {
  flowReviewPreview,
  forbiddenRoleDefense,
} from '@evidence/desktop-testing/liveDelivery';
import type {
  CallReceipt,
  ChainSnapshot,
} from '@evidence/desktop-contracts/chainDebug';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { acceptanceReceipts } from '../../model/acceptanceReceipts';
import {
  DeliveryAcceptancePreview,
  type DeliveryAcceptanceCaseState,
} from './DeliveryAcceptancePreview';

const authorCase = flowReviewPreview().preview.negativeDefenses.refund![0]!;
const derivedCase = {
  ...forbiddenRoleDefense,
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
  return {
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
      refund!,
    ],
    acceptanceFlows: [
      { id: 'purchase', steps: [compiled('purchase#ship', '/ship', 201)] },
      {
        id: 'late',
        steps: [
          compiled('purchase#ship', '/ship', 201),
          compiled('late#1', '/refund', 202),
          compiled('late#3', '/refund', 202),
        ],
      },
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
    caseReceipts: { [derivedCase.id]: receipt(derivedCase.id, 'reject', 403) },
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
  const show = (chainSnapshot?: ChainSnapshot, stale = false) => (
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
      acceptanceReceipts={acceptanceReceipts(chainSnapshot)}
      stale={stale}
      onDebugStep={onDebugStep}
    />
  );
  const { rerender } = render(show(snapshot([derivedCase.id])));
  const result = () => screen.getByRole('region', { name: '本次联调' });
  expect(result()).toHaveTextContent('通过 · HTTP 403');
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

it('keeps a standalone compiled request read-only until an exact domain binding is available', () => {
  const preview = acceptanceFixture();
  const ref = 'domain#refund';
  const analysis: LiveDeliveryPreview = {
    ...preview,
    acceptanceFlows: [{ id: 'domain', steps: [compiled(ref, '/refund', 202)] }],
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
  rerender(show([{ ref, routeId: 'refund', sequence: 1 }]));
  fireEvent.click(screen.getByRole('button', { name: '打开联调' }));
  expect(debug).toHaveBeenCalledExactlyOnceWith('domain', {
    mode: 'positive',
    stepRef: ref,
    sequence: 1,
    routeId: 'refund',
  });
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
      [derivedCase.id, { passed: true, skipped: false, status: 403 }],
    ]),
  });
  expect(result?.steps[0]?.caseIds).not.toBe(request.caseIds);
  expect(acceptanceReceipts(undefined)).toBeNull();
});
