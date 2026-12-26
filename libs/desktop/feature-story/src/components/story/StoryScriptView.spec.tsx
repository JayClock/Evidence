import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import {
  projectStoryFacts,
  storyProjectionStepKey,
  type DocumentCardField,
  type StoryBusinessChange,
  type StoryFieldHop,
  type StoryScene,
} from '@evidence/model-core';
import {
  createDesktopStoryFixture,
  storyFlow,
} from '@evidence/desktop-testing/story';
import { expect, it, vi } from 'vitest';
import { StoryScriptView } from './StoryScriptView';

const projection = projectStoryFacts(storyFlow(), createDesktopStoryFixture());
const scene = projection.scenes[0];
const location = {
  flowId: projection.flowId,
  stepKey: storyProjectionStepKey(scene),
  fieldName: 'asOf',
  nonce: 1,
  source: 'receipt',
} as const;

const view = (
  overrides: Partial<React.ComponentProps<typeof StoryScriptView>> = {},
) => (
  <StoryScriptView
    projection={projection}
    activeStep={scene.stepIndex}
    onQuestion={vi.fn()}
    onSystemFieldsChange={vi.fn()}
    {...overrides}
  />
);

const actualAmount = {
  name: 'received',
  label: '实收金额',
  value: '¥2,400.00',
  unit: 'CNY',
  isMoney: true,
  origin: 'submitted',
} satisfies DocumentCardField;

it('follows the amount through a check, a document reference and the original quote', () => {
  const [contract, request, receipt] = projection.scenes;
  const trail: StoryFieldHop[] = [
    {
      kind: 'check',
      title: '付款申请',
      fieldLabel: '应付金额',
      fieldName: 'amount_due',
      entityId: request.activity.workObject.entityId,
      stepIndex: request.stepIndex,
      ruleLabel: '在有效期内足额收款',
      date: '2026年11月9日',
      value: '¥2,400.00',
      origin: 'referenced',
      depth: 1,
    },
    {
      kind: 'reference',
      title: '采购协议',
      fieldLabel: '合同价',
      fieldName: 'price',
      entityId: contract.activity.workObject.entityId,
      stepIndex: contract.stepIndex,
      date: '2026年11月8日',
      value: '¥2,400.00',
      origin: 'referenced',
      depth: 2,
    },
    {
      kind: 'reference',
      title: '供货报价',
      fieldLabel: '报价金额',
      fieldName: 'offer_price',
      entityId: 'offer',
      referenceCode: 'Q-031',
      value: '¥2,400.00',
      origin: 'fixture',
      depth: 3,
      facts: [
        { label: '报价人', value: '周青' },
        { label: '报价期限', value: '2026年11月20日' },
      ],
    },
  ];
  const traced = {
    ...projection,
    scenes: [
      contract,
      {
        ...request,
        documentCard: {
          ...request.documentCard,
          systemFields: [
            {
              ...actualAmount,
              name: 'amount_due',
              label: '应付金额',
              origin: 'referenced' as const,
            },
          ],
        },
      },
      {
        ...receipt,
        documentCard: {
          ...receipt.documentCard,
          submittedFields: [{ ...actualAmount, trail }],
        },
      },
    ],
  };
  const onTraceHop = vi.fn();
  const onActiveStep = vi.fn();
  const onActiveFieldChange = vi.fn();
  const props = {
    projection: traced,
    onTraceHop,
    onActiveStep,
    onActiveFieldChange,
  };
  const { rerender } = render(
    view({ ...props, activeStep: receipt.stepIndex }),
  );
  const trigger = screen.getByRole('button', { name: '追溯依据 · 实收金额' });
  fireEvent.click(trigger);
  const trace = within(screen.getByRole('region', { name: '金额追溯依据' }));
  expect(onActiveFieldChange).toHaveBeenLastCalledWith('received');
  expect(onTraceHop).toHaveBeenLastCalledWith(trail[0]);
  expect(
    trace.getByRole('heading', { name: '实收金额 · 追溯依据' }),
  ).toHaveFocus();
  expect(trace.getByText('核对', { exact: true })).toBeVisible();
  expect(trace.getByText('在有效期内足额收款')).toBeVisible();
  expect(trace.getByText('2026年11月9日')).toBeVisible();
  expect(trace.queryByText('供货报价')).toBeNull();

  const next = trace.getByRole('button', { name: '下一跳' });
  fireEvent.click(next);
  expect(trace.getByText('合同价')).toBeVisible();
  expect(onTraceHop).toHaveBeenLastCalledWith(trail[1]);
  fireEvent.click(next);
  expect(trace.getByText('周青')).toBeVisible();
  expect(trace.getByText('Q-031')).toBeVisible();
  expect(trace.getByText('2026年11月20日')).toBeVisible();
  expect(trace.queryByRole('button', { name: /查看原单据/ })).toBeNull();
  expect(onTraceHop).toHaveBeenLastCalledWith(trail[2]);
  fireEvent.click(trace.getByRole('button', { name: '上一跳' }));
  expect(onTraceHop).toHaveBeenLastCalledWith(trail[1]);
  fireEvent.click(trace.getByRole('button', { name: '查看完整依据链' }));
  const items = trace.getAllByRole('listitem');
  expect(items[0]).toHaveTextContent(/01.*核对.*付款申请/);
  expect(items[1]).toHaveTextContent(/02.*来源.*采购协议/);
  expect(items[2]).toHaveTextContent(/03.*来源.*供货报价/);
  fireEvent.click(trace.getByRole('button', { name: '关闭追溯' }));
  expect(trigger).toHaveFocus();
  expect(onTraceHop).toHaveBeenLastCalledWith(undefined);

  fireEvent.click(trigger);
  fireEvent.click(
    screen.getByRole('button', { name: '查看原单据 · 付款申请' }),
  );
  expect(onActiveStep).toHaveBeenCalledWith(request.stepIndex);
  rerender(view({ ...props, activeStep: request.stepIndex }));
  const sourceField = screen.getByRole('button', {
    name: '应付金额 ¥2,400.00',
  });
  expect(sourceField.closest('[data-story-field]')).toHaveFocus();
  expect(onActiveFieldChange).toHaveBeenLastCalledWith('amount_due');
  expect(onTraceHop).toHaveBeenLastCalledWith(undefined);
});

