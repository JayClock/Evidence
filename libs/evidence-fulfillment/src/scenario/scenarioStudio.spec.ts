import { isParticipantEntity, type DomainStoryAST } from '@evidence/schema';
import { resolveStoryTraces } from '@evidence/model-core';
import {
  createCapabilityModel,
  createFinanceReplayFixture,
  createPaymentStory,
  createProcurementModel,
  fixtureRuleOfKind,
} from '@evidence/model-core/testing';
import { evaluateScenario } from './scenarioStudio.js';

it('evaluates inherited facts, late confirmation, and missing or inconsistent oracle inputs', () => {
  const model = createProcurementModel(),
    story = createPaymentStory();
  const request = story.steps[1]!;
  model.entities
    .find((e) => e.id === request.workObjectRef)!
    .attributes!.find((a) => a.name === 'expired_at')!.derivedByRuleRef =
    'rule.cutoff';
  model.rules.push({
    ...fixtureRuleOfKind(model.rules[1], 'derivation'),
    id: 'rule.cutoff',
    bindings: { now: { type: 'timestamp' } },
    expression: 'now + duration("1h")',
    resultType: 'timestamp',
    target: { entityRef: request.workObjectRef, attribute: 'expired_at' },
  });
  model.stories.push(story);
  const result = evaluateScenario(model, story.id);
  expect(result[0].values.total_minor_units).toBe(200);
  expect(
    result[2].rules.find((rule) => rule.ruleRef === 'rule.payment-completed')
      ?.value,
  ).toBe(true);
  const late = '2026-01-01T02:00:00Z';
  model.stories.push({
    type: 'story',
    kind: 'breach_branch',
    id: 'late',
    title: '逾期付款',
    primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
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
  story.steps[0] = first;
  expect(evaluateScenario(model, 'late')[0].gaps.join()).toContain('不一致');
  story.steps[0] = { ...first, values: {} };
  expect(evaluateScenario(model, 'late')[0].gaps.join()).toContain('采购数量');
  expect(evaluateScenario(model, 'absent')).toEqual([]);
});

it('prepares the same exact integer and duration facts in Story previews and fulfillment', () => {
  const model = createProcurementModel();
  const story = createPaymentStory();
  const sign = story.steps[0]!;
  const contract = model.entities.find(({ id }) => id === sign.workObjectRef)!;
  contract.attributes!.push(
    {
      name: 'elapsed',
      label: 'Elapsed',
      meaning: 'Measured duration',
      valueType: 'duration',
      required: true,
    },
    {
      name: 'adjusted_elapsed',
      label: 'Adjusted elapsed',
      meaning: 'Measured duration plus one nanosecond',
      valueType: 'duration',
      required: true,
      derivedByRuleRef: 'rule.adjusted-elapsed',
    },
  );
  const total = fixtureRuleOfKind(
    model.rules.find(({ id }) => id === 'rule.contract-total'),
    'derivation',
  );
  total.expression = 'contract.quantity + 1';
  model.rules.push({
    ...total,
    id: 'rule.adjusted-elapsed',
    expression: 'contract.elapsed + duration("1ns")',
    resultType: 'duration',
    target: { entityRef: sign.workObjectRef, attribute: 'adjusted_elapsed' },
  });
  sign.values = { quantity: '9223372036854775806', elapsed: '1ns' };
  story.steps = [sign];
  model.stories = [story];

  const expected = {
    ...sign.values,
    total_minor_units: '9223372036854775807',
    adjusted_elapsed: '0.000000002s',
  };
  expect(resolveStoryTraces(model)[0]?.steps[0]?.values).toMatchObject(
    expected,
  );
  expect(evaluateScenario(model, story.id)[0]).toMatchObject({
    status: 201,
    values: expected,
    gaps: [],
  });

  sign.values.elapsed = 'bad duration';
  expect(resolveStoryTraces(model)[0]?.steps[0]?.values).not.toHaveProperty(
    'adjusted_elapsed',
  );
  expect(evaluateScenario(model, story.id)[0]).toMatchObject({
    status: 422,
    gaps: [expect.stringContaining('must be a CEL duration string')],
  });
});

it('passes modeled registration facts through basedOn, not arbitrary path parameters', () => {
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
        basedOn: ['payment#register'],
      },
    ],
  };
  const forked = structuredClone(model);
  forked.stories.push(authored, {
    type: 'story',
    kind: 'breach_branch',
    id: 'branch',
    title: '分支',
    primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    forkedFrom: { storyId: story.id, stepId: sign.id },
    steps: [{ ...sign, id: 'branch-sign', basedOn: ['payment#register'] }],
  });
  const [contract] = evaluateScenario(forked, 'branch');
  expect(contract).toMatchObject({
    ref: 'payment#sign',
    values: { total_minor_units: 250 },
    rules: [{ ruleRef: total.id, value: 250 }],
    gaps: [],
  });

  const authoredSign = authored.steps[0]!;
  authoredSign.pathParameters = {
    productId: { stepRef: 'register', jsonpath: '$.id' },
  };
  expect(evaluateScenario(forked, 'branch')[0]).toMatchObject({
    status: 422,
    bindingDiagnostic: {
      allowedBasedOn: expect.arrayContaining(['register']),
      allowedPathParameters: [],
      issues: [
        {
          code: 'unknown_path_parameter',
          parameter: 'productId',
          reference: 'register',
        },
      ],
    },
  });
  delete authoredSign.pathParameters;

  const fixture = forked.stories[0]!.fixtures![0]!;
  delete fixture.values.unit_price_minor_units;
  const [incomplete] = evaluateScenario(forked, 'branch');
  expect(incomplete.gaps.join()).toContain(
    '领域前提 payment#register：尚未输入【商品.商品单价】',
  );
  expect(incomplete.status).toBe(422);
  expect(incomplete.gaps.join()).toContain('缺少前置用例');
  const registeredProduct = forked.entities
    .filter(isParticipantEntity)
    .find(({ id }) => id === product.id)!;

  registeredProduct.contextRef = 'b95b73ab-2230-4aa5-83e8-48b7070fb50d';
  expect(() => evaluateScenario(forked, 'branch')).toThrow(
    "Unknown fixture work object at 'payment#register'",
  );
});

