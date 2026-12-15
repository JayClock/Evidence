import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createDomainGraph, projectStoryFacts } from '@evidence/model-core';
import { fieldFor } from '@evidence/fulfillment';
import { reviewRoute } from '@evidence/desktop-testing/liveDelivery';
import {
  createDesktopStoryFixture,
  storyFlow,
} from '@evidence/desktop-testing/story';
import { StepEngineeringXRay } from './StepEngineeringXRay';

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
  render(<StepEngineeringXRay scene={scene} expanded />);
  expect(screen.getByText('反例 · eligibility · HTTP 422')).toBeVisible();
  expect(screen.getByText('反例 · precondition · HTTP 409')).toBeVisible();
  expect(screen.getByText('反例 · invariant · HTTP 409')).toBeVisible();
});

it('discloses field details, edits the source lock, and opens debug at the step', async () => {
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
    allowedPartyRoleRefs: [flow.steps[1]!.actorRef],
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
  const lockRequestInput = vi.fn(() => true);
  const dispatchIntent = vi.fn(async () => true);
  const openChainDebug = vi.fn();
  render(
    <StepEngineeringXRay
      scene={scene}
      graph={graph}
      expanded
      binding={{ route, selectedForExport: true }}
      quickMutate={{ lockRequestInput }}
      onDispatchIntent={dispatchIntent}
      onOpenChainDebug={openChainDebug}
    />,
  );

  expect(screen.getByText('内部接口')).toBeVisible();
  expect(screen.getByText('role.callback')).toBeVisible();
  expect(screen.getByText('服务端生成')).toBeVisible();
  expect(screen.getByText('已导出契约')).toBeVisible();
  expect(screen.queryByText(attribute.meaning)).toBeNull();
  fireEvent.click(screen.getByText(attribute.name));
  expect(await screen.findByText(attribute.meaning)).toBeVisible();
  expect(screen.getByText('提供方')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '设为入参' }));
  expect(lockRequestInput).toHaveBeenCalledWith(request.id, attribute.name);
  fireEvent.click(screen.getByRole('button', { name: 'AI 设为派生' }));
  expect(dispatchIntent).toHaveBeenCalledWith(
    expect.objectContaining({
      focus: { kind: 'entities', nodeIds: [request.id] },
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: '联调此步' }));
  expect(openChainDebug).toHaveBeenCalledWith(2);
});