it('offers review for missing amount evidence and preserves the existing calculation', async () => {
  const receipt: StoryScene = {
    ...scene,
    documentCard: {
      ...scene.documentCard,
      submittedFields: [],
      systemFields: [
        {
          ...actualAmount,
          origin: 'derived',
          derivation: {
            order: 0,
            dependsOn: [],
            ruleLabel: '净额核算',
            numericFormula: '250000 - 10000 = 240000',
            operands: [],
          },
        },
      ],
    },
  };
  const onQuestion = vi.fn();
  const onDispute = vi.fn();
  const onTraceHop = vi.fn();
  const props = {
    projection: { ...projection, scenes: [receipt] },
    onQuestion,
    onDispute,
    onTraceHop,
  };
  const { rerender } = render(view(props));
  fireEvent.click(screen.getByRole('button', { name: '追溯依据 · 实收金额' }));
  const trace = within(screen.getByRole('region', { name: '金额追溯依据' }));
  expect(trace.getByText('当前示例尚无可追溯的上游依据。')).toBeVisible();
  expect(onQuestion).not.toHaveBeenCalled();
  expect(onDispute).not.toHaveBeenCalled();
  fireEvent.click(trace.getByRole('button', { name: '询问缺失依据' }));
  expect(onQuestion).toHaveBeenCalledExactlyOnceWith(receipt, 'received');
  fireEvent.click(trace.getByRole('button', { name: '审阅金额与质询' }));
  const field = await screen.findByRole('button', {
    name: '审阅字段 实收金额',
  });
  await waitFor(() => expect(field).toHaveFocus());
  expect(onDispute).not.toHaveBeenCalled();
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  fireEvent.click(
    await screen.findByRole('menuitem', { name: '发起争议质询' }),
  );
  await waitFor(() =>
    expect(onDispute).toHaveBeenCalledExactlyOnceWith(receipt, 'received'),
  );
  fireEvent.click(screen.getByText('查看核算依据'));
  expect(screen.getByText(/250000 - 10000 = 240000/)).toBeVisible();
  rerender(view({ ...props, engineering: true }));
  expect(screen.queryByRole('region', { name: '金额追溯依据' })).toBeNull();
  expect(onTraceHop).toHaveBeenLastCalledWith(undefined);
  const partial: StoryScene = {
    ...receipt,
    documentCard: {
      ...receipt.documentCard,
      systemFields: [
        {
          ...receipt.documentCard.systemFields[0],
          trail: [
            {
              kind: 'reference',
              title: '前置申请',
              fieldLabel: '申请金额',
              value: '¥2,400.00',
              origin: 'referenced',
              entityId: 'prior-request',
              fieldName: 'amount',
              depth: 1,
            },
          ],
        },
      ],
    },
  };
  rerender(
    view({ ...props, projection: { ...projection, scenes: [partial] } }),
  );
  const trigger = screen.getByRole('button', { name: '追溯依据 · 实收金额' });
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(trigger);
  const incomplete = within(
    screen.getByRole('region', { name: '金额追溯依据' }),
  );
  expect(incomplete.getByText('前置申请')).toBeVisible();
  expect(incomplete.getByText('更早的依据尚未关联。')).toBeVisible();
  expect(
    incomplete.getByRole('button', { name: '询问缺失依据' }),
  ).toBeVisible();
});

