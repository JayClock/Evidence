import type { AttributeAST } from '@evidence/schema';
import { expect, it } from 'vitest';
import {
  createPaymentStory,
  createProcurementModel,
} from '../testing/modelFixture.js';
import { resolveStoryTraces } from '../trace/storyResolver.js';
import type { FlowStepTrace } from '../trace/types.js';
import { createStoryIndex, projectStoryFacts } from './flowStoryProjector.js';
import type { BusinessStoryProjection } from './types.js';

function quotePayment() {
  const model = createProcurementModel();
  const story = createPaymentStory();
  model.stories = [story];
  const [sign, request, confirm] = story.steps as [
    (typeof story.steps)[number],
    (typeof story.steps)[number],
    (typeof story.steps)[number],
  ];
  const contract = model.entities.find(({ id }) => id === sign.workObjectRef)!;
  const payment = model.entities.find(
    ({ id }) => id === request.workObjectRef,
  )!;
  const confirmation = model.entities.find(
    ({ id }) => id === confirm.workObjectRef,
  )!;
  if (contract.category !== 'evidence' || payment.category !== 'evidence')
    throw new Error('Expected a contract and a payment request');
  const quote = model.entities.find(({ key }) => key === 'thing.product')!;
  quote.label = '作者报价';
  quote.attributes = [
    {
      name: 'offer_price',
      label: '报价金额',
      meaning: '本次报价',
      valueType: 'money',
      required: true,
      immutable: true,
    },
    {
      name: 'editor',
      label: '报价人',
      meaning: '发布报价的作者',
      valueType: 'string',
      required: true,
    },
    {
      name: 'offer_code',
      label: '报价编号',
      meaning: '公开的报价编号',
      valueType: 'string',
      required: true,
    },
    {
      name: 'available_at',
      label: '报价生效',
      meaning: '报价开始时间',
      valueType: 'timestamp',
      required: true,
    },
    {
      name: 'until_at',
      label: '报价截止',
      meaning: '报价失效时间',
      valueType: 'timestamp',
      required: true,
    },
    {
      name: 'internal_id',
      label: '内部标识',
      meaning: '数据库主键',
      valueType: 'id',
      required: false,
    },
  ];
  const price = { currency: 'CNY', minorUnits: 129900 };
  story.fixtures = [
    {
      id: 'quote',
      workObjectRef: quote.id,
      values: {
        offer_price: price,
        editor: '林玥',
        offer_code: 'Q-013',
        available_at: '2025-12-31T08:00:00+08:00',
        until_at: '2026-01-03T18:00:00+08:00',
        internal_id: '2deedb88-d4a7-4dfe-ad8d-67065f356e00',
      },
    },
  ];
  sign.basedOn = ['quote'];
  sign.values = { ref: 'CT-013' };
  request.values = { ref: 'PAY-013', expired_at: request.values.expired_at! };
  confirm.values = { received: price };
  const money = (name: string, label: string): AttributeAST => ({
    name,
    label,
    meaning: label,
    valueType: 'money',
    keyData: true,
    required: true,
  });
  contract.attributes = [
    contract.attributes![0]!,
    {
      ...money('price', '合同价款'),
      source: {
        kind: 'reference',
        entityRef: quote.id,
        attribute: 'offer_price',
      },
    },
  ];
  payment.attributes = [
    ...payment.attributes!.slice(0, 2),
    {
      ...money('amount_due', '应付金额'),
      source: { kind: 'reference', entityRef: contract.id, attribute: 'price' },
    },
  ];
  confirmation.attributes = [
    confirmation.attributes![0]!,
    {
      ...money('received', '实收金额'),
      source: { kind: 'fact' },
    },
  ];
  const rule = model.rules[0]!;
  model.rules = [rule];
  rule.expression =
    'confirmations.exists(c, c.confirmed_at >= request.started_at && c.confirmed_at <= request.expired_at && c.received == request.amount_due)';
  return {
    model,
    story,
    quote,
    contract,
    payment,
    confirmation,
    rule,
    confirm,
    price,
  };
}

function receiptField(
  projection: BusinessStoryProjection,
  stepId: string,
  name: string,
) {
  const { documentCard } = projection.scenes.find(
    (scene) => scene.stepId === stepId,
  )!;
  return [...documentCard.submittedFields, ...documentCard.systemFields].find(
    (field) => field.name === name,
  )!;
}

