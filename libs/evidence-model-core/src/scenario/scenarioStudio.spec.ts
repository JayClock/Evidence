import { isParticipantEntity } from '@evidence-poc/evidence-schema';
import {
  createPaymentStory,
  createProcurementModel,
} from '../testing/modelFixture.js';
import { createModelSession } from '../session/createModelSession.js';
import { executeOperator } from '../operators/execute.js';
import type { DualOperatorCommand } from '../operators/registry.js';
import { runMutation } from '../testing/runMutation.js';
import { removeAttributeMutator } from '../mutations/attributeMutations.js';
import { deleteRuleMutator } from '../mutations/ruleMutations.js';
import {
  createStory,
  forkStory,
  upsertStoryStep,
} from '../mutations/storyMutations.js';
import { evaluateScenario } from './scenarioStudio.js';

it('evaluates inherited facts, late confirmation, and missing or inconsistent oracle inputs', () => {
  const model = createProcurementModel(),
    story = createPaymentStory();
  createStory(model, story);
  const result = evaluateScenario(model, story.id);
  expect(result[0].values.total_minor_units).toBe(200);
  expect(
    result[2].rules.find((rule) => rule.ruleRef === 'rule.payment-completed')
      ?.value,
  ).toBe(true);
  const late = '2026-01-01T02:00:00Z';
  forkStory(model, {
    id: 'late',
    title: '逾期付款',
    forkedFrom: { storyId: story.id, stepId: 'request' },
    steps: [
      {
        ...story.steps[2],
        asOf: late,
        basedOn: ['payment#request'],
        values: { ...story.steps[2].values, confirmed_at: late },
      },
    ],
  });
  expect(
    evaluateScenario(model, 'late')[2].rules.find(
      (r) => r.ruleRef === 'rule.payment-completed',
    )?.value,
  ).toBe(false);
  const first = {
    ...story.steps[0],
    values: { ...story.steps[0].values, total_minor_units: 999 },
  };
  upsertStoryStep(model, story.id, first);
  expect(evaluateScenario(model, 'late')[0].gaps.join()).toContain('不一致');
  upsertStoryStep(model, story.id, { ...first, values: {} });
  expect(evaluateScenario(model, 'late')[0].gaps.join()).toContain('采购数量');
  expect(evaluateScenario(model, 'absent')).toEqual([]);
});

it.each(['basedOn', 'pathParameters'] as const)(
  'passes registration facts to dependent evidence through %s',
  (dependency) => {
    const model = createProcurementModel();
    const product = model.entities
      .filter(isParticipantEntity)
      .find(({ id }) => id === 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337')!;
    product.lifecycle = 'creatable';
    product.attributes!.push({
      name: 'unit_price_minor_units',
      label: '商品单价',
      meaning: '商品单价的最小货币单位整数金额',
      valueType: 'int',
      required: true,
    });
    const total = model.rules.find(({ id }) => id === 'rule.contract-total')!;
    total.bindings.product = { ref: product.id };
    total.expression = 'contract.quantity * product.unit_price_minor_units';

    const story = createPaymentStory();
    const [sign] = story.steps;
    createStory(model, {
      ...story,
      steps: [
        {
          id: 'register',
          sequence: 1,
          workObjectRef: product.id,
          actorRef: sign.actorRef,
          activity: '登记',
          asOf: sign.asOf,
          basedOn: [],
          values: { product_code: 'P-001', unit_price_minor_units: 125 },
        },
        {
          ...sign,
          sequence: 2,
          ...(dependency === 'basedOn'
            ? { basedOn: ['register'] }
            : {
                pathParameters: {
                  productId: { stepRef: 'register', jsonpath: '$.id' },
                },
              }),
        },
      ],
    });
    const [registration, contract] = evaluateScenario(model, story.id);
    expect(registration).toMatchObject({
      ref: 'payment#register',
      values: { product_code: 'P-001', unit_price_minor_units: 125 },
      gaps: [],
    });
    expect(contract).toMatchObject({
      ref: 'payment#sign',
      values: { total_minor_units: 250 },
      rules: [{ ruleRef: total.id, value: 250 }],
      gaps: [],
    });

    product.lifecycle = 'readonly';
    expect(() => evaluateScenario(model, story.id)).toThrow(
      "Unknown work object at 'payment#register'",
    );
  },
);

it('rolls back broken dependencies and fork anchors and records edits in session history', () => {
  const document = createProcurementModel();
  const story = createPaymentStory();
  document.stories.push(story);
  const fork = executeOperator(
    document,
    {
      operator: 'fork_story',
      input: {
        id: 'child',
        title: '子故事',
        forkedFrom: {
          storyId: story.id,
          stepId: 'confirm',
          triggerRuleRef: 'rule.payment-completed',
        },
        steps: [{ ...story.steps[2], basedOn: ['payment#confirm'] }],
      },
    },
    { source: 'agent' },
  );
  const before = fork.document;
  const session = createModelSession({ document: before });
  const rejected: DualOperatorCommand[] = [
    { operator: 'delete_story', input: { storyId: story.id } },
    {
      operator: 'remove_story_step',
      input: { storyId: story.id, stepId: 'confirm' },
    },
    {
      operator: 'delete_entities',
      input: {
        entityIds: ['462c8452-5d3d-53b2-a9a6-e4450c3c83f1'],
        cascade: true,
      },
    },
    {
      operator: 'reorder_story_steps',
      input: { storyId: story.id, stepIds: ['confirm', 'request', 'sign'] },
    },
  ];
  for (const command of rejected) {
    expect(() => session.dispatch(command)).toThrow();
    expect(session.getDocument()).toBe(before);
  }
  expect(() =>
    runMutation(before, (draft) =>
      removeAttributeMutator(
        draft,
        '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        'paid_minor_units',
        { cascade: true },
      ),
    ),
  ).toThrow();
  expect(() =>
    runMutation(before, (draft) =>
      deleteRuleMutator(draft, 'rule.payment-completed', { cascade: true }),
    ),
  ).toThrow();
  session.dispatch({
    operator: 'replace_story',
    input: { story: { ...before.stories[1], title: '逾期' } },
  });
  expect(session.undo()).toBe(true);
  expect(session.getDocument().stories[1].title).toBe('子故事');
  expect(session.redo()).toBe(true);
  expect(session.getDocument().stories[1].title).toBe('逾期');
  session.dispatch({ operator: 'delete_story', input: { storyId: 'child' } });
  session.dispatch({
    operator: 'remove_story_step',
    input: { storyId: story.id, stepId: 'confirm' },
  });
  expect(session.getDocument().stories[0].steps).toHaveLength(2);
});
