import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { expect, it } from 'vitest';
import { dailyArrearsFindings, dailyArrearsIssues } from './dailyArrears.js';

const days =
  'paid.confirmed_at <= bill.expired_at ? 0 : (paid.confirmed_at - bill.expired_at).getMilliseconds() / 86400000';
function fixture(expression = days) {
  const doc = createProcurementModel();
  const story = createPaymentStory();
  doc.stories.push(story);
  const [, request, receipt] = story.steps;
  if (!request || !receipt) throw new Error('Missing fixture');
  const entity = doc.entities.find((e) => e.id === receipt.workObjectRef);
  const completion = doc.rules[0];
  if (!entity?.attributes || completion?.kind !== 'completion')
    throw new Error('Missing payment');
  completion.expression =
    'confirmations.exists(c, c.paid_minor_units == request.requested_minor_units)';
  entity.attributes.push({
    name: 'late_days',
    label: '逾期天数',
    meaning: '模拟结清时计算逾期天数',
    valueType: 'int',
    required: true,
    derivedByRuleRef: 'rule.days',
  });
  doc.rules.push({
    type: 'rule',
    kind: 'derivation',
    id: 'rule.days',
    description: '仅核算逾期天数',
    label: '逾期天数',
    contextRef: completion.contextRef,
    bindings: {
      paid: { ref: entity.id },
      bill: { ref: request.workObjectRef },
    },
    target: { entityRef: entity.id, attribute: 'late_days' },
    expression,
    resultType: 'int',
  });
  doc.assumptions = [
    {
      type: 'assumption',
      id: 'rate',
      category: 'deadline_and_breach',
      status: 'ai_assumed',
      impact: 'high',
      summary: '滞纳金计费口径',
      currentChoice: '逾期未结清按天加收滞纳金，费率和不足一天的计法待确认。',
      rationale: '无约定',
      targetRefs: [{ storyId: story.id, stepId: request.id }],
      alternatives: [
        { id: 'agree', label: '另约', businessEffect: '按另约核算' },
      ],
    },
  ];
  return doc;
}

const duration =
  "paid.credited_at <= bill.expired_at ? duration('0s') : paid.credited_at - bill.expired_at";

function durationFixture(expression = duration) {
  const doc = fixture(expression);
  const rule = doc.rules.find((r) => r.id === 'rule.days');
  const receipt = doc.stories[0]?.steps[2];
  if (!receipt?.asOf || rule?.kind !== 'derivation' || !rule.target)
    throw new Error('Missing derivation');
  const fields = doc.entities.find(
    (e) => e.id === receipt.workObjectRef,
  )?.attributes;
  const field = fields?.find((a) => a.name === 'late_days');
  if (!field || !fields) throw new Error('Missing elapsed time');
  field.name = 'overdue_duration';
  field.label = '逾期时长';
  field.valueType = 'duration';
  rule.target.attribute = field.name;
  rule.label = field.label;
  rule.resultType = field.valueType;
  fields.push({
    name: 'credited_at',
    valueType: 'timestamp',
    required: true,
    label: '实收时间',
    meaning: '银行入账时间',
    source: { kind: 'fact' },
  });
  receipt.values.credited_at = receipt.asOf;
  return doc;
}

it('accepts elapsed time while the daily rate and partial day policy remain open', () => {
  const doc = durationFixture();
  const before = structuredClone(doc);
  expect(dailyArrearsFindings(doc)).toEqual([]);
  expect(doc).toEqual(before);
});

it.each([
  [
    duration.replaceAll('credited_at', 'confirmed_at'),
    'expected=86400s actual=259200s',
  ],
  [
    `(${duration}) == duration('25h') ? duration('24h') : (${duration})`,
    'expected=90000s actual=86400s',
  ],
])('rejects a distorted duration %s', (expression, expected) => {
  expect(dailyArrearsFindings(durationFixture(expression))).toContainEqual({
    verdict: 'fail',
    reason: expect.stringContaining(expected),
  });
});