it('replays full and partial-then-remainder branches on the same request without re-booking income', () => {
  const { model, payment, handoff, financeRule, confirmationRef, requestRef } =
    createFinanceReplayFixture('installments');
  const original = structuredClone(payment);
  const full = evaluateScenario(model, payment.id);
  expect(
    full
      .filter(({ evidence }) => evidence?.location.entityRef === requestRef)
      .map(({ evidence }) => evidence?.instanceId),
  ).toEqual(['payment-one']);
  expect(
    full
      .filter(
        ({ evidence }) => evidence?.location.entityRef === confirmationRef,
      )
      .map(({ values }) => values.paid_minor_units),
  ).toEqual([200]);
  expect(full.at(-1)).toMatchObject({
    values: { recognized_minor_units: 200 },
    gaps: [],
  });

  const remedy = model.stories.find(({ id }) => id === 'remainder')!;
  const supplement = remedy.steps[1]!;
  supplement.pathParameters = {
    salesPaymentRequestId: { stepRef: 'bogus#request', jsonpath: '$.id' },
  };
  supplement.basedOn = ['bogus#request', 'partial'];
  expect(
    evaluateScenario(model, remedy.id).find(
      ({ ref }) => ref === 'remainder#remainder',
    ),
  ).toMatchObject({
    status: 422,
    bindingDiagnostic: {
      location: { storyId: 'remainder', stepId: 'remainder' },
      allowedBasedOn: expect.arrayContaining(['payment#request', 'partial']),
      issues: expect.arrayContaining([
        expect.objectContaining({
          code: 'invalid_reference',
          reference: 'bogus#request',
        }),
        expect.objectContaining({
          code: 'unknown_path_parameter',
          parameter: 'salesPaymentRequestId',
        }),
      ]),
    },
  });
  supplement.basedOn = ['payment#request', 'partial'];
  delete supplement.pathParameters;
  const branch = evaluateScenario(model, remedy.id);
  expect(branch.map(({ ref }) => ref)).toEqual([
    'payment#sign',
    'payment#request',
    'remainder#partial',
    'remainder#remainder',
    'remainder#handoff',
  ]);
  expect(branch.flatMap(({ gaps }) => gaps)).toEqual([]);
  expect(branch[1]?.evidence?.instanceId).toBe('payment-one');
  expect(branch.slice(2, 4)).toMatchObject([
    {
      values: { paid_minor_units: 40 },
      evidence: { parentInstanceIds: ['payment-one'] },
      rules: [{ ruleRef: 'rule.payment-completed', value: false }],
    },
    {
      values: { paid_minor_units: 160 },
      evidence: {
        parentInstanceIds: ['payment-one', 'receipt-partial'],
        requestTransitions: [
          {
            requestInstanceId: 'payment-one',
            nextState: 'completed',
            matchedRuleRefs: ['rule.payment-completed'],
          },
        ],
      },
      rules: [{ ruleRef: 'rule.payment-completed', value: true }],
    },
  ]);
  expect(
    branch.filter(
      ({ evidence }) => evidence?.location.entityRef === handoff.workObjectRef,
    ),
  ).toMatchObject([
    {
      values: { recognized_minor_units: 200 },
      rules: [{ ruleRef: financeRule, value: 200 }],
    },
  ]);
  expect(payment).toEqual(original);
});

