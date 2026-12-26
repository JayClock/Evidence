import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createDomainGraph, projectStoryFacts } from '@evidence/model-core';
import { fieldFor } from '@evidence/fulfillment';
import { reviewRoute } from '@evidence/desktop-testing/liveDelivery';
import {
  createDesktopStoryFixture,
  storyFlow,
} from '@evidence/desktop-testing/story';
import { StepEngineeringXRay } from './StepEngineeringXRay';
import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';

it('shows the projected rejection for each counterexample on the story step', () => {
  const model = createDesktopStoryFixture();
  const story = model.stories[0]!;
  const step = story.steps[0]!;
  for (const kind of ['eligibility', 'precondition', 'invariant'] as const) {
    model.rules.push({
      id: `rule.${kind}`,
      type: 'rule',
      kind,
      label: kind,
      description: kind,
      contextRef: story.primaryContextRef,
      trigger: {
        event: kind === 'invariant' ? 'on_emit' : 'before_emit',
        subjectRef: step.workObjectRef,
      },
      bindings: {},
      expression: 'true',
      resultType: 'bool',
      counterexamples: [
        { id: 'sample', title: kind, storyId: story.id, atStepId: step.id },
      ],
    });
  }
  const scene = projectStoryFacts(storyFlow(), model).scenes[0]!;
  render(<StepEngineeringXRay scene={scene} />);
  openTab('业务规则');
  expect(screen.getByText('反例 · eligibility · HTTP 422')).toBeVisible();
  expect(screen.getByText('反例 · precondition · HTTP 409')).toBeVisible();
  expect(screen.getByText('反例 · invariant · HTTP 409')).toBeVisible();
});

const openTab = (name: string) =>
  fireEvent.mouseDown(screen.getByRole('tab', { name }), { button: 0 });

it('confirms a source change against its revision, retains failed edits, and emits explicit drawer and draft intents', async () => {
  const model = createDesktopStoryFixture();
  const flow = storyFlow();
  const request = model.entities.find(
    ({ id }) => id === flow.steps[1]!.entityId,
  )!;
  const attribute = {
    name: 'quantity',
    label: '交付数量',
    meaning: '本次要求交付的数量',
    valueType: 'int',
    required: true,
    keyData: true,
  } as const;
  request.attributes = [...(request.attributes ?? []), attribute];
  const graph = createDomainGraph(model);
  const scene = projectStoryFacts(flow, model).scenes[1]!;
  const route = reviewRoute('deliver', 'request', {
    entityRef: request.id,
    exposure: 'internal',
    allowedPartyRoleRefs: [flow.steps[1]!.actorRef, 'role.other'],
    allowedCallbackRoleRefs: ['role.callback'],
    fields: [fieldFor(attribute, graph, request.id)],
    serviceIds: [
      {
        name: 'id',
        label: 'ID',
        valueType: 'id',
        reason: 'service-id',
        meaning: '服务端生成的标识',
        required: true,
      },
    ],
  });
  const lockRequestInput = vi.fn(async () => false);
  const onDraft = vi.fn();
  const onOpenDebug = vi.fn();
  const props = {
    scene,
    graph,
    revision: 4,
    binding: { route, selectedForExport: false },
    lockRequestInput,
    onDraft,
    resolveDebug: (intent: ChainStepOpenIntent) => intent,
    onOpenDebug,
  };
  const view = render(<StepEngineeringXRay {...props} />);

  expect(screen.getByText('未纳入导出')).toBeVisible();
  expect(screen.getByText('投影版本 4')).toBeVisible();
  expect(screen.getByText('服务端生成')).toBeVisible();
  expect(screen.getAllByText('缺少示例').length).toBeGreaterThan(0);
  openTab('权限与履约');
  expect(screen.getByText('内部接口')).toBeVisible();
  expect(
    within(screen.getByRole('tabpanel', { name: '权限与履约' })).getByText(
      /role.other/,
    ),
  ).toBeVisible();
  expect(screen.getByText('role.callback')).toBeVisible();
  openTab('字段来源');
  expect(screen.queryByRole('button', { name: '设为入参' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: attribute.label }));
  expect(screen.getByText(attribute.meaning)).toBeVisible();
  expect(screen.getByText('提供方')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '设为入参' }));
  let dialog = within(screen.getByRole('alertdialog'));
  expect(dialog.getByText(/将由调用方提交/)).toBeVisible();
  fireEvent.click(dialog.getByRole('button', { name: '取消' }));
  expect(lockRequestInput).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '设为入参' }));
  dialog = within(screen.getByRole('alertdialog'));
  fireEvent.click(dialog.getByRole('button', { name: '确认设为入参' }));
  await waitFor(() => expect(dialog.getByText(/来源修改未成功/)).toBeVisible());
  expect(lockRequestInput).toHaveBeenCalledExactlyOnceWith(
    request.id,
    attribute.name,
    graph.document,
  );
  view.rerender(<StepEngineeringXRay {...props} revision={5} />);
  expect(dialog.getByRole('button', { name: '确认设为入参' })).toBeDisabled();
  fireEvent.click(dialog.getByRole('button', { name: '取消' }));

  fireEvent.click(screen.getByRole('button', { name: 'AI 设为派生' }));
  expect(onDraft).toHaveBeenCalledWith(
    expect.objectContaining({
      focus: { kind: 'entities', nodeIds: [request.id] },
      prompt: expect.stringContaining('原公式未知'),
    }),
  );
  for (const [name, mode] of [
    ['请求与响应', 'sample'],
    ['联调此步', 'positive'],
  ]) {
    fireEvent.click(screen.getByRole('button', { name }));
    expect(onOpenDebug).toHaveBeenLastCalledWith({
      mode,
      sequence: 2,
      routeId: route.id,
      stepRef: scene.stepRef ?? `${scene.storyId}#${scene.stepId}`,
    });
  }
  view.rerender(<StepEngineeringXRay {...props} readOnly />);
  expect(screen.getByRole('button', { name: '设为入参' })).toBeDisabled();
});