it.each([
  {
    industry: 'class packages',
    sceneCount: 2,
    examples: [
      ['课包', 'package-1', '剩余课时', '10 节', '9 节'],
      ['预约', 'reservation-1', '状态', '已确认', '已完成'],
    ],
  },
  {
    industry: 'procurement',
    sceneCount: 3,
    examples: [
      ['库存', 'inventory-1', '数量', '120 件', '180 件'],
      ['订单', 'order-1', '待交数量', '100 件', '40 件'],
      ['订单', 'order-2', '待交数量', '20 件', '0 件'],
    ],
  },
] as const)(
  'renders $industry changes as rows in the active receipt only',
  ({ examples, sceneCount }) => {
    const scenes = projection.scenes.slice(0, sceneCount);
    const changedScene = scenes.at(-1)!;
    const businessChanges: StoryBusinessChange[] = examples.map(
      ([entityLabel, instanceId, fieldLabel, beforeLabel, afterLabel]) => ({
        entityRef: entityLabel,
        entityLabel,
        instanceId,
        field: fieldLabel,
        fieldLabel,
        before: beforeLabel,
        after: afterLabel,
        beforeLabel,
        afterLabel,
        source: {
          kind: 'capability-observation',
          stepRef: changedScene.stepRef!,
          roleRef: 'sample-provider',
          operation: 'apply',
          instanceIdOutput: 'object_id',
          beforeOutput: 'prior',
          afterOutput: 'next',
        },
      }),
    );
    const changed = {
      ...projection,
      scenes: scenes.map((entry) =>
        entry === changedScene
          ? {
              ...entry,
              documentCard: { ...entry.documentCard, businessChanges },
            }
          : entry,
      ),
    };
    const { rerender } = render(
      view({ projection: changed, activeStep: changedScene.stepIndex }),
    );
    const table = within(screen.getByRole('table', { name: /业务状态变化/ }));
    expect(
      table.getAllByRole('columnheader').map((header) => header.textContent),
    ).toEqual(['业务对象', '字段', '变化前', '变化后']);
    for (const [entityLabel, instanceId, field, before, after] of examples) {
      const row = table.getByRole('cell', { name: before }).closest('tr')!;
      expect(row).not.toHaveTextContent(instanceId);
      expect(within(row).getByRole('rowheader')).toHaveTextContent(entityLabel);
      expect(
        within(row).getByRole('cell', { name: new RegExp(field) }),
      ).toBeVisible();
      expect(within(row).getByRole('cell', { name: before })).toBeVisible();
      expect(within(row).getByRole('cell', { name: after })).toBeVisible();
    }
    rerender(view({ projection: changed, activeStep: scenes[0]!.stepIndex }));
    expect(
      screen.queryByRole('table', { name: /业务状态变化/ }),
    ).not.toBeInTheDocument();
  },
);