it('follows the actual amount through its completion rule and price references to the immutable quote', () => {
  const { model, story, quote, contract, payment, rule } = quotePayment();
  const { projection } = createStoryIndex(model).read(story.id);
  const field = receiptField(projection, 'confirm', 'received');
  expect(field).toMatchObject({ origin: 'submitted', value: '¥1,299.00' });
  expect(field.trail).toEqual([
    {
      kind: 'check',
      title: payment.label,
      fieldName: 'amount_due',
      fieldLabel: '应付金额',
      value: '¥1,299.00',
      date: '2026年1月1日 00:00 UTC',
      referenceCode: 'PAY-013',
      entityId: payment.id,
      stepIndex: 2,
      origin: 'referenced',
      ruleLabel: rule.label,
      depth: 1,
    },
    {
      kind: 'reference',
      title: contract.label,
      fieldName: 'price',
      fieldLabel: '合同价款',
      value: '¥1,299.00',
      date: '2026年1月1日 00:00 UTC',
      referenceCode: 'CT-013',
      entityId: contract.id,
      stepIndex: 1,
      origin: 'referenced',
      depth: 2,
    },
    {
      kind: 'reference',
      title: quote.label,
      fieldName: 'offer_price',
      fieldLabel: '报价金额',
      value: '¥1,299.00',
      date: '2025年12月31日 08:00 UTC+08:00',
      referenceCode: 'Q-013',
      entityId: quote.id,
      origin: 'fixture',
      depth: 3,
      facts: [
        { label: '报价金额', value: '¥1,299.00' },
        { label: '报价人', value: '林玥' },
        { label: '报价编号', value: 'Q-013' },
        { label: '报价生效', value: '2025年12月31日 08:00 UTC+08:00' },
        { label: '报价截止', value: '2026年1月3日 18:00 UTC+08:00' },
      ],
    },
  ]);
  const copied = structuredClone(field);
  expect(copied.trail).toEqual(field.trail);
  expect(
    receiptField(projection, 'confirm', 'confirmed_at'),
  ).not.toHaveProperty('trail');
});

it.each([
  'confirmations.exists(c, c.confirmed_at <= request.expired_at)',
  'confirmations.exists(c, c.received == request.amount_due || true)',
  '!confirmations.exists(c, c.received == request.amount_due)',
  'confirmations.exists(c, c.received.minorUnits + 1 == request.amount_due.minorUnits)',
  'confirmations.exists(c, c.received == request.amount_due && c.received == request.other_due)',
  'confirmations.exists(c, c.received == request.',
])(
  'leaves matching amounts unlinked without an unambiguous completion equality in %s',
  (expression) => {
    const { model, story, rule } = quotePayment();
    rule.expression = expression;
    const { projection } = createStoryIndex(model).read(story.id);
    expect(receiptField(projection, 'confirm', 'received')).not.toHaveProperty(
      'trail',
    );
  },
);

it('resolves a named singleton and lexically bound amount without assuming the recorded values agree', () => {
  const { model, story, rule, payment, confirmation, confirm } = quotePayment();
  rule.bindings = { due: { ref: payment.id }, bank: { ref: confirmation.id } };
  rule.expression =
    'cel.bind(target, due["amount_due"], target == bank.received && bank.confirmed_at <= due.expired_at)';
  confirm.values.received = { currency: 'CNY', minorUnits: 125000 };
  const { projection } = createStoryIndex(model).read(story.id);
  expect(receiptField(projection, 'confirm', 'received')).toMatchObject({
    value: '¥1,250.00',
    trail: [
      { value: '¥1,299.00', kind: 'check' },
      expect.anything(),
      expect.anything(),
    ],
  });
});

