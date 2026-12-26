import type {
  ImplementationContextView,
  ImplementationSlice,
} from '@evidence/acceptance-compiler/implementation';
import type { ImplementationQuery } from '@evidence/delivery-contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { ComponentProps } from 'react';
import { expect, it, vi } from 'vitest';
import { ImplementationContextPanel } from './ImplementationContextPanel';

type PanelProps = ComponentProps<typeof ImplementationContextPanel>;
type Reader = PanelProps['reader'];
type Audience = NonNullable<ImplementationQuery['audience']>;
type AvailableView = Extract<
  ImplementationContextView,
  { status: 'available' }
>;

const target = { operationId: 'submit-order' };
const occurrence = { flowId: 'purchase', occurrenceId: 'submit' };
const digest = 'a'.repeat(64);
const snapshot = {
  kind: 'workspace',
  modelId: 'purchase-model',
  modelDigest: digest,
  policyDigest: digest,
} as const;
const source = {
  kind: 'model',
  modelId: snapshot.modelId,
  contentDigest: digest,
  policyDigest: digest,
} as const;
const common = {
  kind: 'ImplementationContextView',
  snapshot,
  planDigest: digest,
} as const;
const sliceKey = `cap-order-${digest}`;
const full = { target: { sliceKey }, audience: 'full' } as const;
const interactionId = `interaction-${digest}`;
const sources = [
  { kind: 'story', ref: 'stories/purchase.json', pointer: '#/steps/0' },
] satisfies AvailableView['interactions'][number]['sources'];

const interactions = [
  {
    interactionId,
    action: 'submit-order',
    roleRefs: ['采购方'],
    intent: '提交采购订单',
    prerequisites: ['订单可提交'],
    operationRefs: [target.operationId],
    occurrences: [occurrence],
    inputs: [
      {
        fieldRef: 'quantity',
        source: 'user',
        valueType: 'integer',
        required: true,
        writable: true,
      },
      {
        fieldRef: 'total_minor',
        source: 'service',
        valueType: 'integer',
        required: false,
        writable: false,
        forbiddenReason: 'derived',
      },
    ],
    outcomes: [
      { kind: 'accepted', factRef: 'order.total_minor', source: 'service' },
      { kind: 'pending', factRef: 'wait-for-approval', waitFor: '审核完成' },
    ],
    failures: [],
    sources,
  },
] satisfies AvailableView['interactions'];
const cardData = {
  sliceKey,
  identity: { contextRef: 'purchase', capabilityRef: 'order', kind: 'write' },
  summary: '采购确认',
  coverage: { status: 'exercised', unexercisedRouteIds: [] },
  entityRefs: ['order'],
  dependsOn: [],
  operations: [
    {
      ...target,
      routeId: 'submit',
      method: 'POST',
      path: '/orders',
      itemPath: '/orders/{id}',
      pointer: '#/paths/~1orders/post',
      operation: {},
      references: {},
      contextRef: 'purchase',
      entityRef: 'order',
      purpose: 'submit',
      allowedRoles: ['采购方'],
      contract: {
        fields: [{ name: 'quantity' }],
        derived: [{ name: 'total_minor' }],
        stamped: [],
        serviceIds: [],
        serviceValues: [],
        outputFields: [{ name: 'total_minor' }],
        forbiddenFields: [{ name: 'total_minor', reason: 'derived' }],
        capabilities: [],
        ruleRefs: {
          guards: [],
          derivations: [],
          invariants: [],
          completions: [],
          breaches: [],
        },
        contractRef: null,
        requestRef: null,
        confirmationRef: null,
        shape: 'collection',
        parameterEntityRefs: {},
        lineageRefs: [],
        causalPredecessors: [],
        exposure: 'external',
      },
      activatedByStories: [occurrence.flowId],
      status: 'exercised',
    },
  ],
  supportingReads: [],
  cases: [],
  derivedPrefixes: [],
  prefixChecks: [],
  rules: [],
  navigation: [
    {
      kind: 'action',
      sourceRouteId: 'submit',
      targetRouteId: 'cancel',
      rel: 'ev:cancel',
      hrefTemplate: '/orders/{id}/cancel',
    },
  ],
  requestLifecycles: [],
  asyncSeams: [],
  variationPoints: [],
  skippedDerivations: [],
  interactions,
} satisfies ImplementationSlice['data'] & { interactions: typeof interactions };
const testingData = {
  ...cardData,
  obligations: [
    {
      ...occurrence,
      ...target,
      obligationId: 'http-status-submit',
      requires: ['response.status'],
      assertion: { kind: 'status', expected: 202 },
      origin: {
        kind: 'story',
        storyId: occurrence.flowId,
        stepRef: occurrence.occurrenceId,
      },
    },
  ],
} satisfies Extract<AvailableView, { audience: 'testing' }>['data'];
const taskResponsibilities = {
  frontend: 'client',
  backend: 'service',
  testing: 'verification',
  full: 'client',
} as const;