it('shows the cast and projected receipt highlights while editing the model role', async () => {
  const { actor, recipient } = scene.activity;
  const namedScene = {
    ...scene,
    activity: {
      ...scene.activity,
      actor: { ...actor, instanceName: '小林' },
      recipient: { ...recipient!, instanceName: '青禾工作室' },
    },
    documentCard: {
      ...scene.documentCard,
      submittedFields: [
        ...scene.documentCard.submittedFields,
        {
          name: 'scope',
          label: '服务范围',
          value: '上门服务',
          origin: 'submitted',
        },
      ],
      systemFields: [
        {
          name: 'subject',
          label: '服务项目',
          value: '空间布置',
          origin: 'referenced',
          emphasis: 'highlight',
        },
        {
          name: 'charge',
          label: '结算金额',
          value: '¥0.00',
          origin: 'derived',
          isMoney: true,
        },
        {
          name: 'title',
          label: '内部备注',
          value: '仅核对时查看',
          origin: 'referenced',
        },
      ],
    },
  } satisfies typeof scene;
  const namedProjection = { ...projection, scenes: [namedScene] };
  const onRename = vi.fn(() => true);
  const onViewConcept = vi.fn();
  const props = { projection: namedProjection, onRename, onViewConcept };
  const { rerender } = render(view(props));
  const toggle = screen.getByRole('button', {
    name: `小林（${actor.roleLabel}）${scene.activity.actionPhrase} · 接收方 青禾工作室（${recipient!.roleLabel}）`,
  });
  expect(toggle).toBeVisible();
  const receipt = within(screen.getByRole('article', { name: '业务单据' }));
  expect(receipt.getByText(`小林（${actor.roleLabel}）`)).toBeVisible();
  expect(
    receipt.getByText(`青禾工作室（${recipient!.roleLabel}）`),
  ).toBeVisible();
  expect(receipt.getByRole('heading', { name: '本次提交内容' })).toBeVisible();
  expect(
    receipt.getByRole('button', { name: '服务范围 上门服务' }),
  ).toBeVisible();
  expect(
    receipt.getByRole('button', { name: '服务项目 空间布置' }),
  ).toBeVisible();
  expect(receipt.getByRole('button', { name: '结算金额 ¥0.00' })).toBeVisible();
  expect(receipt.queryByText('仅核对时查看')).toBeNull();
  fireEvent.click(
    receipt.getByRole('button', {
      name: `查词典 · 凭证示例 · ${scene.documentCard.title}`,
    }),
  );
  expect(onViewConcept).toHaveBeenCalledExactlyOnceWith(
    scene.activity.workObject.entityId,
    undefined,
    { flowId: projection.flowId, stepKey: scene.stepRef },
  );

  const rename = screen.getByRole('button', {
    name: `改名 ${actor.roleLabel}`,
  });
  expect(rename).toHaveTextContent(`小林（${actor.roleLabel}）`);
  fireEvent.click(rename);
  const edit = within(
    await screen.findByRole('dialog', { name: '修改统一语言术语' }),
  );
  const input = edit.getByRole('textbox', { name: '新术语' });
  expect(input).toHaveValue(actor.roleLabel);
  fireEvent.change(input, { target: { value: '委托方' } });
  fireEvent.click(edit.getByRole('button', { name: '同步' }));
  await waitFor(() =>
    expect(
      screen.queryByRole('dialog', { name: '修改统一语言术语' }),
    ).toBeNull(),
  );
  expect(onRename).toHaveBeenCalledExactlyOnceWith(
    { kind: 'entity', entityId: actor.roleId },
    actor.roleLabel,
    '委托方',
  );

  rerender(view({ ...props, engineering: true }));
  expect(
    screen.getByRole('button', { name: scene.narrative.headline }),
  ).toBeVisible();
  expect(
    screen.getByRole('button', { name: `改名 ${actor.roleLabel}` }),
  ).toHaveTextContent(actor.roleLabel);
  expect(screen.queryByRole('button', { name: /小林/ })).toBeNull();
});