it('preserves the linked request instance and refuses ambiguous or missing candidates', () => {
  const { model } = quotePayment();
  const flow = resolveStoryTraces(model)[0]!;
  const [sign, request, confirm] = flow.steps as [
    FlowStepTrace,
    FlowStepTrace,
    FlowStepTrace,
  ];
  const otherRequest = {
    ...request,
    sequence: 3,
    storyId: 'parallel-story',
    stepId: 'parallel-request',
    ref: 'parallel-story#parallel-request',
    instanceLabel: '另一笔同额请求',
    values: { ...request.values, ref: 'PAY-OTHER' },
  };
  const current = { ...confirm, sequence: 4 };
  const project = (confirmationStep: FlowStepTrace, requestStep = request) =>
    receiptField(
      projectStoryFacts(
        {
          ...flow,
          steps: [sign, requestStep, otherRequest, confirmationStep],
        },
        model,
      ),
      'confirm',
      'received',
    );
  expect(project(current).trail?.[0]).toMatchObject({
    referenceCode: 'PAY-013',
    stepIndex: 2,
  });
  expect(
    project({ ...current, basedOn: [otherRequest.ref] }).trail?.[0],
  ).toMatchObject({
    referenceCode: 'PAY-OTHER',
    stepIndex: 3,
    instanceLabel: '另一笔同额请求',
  });
  expect(
    project({ ...current, basedOn: [request.ref, otherRequest.ref] }),
  ).not.toHaveProperty('trail');
  expect(project({ ...current, basedOn: [] })).not.toHaveProperty('trail');
  expect(project(current, { ...request, values: {} })).not.toHaveProperty(
    'trail',
  );
  // A stale reference cannot import a source outside this receipt's causal lineage.
  const stale = {
    ...request,
    receiptFields: {
      amount_due: {
        kind: 'reference' as const,
        source: {
          ref: otherRequest.ref,
          entityRef: sign.entityId,
          attribute: 'price',
        },
      },
    },
  };
  expect(project(current, stale).trail).toHaveLength(1);
});

it('keeps derivation operand order, follows their sources, and omits technical and excluded values', () => {
  const { model, story, quote, contract, payment, confirmation, price } =
    quotePayment();
  for (const attribute of [
    quote.attributes![0]!,
    contract.attributes![1]!,
    payment.attributes![2]!,
    confirmation.attributes![1]!,
  ]) {
    attribute.valueType = 'int';
    attribute.meaning = '单位为人民币分';
  }
  story.fixtures![0]!.values.offer_price = price.minorUnits;
  story.steps[2]!.values.received = price.minorUnits;
  story.steps[1]!.values.count = 1;
  story.steps[1]!.values.internal_id = 'private-key';
  story.steps[1]!.values.excluded = 52;
  payment.attributes!.push(
    {
      name: 'count',
      label: '应付份数',
      meaning: '计费的份数',
      valueType: 'int',
      required: true,
    },
    {
      name: 'internal_id',
      label: '内部标识',
      meaning: '数据库主键',
      valueType: 'id',
      required: false,
    },
    {
      name: 'excluded',
      label: '剔除金额',
      meaning: '排除的金额',
      valueType: 'int',
      required: false,
    },
  );
  const rule = {
    type: 'rule' as const,
    kind: 'derivation' as const,
    id: 'rule.calculate-due',
    contextRef: payment.contextRef!,
    label: '按价计算应付金额',
    description: '价款乘以份数',
    bindings: { terms: { ref: contract.id }, req: { ref: payment.id } },
    expression: 'terms.price * req.count',
    resultType: 'int' as const,
    target: { entityRef: payment.id, attribute: 'amount_due' },
  };
  model.rules.push(rule);
  const amount = payment.attributes![2]!;
  delete amount.source;
  amount.derivedByRuleRef = rule.id;
  const flow = resolveStoryTraces(model)[0]!;
  const [signed, requested, confirmed] = flow.steps as [
    FlowStepTrace,
    FlowStepTrace,
    FlowStepTrace,
  ];
  const evidence = requested.receiptFields?.amount_due;
  if (evidence?.kind !== 'derivation')
    throw new Error('Expected an evaluated derivation');
  const operands = [
    ...evidence.operands,
    {
      ref: requested.ref,
      entityRef: payment.id,
      attribute: 'internal_id',
      binding: 'req',
      value: 'private-key',
    },
    {
      ref: requested.ref,
      entityRef: payment.id,
      attribute: 'excluded',
      binding: 'req',
      value: 52,
      included: false,
    },
  ];
  const projection = projectStoryFacts(
    {
      ...flow,
      steps: [
        signed,
        {
          ...requested,
          receiptFields: { amount_due: { ...evidence, operands } },
        },
        confirmed,
      ],
    },
    model,
  );
  expect(
    receiptField(projection, 'confirm', 'received').trail?.map(
      ({ kind, depth, fieldName, origin }) => [kind, depth, fieldName, origin],
    ),
  ).toEqual([
    ['check', 1, 'amount_due', 'derived'],
    ['operand', 2, 'count', 'submitted'],
    ['operand', 2, 'price', 'referenced'],
    ['reference', 3, 'offer_price', 'fixture'],
  ]);
  expect(
    receiptField(projection, 'request', 'amount_due').trail?.[0]?.ruleLabel,
  ).toBe(rule.label);
});