function availableView(
  audience: Audience = 'full',
  objective = '提交采购订单',
): AvailableView {
  const responsibility = taskResponsibilities[audience];
  const identity = {
    ...common,
    storyReadiness: [],
    status: 'available',
    source,
    sliceKey,
    identity: cardData.identity,
    summary: cardData.summary,
    coverage: cardData.coverage,
    dependsOn: [],
    dependents: [],
    verificationDigest: digest,
    selection: { ...target, ...occurrence },
    tasks: [
      {
        taskId: `implementation-task-${digest}`,
        sliceKey,
        responsibility,
        objective,
        operationRefs: [target.operationId],
        interactionRefs: [interactionId],
        occurrences: [occurrence],
        requires: [],
        scenarioPrerequisites: [],
        resources: [],
        completionCriteria: [
          responsibility === 'verification'
            ? 'http-status-submit'
            : target.operationId,
        ],
        obligationRefs:
          responsibility === 'client'
            ? []
            : [{ kind: 'acceptance', obligationId: 'http-status-submit' }],
        gaps: [],
        sources,
      },
    ],
    interactions,
    gaps: [
      {
        source: 'implementation',
        kind: 'missing-source',
        message: '撤销订单缺少业务依据',
        refs: [interactionId],
      },
    ],
  } satisfies Omit<
    Extract<AvailableView, { audience: 'full' }>,
    'audience' | 'card' | 'omitted'
  >;
  if (audience === 'full') {
    return {
      ...identity,
      audience,
      omitted: [],
      card: { kind: 'ImplementationSlice', source, data: cardData },
    };
  }
  const narrowed = { ...identity, full, omitted: ['rules.*.definition'] };
  if (audience === 'testing')
    return { ...narrowed, audience, data: testingData };
  if (audience === 'backend') {
    return {
      ...narrowed,
      audience,
      data: { ...cardData, obligations: testingData.obligations },
    };
  }
  return { ...narrowed, audience, data: cardData };
}

function deferredView() {
  let resolve!: (view: ImplementationContextView) => void;
  const promise = new Promise<ImplementationContextView>((next) => {
    resolve = next;
  });
  return { resolve, promise };
}

function renderPanel(props: PanelProps) {
  const client = new QueryClient();
  return render(<ImplementationContextPanel {...props} />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

it('shows frontend call constraints and role-readable results separately from HTTP checks', async () => {
  const read = vi.fn<Reader['read']>(async ({ audience }) =>
    availableView(audience),
  );
  const reader = { scope: ['purchase', 8], read };
  const { rerender } = renderPanel({ reader, target });
  expect(read).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('实现上下文'));

  expect(await screen.findByText('客户端 · 提交采购订单')).toBeVisible();
  expect(screen.getByRole('heading', { name: '关联任务' })).toBeVisible();
  expect(screen.getByRole('heading', { name: '业务调用' })).toBeVisible();
  expect(screen.getByText(/quantity · 用户输入 · 必填/)).toBeVisible();
  expect(
    screen.getByText(/待完成 · wait-for-approval · 等待 审核完成/),
  ).toBeVisible();
  expect(screen.getByText('stories/purchase.json#/steps/0')).toBeVisible();
  expect(screen.getByRole('heading', { name: '验收缺口' })).toBeVisible();
  expect(screen.getByText(/撤销订单缺少业务依据/)).toBeVisible();

  fireEvent.click(screen.getByRole('radio', { name: '前端' }));
  expect(await screen.findByText('POST /orders')).toBeVisible();
  expect(screen.getByText('允许角色 · 采购方')).toBeVisible();
  expect(screen.getByText(/HAL 关系.*动作 ev:cancel/)).toBeVisible();
  expect(screen.getByText('完成条件 · submit-order')).toBeVisible();
  expect(screen.getByText(/禁填 · total_minor · 服务端/)).toBeVisible();
  expect(screen.getByText('purchase / submit')).toBeVisible();
  expect(
    screen.getByText('已接受 · 可读结果 · order.total_minor'),
  ).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'HTTP 义务' })).toBeNull();

  fireEvent.click(screen.getByRole('radio', { name: '测试' }));
  expect(
    await screen.findByRole('heading', { name: 'HTTP 义务' }),
  ).toBeVisible();
  expect(screen.getByText('http-status-submit')).toBeVisible();
  expect(screen.queryByRole('heading', { name: '调用与查阅' })).toBeNull();
  expect(screen.getByText(/选择「完整」续查/)).toBeVisible();

  fireEvent.click(screen.getByText('原始 JSON'));
  const raw = await screen.findByLabelText('实现上下文 JSON');
  raw.focus();
  expect(raw).toHaveFocus();
  expect(JSON.parse(raw.textContent ?? '')).toEqual(availableView('testing'));
  fireEvent.click(screen.getByRole('radio', { name: '完整' }));
  await waitFor(() => expect(read).toHaveBeenLastCalledWith(full));
  await screen.findByText('客户端 · 提交采购订单');
  expect(screen.queryByRole('heading', { name: 'HTTP 义务' })).toBeNull();

  const nextTarget = { operationId: 'cancel-order' };
  rerender(<ImplementationContextPanel reader={reader} target={nextTarget} />);
  await waitFor(() =>
    expect(read).toHaveBeenLastCalledWith({
      target: nextTarget,
      audience: 'full',
    }),
  );
});