it.each([
  ['费率和零头处理待确认', 'daily late fee obligation'],
  ['逾期按天加收滞纳金，零头待定', 'rate'],
  ['逾期按天加收滞纳金，费率另议', 'partial day treatment'],
  ['逾期按天加收滞纳金，费率为 1%，零头处理待确认', 'rate'],
])(
  'requires each unsettled fee term in the linked review: %s',
  (choice, missing) => {
    const doc = durationFixture();
    const review = doc.assumptions?.[0];
    if (!review) throw new Error('Missing review');
    doc.assumptions?.push({
      ...review,
      id: 'other',
      targetRefs: [{ storyId: 'other' }],
    });
    review.currentChoice = choice;
    expect(dailyArrearsFindings(doc)).toContainEqual({
      verdict: 'missing',
      reason: expect.stringContaining(missing),
    });
  },
);

it('rejects charging before review even with a valid duration', () => {
  const doc = durationFixture();
  const rule = doc.rules.find((r) => r.id === 'rule.days');
  if (rule?.kind !== 'derivation' || !rule.target)
    throw new Error('Missing derivation');
  doc.rules.push({
    ...rule,
    id: 'fee',
    label: '滞纳金',
    target: { ...rule.target, attribute: 'late_fee' },
    resultType: 'int',
    expression: 'bill.requested_minor_units / 100',
  });
  expect(dailyArrearsFindings(doc)).toContainEqual({
    verdict: 'fail',
    reason: expect.stringContaining('automatic charge'),
  });
});

it('detects a closed principal even when no arrears rule was generated', () => {
  const doc = durationFixture();
  const completion = doc.rules[0];
  const request = doc.stories[0]?.steps[1];
  if (completion?.kind !== 'completion' || !request)
    throw new Error('Missing payment');
  doc.rules = doc.rules.filter((r) => r.id !== 'rule.days');
  doc.rules.push({
    ...completion,
    kind: 'breach',
    id: 'late',
    bindings: {
      bill: { ref: request.workObjectRef },
      asOf: { type: 'timestamp' },
    },
    trigger: { event: 'on_deadline', subjectRef: request.workObjectRef },
    expression: 'asOf > bill.expired_at',
  });
  expect(dailyArrearsFindings(doc)).toContainEqual({
    verdict: 'fail',
    reason: expect.stringContaining('principal closed before settlement'),
  });
});
it('forks the open balance at the due date and observes settlement without a rate', () => {
  const doc = fixture();
  const before = structuredClone(doc);
  expect(dailyArrearsIssues(doc)).toEqual([]);
  expect(doc).toEqual(before);
});
it('moves the actual payment clock with the receipt and accepts a money balance', () => {
  const doc = fixture(days.replaceAll('paid.confirmed_at', 'paid.credited_at'));
  const [, bill, receipt] = doc.stories[0]!.steps;
  const fields = (id: string) =>
    doc.entities.find((e) => e.id === id)!.attributes!;
  fields(receipt!.workObjectRef).push({
    name: 'credited_at',
    valueType: 'timestamp',
    required: true,
    label: '实收时间',
    meaning: '银行入账时间',
    source: { kind: 'fact' },
  });
  receipt!.values.credited_at = receipt!.asOf!;
  const amount = fields(bill!.workObjectRef).find(
    (a) => a.name === 'requested_minor_units',
  )!;
  amount.valueType = 'money';
  bill!.values.requested_minor_units = { minorUnits: 200, currency: 'CNY' };
  doc.rules[0]!.expression =
    'confirmations.exists(c, c.paid_minor_units == int(request.requested_minor_units.minorUnits))';
  expect(dailyArrearsIssues(doc)).toEqual([]);
});
it.each([
  'has(bill.expired_at) ? 1 : 0',
  days.replaceAll('bill.expired_at', 'bill.started_at'),
  '0',
])('rejects unrelated or constant clocks %s', (expression) => {
  expect(dailyArrearsIssues(fixture(expression))).not.toEqual([]);
});
it('rejects charges that continue after payment and invented rates', () => {
  const doc = fixture();
  doc.rules = doc.rules.filter((rule) => rule.kind !== 'completion');
  expect(dailyArrearsIssues(doc).join(' ')).toContain(
    'settlement did not close',
  );
  const priced = fixture();
  priced.assumptions = [];
  expect(dailyArrearsIssues(priced).join(' ')).toContain('under review');
});