it('requires an explicit choice among three equally sized historical payment requests', () => {
  const { model, payment, requestRef } =
    createFinanceReplayFixture('installments');
  model.relationships.find(
    ({ id }) => id === 'relation.request-references-contract',
  )!.sourceCardinality = { min: 0, max: 'many' };
  const sign = payment.steps[0]!;
  const request = payment.steps[1]!;
  const confirmation = payment.steps[2]!;
  const guard = 'rule.choose-one-request';
  model.rules.push({
    type: 'rule',
    id: guard,
    kind: 'eligibility',
    label: '检验原请款',
    description: '入账需要唯一请款依据',
    contextRef: payment.primaryContextRef,
    trigger: { event: 'before_emit', subjectRef: confirmation.workObjectRef },
    bindings: { request: { ref: requestRef } },
    expression: 'request.requested_minor_units > 0',
    resultType: 'bool',
  });
  const choice = {
    ...confirmation,
    sequence: 5,
    basedOn: ['request', 'prior-two', 'prior-three'],
  };
  model.stories.push({
    ...payment,
    id: 'history',
    title: '请款历史',
    steps: [
      sign,
      request,
      {
        ...request,
        id: 'prior-two',
        sequence: 3,
        values: { ...request.values, id: 'payment-two' },
      },
      {
        ...request,
        id: 'prior-three',
        sequence: 4,
        values: { ...request.values, id: 'payment-three' },
      },
      choice,
    ],
  });
  const ambiguous = evaluateScenario(model, 'history');
  expect(ambiguous.at(-1)).toMatchObject({
    status: 422,
    rejectedByRuleRef: guard,
    bindingDiagnostic: {
      binding: { alias: 'request', entityRef: requestRef, matchedCount: 3 },
      candidates: [
        {
          instanceId: 'payment-one',
          occurrences: [{ stepRef: 'history#request' }],
        },
        {
          instanceId: 'payment-two',
          occurrences: [{ stepRef: 'history#prior-two' }],
        },
        {
          instanceId: 'payment-three',
          occurrences: [{ stepRef: 'history#prior-three' }],
        },
      ],
    },
  });
  choice.basedOn = ['prior-two'];
  const fixed = evaluateScenario(model, 'history');
  expect(fixed.at(-1)).toMatchObject({
    status: 201,
    gaps: [],
    evidence: {
      parentInstanceIds: ['payment-two'],
      requestTransitions: [
        { requestInstanceId: 'payment-two', nextState: 'completed' },
      ],
    },
    rules: [
      { ruleRef: guard, value: true },
      { ruleRef: 'rule.payment-completed', value: true },
    ],
  });
  expect(
    fixed
      .slice(1, 4)
      .map(({ values }) => [values.requested_minor_units, values.started_at]),
  ).toEqual(Array.from({ length: 3 }, () => [200, request.asOf]));
});

it('reports a rejected draft fact as a rehearsal gap', () => {
  const model = createProcurementModel();
  const story = createPaymentStory();
  const sign = story.steps[0]!;
  const guard = {
    ...fixtureRuleOfKind(model.rules[0], 'completion'),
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
      values: { ...sign.values, quantity: 0 },
      expect: { '$.failedRuleRef': guard.id },
    },
  ];
  model.stories = [story];
  expect(evaluateScenario(model, story.id)).toMatchObject([
    {
      status: 422,
      rejectedByRuleRef: guard.id,
      values: {},
      gaps: [expect.stringContaining('HTTP 422')],
    },
  ]);
});

it('replays operation outputs through the declared capability', () => {
  const model = createCapabilityModel();
  const story = createPaymentStory();
  const sign = story.steps[0]!;
  sign.values.assessment = 'price-a';
  story.steps = [sign];
  model.stories = [story];
  expect(evaluateScenario(model, story.id)).toMatchObject([
    {
      status: 201,
      values: { quantity: 2, assessment: 'price-a', total_minor_units: 200 },
      gaps: [],
    },
  ]);
});