it('isolates pending results across views and snapshot revisions', async () => {
  const frontend = deferredView();
  const previous = deferredView();
  const current = deferredView();
  const readPrevious = vi.fn<Reader['read']>(({ audience }) => {
    if (audience === 'frontend') return frontend.promise;
    if (audience === 'backend') return previous.promise;
    return Promise.resolve(availableView());
  });
  const readCurrent = vi.fn<Reader['read']>(() => current.promise);
  const { rerender } = renderPanel({
    reader: { scope: ['purchase', 8], read: readPrevious },
    target,
  });
  fireEvent.click(screen.getByText('实现上下文'));
  await screen.findByText('客户端 · 提交采购订单');
  fireEvent.click(screen.getByRole('radio', { name: '前端' }));
  expect(screen.queryByText(/提交采购订单/)).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: '后端' }));
  await waitFor(() =>
    expect(readPrevious).toHaveBeenLastCalledWith({
      target,
      audience: 'backend',
    }),
  );
  rerender(
    <ImplementationContextPanel
      reader={{ scope: ['purchase', 9], read: readCurrent }}
      target={target}
    />,
  );
  await waitFor(() =>
    expect(readCurrent).toHaveBeenCalledWith({ target, audience: 'backend' }),
  );
  await act(async () => {
    frontend.resolve(availableView('frontend', '迟到的客户端任务'));
    current.resolve(availableView('backend', '校验当前订单'));
  });
  expect(await screen.findByText('服务端 · 校验当前订单')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'HTTP 义务' })).toBeVisible();
  await act(async () => {
    previous.resolve(availableView('backend', '过期修订的服务端任务'));
  });
  expect(screen.getByText('服务端 · 校验当前订单')).toBeVisible();
  expect(screen.queryByText(/迟到|过期修订/)).toBeNull();
});

it('shows the source gap for an uncompiled occurrence without implying acceptance coverage', async () => {
  const uncompiled: ImplementationContextView = {
    ...common,
    storyReadiness: [],
    status: 'uncompiled',
    audience: 'full',
    selection: occurrence,
    step: {
      stepId: 'submit',
      stepSequence: 1,
      status: 'frontier',
      ownGaps: [
        {
          storyId: occurrence.flowId,
          stepId: 'submit',
          stepSequence: 1,
          entityId: 'order',
          category: 'modeling',
          kind: 'unbound_route',
          message: '尚未绑定提交订单的业务动作',
        },
      ],
    },
    omitted: [],
  };
  const read = vi.fn<Reader['read']>().mockResolvedValue(uncompiled);
  renderPanel({
    reader: { scope: ['purchase', 8], read },
    target: occurrence,
  });
  fireEvent.click(screen.getByText('实现上下文'));
  expect(await screen.findByText('当前步骤尚未编译')).toBeVisible();
  expect(screen.getByText('purchase / submit')).toBeVisible();
  expect(screen.getByText('尚未绑定提交订单的业务动作')).toBeVisible();
  expect(screen.queryByRole('heading', { name: '验收缺口' })).toBeNull();
  fireEvent.click(screen.getByText('原始 JSON'));
  const raw = await screen.findByLabelText('实现上下文 JSON');
  expect(JSON.parse(raw.textContent ?? '')).toEqual(uncompiled);
});