it('shows identical cast and role names once and preserves the unnamed fallback', () => {
  const actor = {
    ...scene.activity.actor,
    instanceName: scene.activity.actor.roleLabel,
  };
  const sceneWithSelfHandoff = {
    ...scene,
    activity: { ...scene.activity, actor, recipient: actor },
  };
  const { rerender } = render(
    view({ projection: { ...projection, scenes: [sceneWithSelfHandoff] } }),
  );
  expect(
    screen.getByRole('button', {
      name: `${actor.roleLabel}${scene.activity.actionPhrase}`,
    }),
  ).toBeVisible();
  const receipt = within(screen.getByRole('article', { name: '业务单据' }));
  expect(receipt.getByText(actor.roleLabel, { exact: true })).toBeVisible();
  expect(receipt.queryByText('接收方')).toBeNull();

  rerender(view());
  expect(
    screen.getByRole('button', { name: scene.narrative.headline }),
  ).toBeVisible();
  expect(receipt.getByText('接收方')).toBeVisible();
});

it('opens the existing field list on each new request and focuses a valid active field', async () => {
  const onActiveFieldChange = vi.fn();
  const onQuestion = vi.fn();
  const { rerender } = render(
    view({ location, onActiveFieldChange, onQuestion, fieldReviewRequest: 0 }),
  );
  expect(onActiveFieldChange).toHaveBeenLastCalledWith('asOf');
  expect(screen.queryByRole('dialog', { name: '字段审阅' })).toBeNull();

  rerender(
    view({ location, onActiveFieldChange, onQuestion, fieldReviewRequest: 1 }),
  );
  const time = await screen.findByRole('button', { name: '审阅字段 演练时点' });
  await waitFor(() => expect(time).toHaveFocus());
  expect(onQuestion).not.toHaveBeenCalled();
  fireEvent.keyDown(time, { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('menuitem', { name: '询问此字段' }));
  await waitFor(() =>
    expect(onQuestion).toHaveBeenCalledExactlyOnceWith(scene, 'asOf'),
  );

  rerender(
    view({ location, onActiveFieldChange, onQuestion, fieldReviewRequest: 1 }),
  );
  expect(screen.queryByRole('dialog', { name: '字段审阅' })).toBeNull();
  rerender(view({ onActiveFieldChange, onQuestion, fieldReviewRequest: 2 }));
  await waitFor(() =>
    expect(screen.getByText('请选择要审阅的字段。')).toHaveFocus(),
  );
  expect(onActiveFieldChange).toHaveBeenLastCalledWith(undefined);
  expect(onQuestion).toHaveBeenCalledOnce();
});

it('returns focus to the step prompt when the requested field disappears', async () => {
  const onActiveFieldChange = vi.fn();
  const { rerender } = render(view({ location, onActiveFieldChange }));
  rerender(view({ location, onActiveFieldChange, fieldReviewRequest: 1 }));
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: '审阅字段 演练时点' }),
    ).toHaveFocus(),
  );

  const refreshed = {
    ...projection,
    scenes: projection.scenes.map((entry) =>
      entry === scene
        ? { ...entry, timing: { ...entry.timing, rawIso: undefined } }
        : entry,
    ),
  };
  rerender(
    view({
      projection: refreshed,
      location,
      onActiveFieldChange,
      fieldReviewRequest: 1,
    }),
  );
  await waitFor(() =>
    expect(screen.getByText('当前步骤没有可审阅的字段。')).toHaveFocus(),
  );
  expect(onActiveFieldChange).toHaveBeenLastCalledWith(undefined);
  expect(screen.queryByRole('menu')).toBeNull();
});

it('does not replay the previous request when a story view mounts', () => {
  render(view({ location, fieldReviewRequest: 4 }));
  expect(screen.queryByRole('dialog', { name: '字段审阅' })).toBeNull();
});

it('does not act on a field when the action becomes unavailable while closing', async () => {
  const onQuestion = vi.fn();
  const { rerender } = render(view({ location, onQuestion }));
  const trigger = screen.getByRole('button', { name: '字段审阅' });
  fireEvent.click(trigger);
  fireEvent.keyDown(
    await screen.findByRole('button', { name: '审阅字段 演练时点' }),
    {
      key: 'ArrowDown',
    },
  );
  fireEvent.click(await screen.findByRole('menuitem', { name: '询问此字段' }));
  rerender(view({ location, onQuestion: undefined }));

  await waitFor(() =>
    expect(screen.getByText('请选择要审阅的字段。')).toHaveFocus(),
  );
  expect(onQuestion).not.toHaveBeenCalled();
});

