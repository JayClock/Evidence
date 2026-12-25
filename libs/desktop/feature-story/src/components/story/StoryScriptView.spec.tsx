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
  type StoryBusinessChange,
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