it('opens only a declared field of the exact read occurrence and leaves the engineering view in place', () => {
  const model = createDesktopStoryFixture();
  const flow = storyFlow();
  const entityRef = flow.steps[1]!.entityId;
  const scene = projectStoryFacts(flow, model).scenes[1]!;
  const graph = createDomainGraph(model);
  const attribute = graph
    .attributesOf(entityRef)
    .find(({ name }) => name === 'expired_at')!;
  const field = fieldFor(attribute, graph, entityRef);
  const generated = { ...field, name: 'runtime_cursor', label: '运行时游标' };
  const route = reviewRoute('read', 'read', {
    method: 'GET',
    entityRef,
    outputFields: [field, generated],
  });
  const onViewConcept = vi.fn();
  const onOpenDebug = vi.fn();
  const onSelectField = vi.fn();
  const props = {
    scene,
    graph,
    onViewConcept,
    onOpenDebug,
    onSelectField,
    selectedField: field.name,
  };
  const { rerender } = render(
    <StepEngineeringXRay
      {...props}
      binding={{ route, selectedForExport: false }}
    />,
  );
  const fields = within(screen.getByRole('table', { name: '只读返回' }));
  fireEvent.click(
    fields.getByRole('button', { name: `查词典 · ${attribute.label}` }),
  );
  expect(onViewConcept).toHaveBeenCalledExactlyOnceWith(field.name);
  expect(
    fields.queryByRole('button', { name: '查词典 · 运行时游标' }),
  ).toBeNull();
  expect(fields.getByRole('button', { name: attribute.label })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(onSelectField).not.toHaveBeenCalled();
  expect(onOpenDebug).not.toHaveBeenCalled();

  rerender(
    <StepEngineeringXRay
      {...props}
      scene={{
        ...scene,
        activity: {
          ...scene.activity,
          workObject: {
            ...scene.activity.workObject,
            entityId: flow.steps[0]!.entityId,
          },
        },
      }}
      binding={{ route, selectedForExport: false }}
    />,
  );
  expect(
    screen.queryByRole('button', { name: `查词典 · ${attribute.label}` }),
  ).toBeNull();
});

it('keeps unbound domain facts available and describes actual GET parameters and output without inventing a body', () => {
  const model = createDesktopStoryFixture();
  const scene = projectStoryFacts(storyFlow(), model).scenes[0]!;
  const onOpenDebug = vi.fn();
  const graph = createDomainGraph(model);
  const view = render(
    <StepEngineeringXRay
      scene={scene}
      graph={graph}
      onOpenDebug={onOpenDebug}
    />,
  );
  expect(screen.getByText('待绑定 API 路由')).toBeVisible();
  expect(screen.getByRole('button', { name: '联调此步' })).toBeDisabled();
  const route = reviewRoute('read', 'read', {
    method: 'GET',
    entityRef: scene.activity.workObject.entityId,
    parameterEntityRefs: { resourceId: scene.activity.workObject.entityId },
    pagination: { style: 'cursor', defaultPageSize: 10, maxPageSize: 25 },
    allowedPartyRoleRefs: [],
    requiresAuth: false,
    outputFields: [
      {
        name: 'state',
        label: '状态',
        valueType: 'string',
        required: true,
        reason: 'caller',
        meaning: '资源状态',
      },
    ],
  });
  view.rerender(
    <StepEngineeringXRay
      scene={scene}
      graph={graph}
      binding={{ route, selectedForExport: true }}
    />,
  );
  expect(screen.getByRole('table', { name: '只读返回' })).toBeVisible();
  openTab('权限与履约');
  expect(screen.getByText(/无请求体/)).toBeVisible();
  expect(screen.getByText('resourceId')).toBeVisible();
  expect(screen.getByText('cursor')).toBeVisible();
  expect(screen.getAllByText('无需角色').length).toBeGreaterThan(0);
  expect(screen.getByText('无回调委托')).toBeVisible();
  expect(onOpenDebug).not.toHaveBeenCalled();
});