it('returns to the selected receipt field to read its source', async () => {
  const onActiveFieldChange = vi.fn();
  render(view({ onActiveFieldChange }));
  fireEvent.click(screen.getByRole('button', { name: '字段审阅' }));
  fireEvent.keyDown(
    await screen.findByRole('button', { name: '审阅字段 演练时点' }),
    {
      key: 'ArrowDown',
    },
  );
  fireEvent.click(
    await screen.findByRole('menuitem', { name: '查看字段来源' }),
  );

  expect(
    await screen.findByText(/演练时点 · 来源：本步样例记录/),
  ).toBeVisible();
  expect(onActiveFieldChange).toHaveBeenLastCalledWith('asOf');
  expect(document.activeElement).toHaveAttribute('data-story-field', 'asOf');
});

it('looks up the selected field and credential at the exact prerequisite occurrence, then restores field review', async () => {
  const projected = projection.scenes[1]!;
  const entityId = projected.activity.workObject.entityId;
  const before = {
    ...projected,
    stepIndex: 1,
    stepRef: 'journey/factory-a/procurement#step-2',
    origin: 'prerequisite' as const,
  };
  const after = {
    ...before,
    stepIndex: 2,
    stepRef: 'journey/factory-b/procurement#step-2',
  };
  const journey = {
    ...projection,
    flowId: 'journey',
    journey: true as const,
    scenes: [before, after],
  };
  const onViewConcept = vi.fn();
  const props: React.ComponentProps<typeof StoryScriptView> = {
    projection: journey,
    activeStep: after.stepIndex,
    location: {
      ...location,
      flowId: journey.flowId,
      stepKey: after.stepRef,
      fieldName: 'expired_at',
    },
    hasConceptField: (host, name) => host === entityId && name === 'expired_at',
    onViewConcept,
    onSystemFieldsChange: vi.fn(),
  };
  const { rerender } = render(view(props));
  const occurrence = { flowId: journey.flowId, stepKey: after.stepRef };
  const receipt = screen.getByRole('button', {
    name: `查词典 · 凭证示例 · ${after.documentCard.title}`,
  });
  fireEvent.click(receipt);
  expect(onViewConcept).toHaveBeenLastCalledWith(
    entityId,
    undefined,
    occurrence,
  );
  const field = [
    ...after.documentCard.submittedFields,
    ...after.documentCard.systemFields,
  ].find(({ name }) => name === 'expired_at')!;
  fireEvent.click(
    screen.getByRole('button', { name: `查词典 · ${field.label}` }),
  );
  expect(onViewConcept).toHaveBeenLastCalledWith(
    entityId,
    field.name,
    occurrence,
  );

  fireEvent.click(screen.getByRole('button', { name: '字段审阅' }));
  const review = await screen.findByRole('dialog', { name: '字段审阅' });
  review.scrollTop = 40;
  fireEvent.keyDown(screen.getByRole('button', { name: '审阅字段 演练时点' }), {
    key: 'ArrowDown',
  });
  await screen.findByRole('menuitem', { name: '询问此字段' });
  expect(screen.queryByRole('menuitem', { name: '查词典' })).toBeNull();
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  const fieldLabel = `审阅字段 ${field.label}`;
  fireEvent.keyDown(screen.getByRole('button', { name: fieldLabel }), {
    key: 'ArrowDown',
  });
  fireEvent.click(await screen.findByRole('menuitem', { name: '查词典' }));
  await waitFor(() => expect(onViewConcept).toHaveBeenCalledTimes(3));
  expect(onViewConcept).toHaveBeenLastCalledWith(
    entityId,
    field.name,
    occurrence,
  );
  rerender(view({ ...props, glossaryOpen: true }));
  expect(screen.queryByRole('dialog', { name: '字段审阅' })).toBeNull();
  rerender(view({ ...props, glossaryOpen: false }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: fieldLabel })).toHaveFocus(),
  );
  expect(screen.getByRole('dialog', { name: '字段审阅' }).scrollTop).toBe(40);
  expect(
    screen.getByRole('button', { name: `查词典 · ${field.label}` }),
  ).toBeVisible();
});