it('stops a cycle in recorded same-instance derivations', () => {
  const { model, payment, price } = quotePayment();
  payment.attributes!.push({
    name: 'adjusted_due',
    label: '调整金额',
    meaning: '复核后的应付金额',
    valueType: 'money',
    required: true,
    derivedByRuleRef: 'rule.adjusted-due',
  });
  const amount = payment.attributes![2]!;
  delete amount.source;
  amount.derivedByRuleRef = 'rule.amount-due';
  for (const [name, operand] of [
    ['amount_due', 'adjusted_due'],
    ['adjusted_due', 'amount_due'],
  ] as const) {
    model.rules.push({
      type: 'rule',
      kind: 'derivation',
      id: name === 'amount_due' ? 'rule.amount-due' : 'rule.adjusted-due',
      contextRef: payment.contextRef!,
      label: name,
      description: '核算应付金额',
      bindings: { req: { ref: payment.id } },
      expression: `req.${operand}`,
      resultType: 'money',
      target: { entityRef: payment.id, attribute: name },
    });
  }
  const flow = resolveStoryTraces(model)[0]!;
  const [signed, requested, confirmed] = flow.steps as [
    FlowStepTrace,
    FlowStepTrace,
    FlowStepTrace,
  ];
  const recorded = (ruleRef: string, attribute: string) => ({
    kind: 'derivation' as const,
    ruleRef,
    operands: [
      {
        ref: requested.ref,
        entityRef: payment.id,
        attribute,
        binding: 'req',
        value: price,
      },
    ],
  });
  const projection = projectStoryFacts(
    {
      ...flow,
      steps: [
        signed,
        {
          ...requested,
          values: {
            ...requested.values,
            amount_due: price,
            adjusted_due: price,
          },
          receiptFields: {
            amount_due: recorded('rule.amount-due', 'adjusted_due'),
            adjusted_due: recorded('rule.adjusted-due', 'amount_due'),
          },
        },
        confirmed,
      ],
    },
    model,
  );
  expect(
    receiptField(projection, 'request', 'amount_due').trail?.map(
      ({ fieldName, depth }) => [fieldName, depth],
    ),
  ).toEqual([['adjusted_due', 1]]);
});

it('retains the full upstream chain in a long receipt history', () => {
  const { model, contract, price } = quotePayment();
  const flow = resolveStoryTraces(model)[0]!;
  const signed = flow.steps[0]!;
  const amount = contract.attributes![1]!;
  delete amount.source;
  const ruleId = 'rule.roll-forward-price';
  amount.derivedByRuleRef = ruleId;
  model.rules.push({
    type: 'rule',
    kind: 'derivation',
    id: ruleId,
    contextRef: contract.contextRef!,
    label: '结转价款',
    description: '按上期价款结转',
    bindings: { prior: { ref: contract.id } },
    expression: 'prior.price',
    resultType: 'money',
    target: { entityRef: contract.id, attribute: 'price' },
  });
  const steps: FlowStepTrace[] = [];
  for (let sequence = 1; sequence <= 150; sequence++) {
    const previous = steps.at(-1);
    const stepId = `period-${sequence}`;
    steps.push({
      ...signed,
      stepId,
      ref: `payment#${stepId}`,
      sequence,
      values: { price, ref: `CT-${sequence}` },
      basedOn: previous ? [previous.ref] : [],
      receiptFields: previous && {
        price: {
          kind: 'derivation',
          ruleRef: ruleId,
          operands: [
            {
              ref: previous.ref,
              entityRef: contract.id,
              attribute: 'price',
              binding: 'prior',
              value: price,
            },
          ],
        },
      },
    });
  }
  const projection = projectStoryFacts({ ...flow, steps }, model);
  const trail = receiptField(projection, 'period-150', 'price').trail!;
  expect(trail).toHaveLength(149);
  expect(trail[0]).toMatchObject({
    depth: 1,
    stepIndex: 149,
    referenceCode: 'CT-149',
  });
  expect(trail.at(-1)).toMatchObject({
    depth: 149,
    stepIndex: 1,
    referenceCode: 'CT-1',
  });
});
