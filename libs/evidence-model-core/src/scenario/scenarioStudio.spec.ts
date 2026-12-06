import {
  isParticipantEntity,
  type DomainStoryAST,
} from '@evidence-poc/evidence-schema';
import {
  createCapabilityModel,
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

it('maps authored evidence IDs across a read step and its causal descendants', () => {
  const model = createProcurementModel();
  const story = createPaymentStory();
  const [sign, request, receipt] = story.steps;
  for (const step of story.steps) {
    model.entities
      .find(({ id }) => id === step.workObjectRef)!
      .attributes!.push({
        name: 'id',
        label: '主键',
        meaning: '实例标识',
        valueType: 'id',
        required: true,
      });
    step.values.id = `sample-${step.id}`;
  }
  story.steps.splice(1, 0, {
    ...sign!,
    id: 'read',
    sequence: 2,
    expectedStatus: 200,
    basedOn: [sign!.id],
  });
  request!.sequence = 3;
  request!.basedOn = ['read'];
  delete request!.values.expired_at;
  receipt!.sequence = 4;
  model.stories.push(story);
  const evaluated = evaluateScenario(model, story.id);
  expect(evaluated.map(({ status, gaps }) => ({ status, gaps }))).toEqual(
    [201, 200, 201, 201].map((status) => ({ status, gaps: [] })),
  );
  expect(evaluated.map(({ values }) => values.id)).toEqual([
    sign!.values.id,
    sign!.values.id,
    request!.values.id,
    receipt!.values.id,
  ]);
});

it('evaluates inherited facts, late confirmation, and missing or inconsistent oracle inputs', () => {
  const model = createProcurementModel(),
    story = createPaymentStory();
  const request = story.steps[1]!;
  model.entities
    .find((e) => e.id === request.workObjectRef)!
    .attributes!.find((a) => a.name === 'expired_at')!.derivedByRuleRef =
    'rule.cutoff';
  model.rules.push({
    ...model.rules[1]!,
    id: 'rule.cutoff',
    bindings: { now: { type: 'timestamp' } },
    expression: 'now + duration("1h")',
    resultType: 'timestamp',
    target: { entityRef: request.workObjectRef, attribute: 'expired_at' },
  });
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
    const authored: DomainStoryAST = {
      ...story,
      fixtures: [
        {
          id: 'register',
          workObjectRef: product.id,
          values: { product_code: 'P-001', unit_price_minor_units: 125 },
        },
      ],
      steps: [
        {
          ...sign,
          ...(dependency === 'basedOn'
            ? { basedOn: ['payment#register'] }
            : {
                pathParameters: {
                  productId: { stepRef: 'payment#register', jsonpath: '$.id' },
                },
              }),
        },
      ],
    };
    const { document: created } = executeOperator(
      model,
      {
        operator: 'create_scenario',
        input: {
          title: story.id,
          steps: authored.steps,
          fixtures: authored.fixtures,
        },
      },
      { source: 'ui' },
    );
    const { document: copyResult } = executeOperator(
      created,
      {
        operator: 'copy_scenario',
        input: { storyId: story.id, title: 'copy' },
      },
      { source: 'ui' },
    );
    const copied = structuredClone(copyResult);

    forkStory(copied, {
      id: 'branch',
      title: '分支',
      forkedFrom: { storyId: story.id, stepId: sign.id },
      steps: [{ ...sign, id: 'branch-sign', basedOn: ['payment#register'] }],
    });
    const [contract] = evaluateScenario(copied, 'branch');
    expect(evaluateScenario(copied, 'copy')[0]?.values.total_minor_units).toBe(
      250,
    );
    expect(contract).toMatchObject({
      ref: 'payment#sign',
      values: { total_minor_units: 250 },
      rules: [{ ruleRef: total.id, value: 250 }],
      gaps: [],
    });

    const fixture = copied.stories[0]!.fixtures![0]!;
    delete fixture.values.unit_price_minor_units;
    const [incomplete] = evaluateScenario(copied, 'branch');
    expect(incomplete.gaps.join()).toContain(
      '领域前提 payment#register：尚未输入【商品.商品单价】',
    );
    expect(incomplete.status).toBe(422);
    expect(incomplete.gaps.join()).toContain('缺少前置用例');
    const registeredProduct = copied.entities
      .filter(isParticipantEntity)
      .find(({ id }) => id === product.id)!;

    registeredProduct.contextRef = 'b95b73ab-2230-4aa5-83e8-48b7070fb50d';
    expect(() => evaluateScenario(copied, 'branch')).toThrow(
      "Unknown fixture work object at 'payment#register'",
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

it('executes negative guard attempts locally and compares rejection assertions', () => {
  const model = createProcurementModel();
  const story = createPaymentStory();
  const sign = story.steps[0]!;
  const guard = {
    ...model.rules[0]!,
    id: 'rule.minimum',
    kind: 'eligibility' as const,
    trigger: { event: 'before_emit' as const, subjectRef: sign.workObjectRef },
    bindings: { contract: { ref: sign.workObjectRef } },
    expression: 'contract.quantity > 0',
  };
  model.rules.push(guard);
  story.steps = [
    {
      ...sign,
      inputs: { quantity: 0 },
      expectedStatus: 422,
      expect: { '$.failedRuleRef': guard.id },
    },
  ];
  model.stories = [story];
  expect(evaluateScenario(model, story.id)).toMatchObject([
    { status: 422, rejectedByRuleRef: guard.id, values: {}, gaps: [] },
  ]);
  guard.expression = 'true';
  expect(evaluateScenario(model, story.id)[0]?.gaps.join()).toContain(
    '模型缺少对应前置守卫规则',
  );
});

it('replays operation outputs and checks the identity of an expected capability rejection', () => {
  const model = createCapabilityModel();
  const story = createPaymentStory();
  const sign = story.steps[0]!;
  sign.values.assessment = 'price-a';
  story.steps = [
    {
      ...sign,
      id: 'expired',
      expectedStatus: 409,
      expect: {
        capabilityError: {
          roleKey: 'role.pricing',
          operation: 'assess',
          errorCode: 'PRICE_EXPIRED',
        },
      },
      values: {},
    },
    { ...sign, sequence: 2 },
  ];
  model.stories = [story];
  expect(evaluateScenario(model, story.id)).toMatchObject([
    { status: 409, values: {}, gaps: [] },
    {
      status: 201,
      values: { quantity: 2, assessment: 'price-a', total_minor_units: 200 },
      gaps: [],
    },
  ]);
});
