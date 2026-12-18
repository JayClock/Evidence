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

function provisionalDraft() {
  const doc = durationFixture();
  const fee = doc.assumptions?.[0];
  const receipt = doc.stories[0]?.steps[2];
  if (!fee || !receipt) throw new Error('Missing payment');
  const entity = doc.entities.find((e) => e.id === receipt.workObjectRef);
  if (!entity?.attributes) throw new Error('Missing confirmation');
  entity.attributes = entity.attributes.filter(
    (a) => a.name !== 'overdue_duration',
  );
  doc.rules = doc.rules.filter((r) => r.id !== 'rule.days');
  const due = {
    ...structuredClone(fee),
    id: 'cutoff',
    summary: '月结付款截止时间未约定',
    currentChoice: '演练暂按 01:00 截止，请确认付款截止时间。',
  };
  doc.assumptions = [fee, due];
  return { doc, fee, due, receipt };
}

it('accepts a first draft with a linked provisional cutoff and actual payment evidence', () => {
  const { doc } = provisionalDraft();
  expect(dailyArrearsFindings(doc)).toEqual([]);
});

it.each([
  'confirmed',
  'conflict',
  'unrelated',
  'no sample',
  'no gap',
  'wrong impact',
])(
  'requires a duration when the deadline has no linked provisional decision: %s',
  (scenario) => {
    const { doc, due } = provisionalDraft();
    if (scenario === 'confirmed') due.status = 'user_confirmed';
    if (scenario === 'conflict')
      doc.assumptions?.push({
        ...due,
        id: 'decision',
        status: 'user_confirmed',
        summary: '已确认月结截止时间',
        currentChoice: '01:00',
      });
    if (scenario === 'unrelated')
      due.targetRefs = [{ storyId: 'other', stepId: 'request' }];
    if (scenario === 'no sample') due.currentChoice = '付款截止时间已约定。';
    if (scenario === 'no gap') {
      due.summary = '付款截止时间';
      due.currentChoice = '演练采用已约定的截止时间，费率待确认。';
    }
    if (scenario === 'wrong impact') due.impact = 'low';
    expect(dailyArrearsIssues(doc).join(' ')).toContain(
      'missing derived overdue duration',
    );
  },
);

it('still requires the actual receipt time, an open principal and unpriced terms in the provisional draft', () => {
  const { doc, fee, receipt } = provisionalDraft();
  delete receipt.values.credited_at;
  expect(dailyArrearsFindings(doc)).not.toEqual([]);
  receipt.values.credited_at = '2026-01-01T01:00:00Z';
  expect(dailyArrearsIssues(doc).join(' ')).toContain('future actual payment');
  if (!receipt.asOf) throw new Error('Missing confirmation time');
  receipt.values.credited_at = receipt.asOf;
  fee.currentChoice += '暂按每日50元。';
  expect(dailyArrearsFindings(doc)).toContainEqual({
    verdict: 'fail',
    reason: expect.stringContaining('fixed rate'),
  });
  fee.currentChoice =
    '逾期未结清按天加收滞纳金，费率和不足一天的计法待确认。每日50元仅供演练。';
  expect(dailyArrearsFindings(doc)).toEqual([]);
});

it('accepts elapsed time while the daily rate and partial day policy remain open', () => {
  const doc = durationFixture();
  const before = structuredClone(doc);
  expect(dailyArrearsFindings(doc)).toEqual([]);
  expect(doc).toEqual(before);
});

it.each([
  '确认日费率与不足一天计法前暂停自动算费',
  '费率和计日方式待确认，演练暂不计费',
  '费率与取整待确认期间暂停自动计费',
])('binds pending day-policy shorthand to the same decision: %s', (choice) => {
  const { doc, fee } = provisionalDraft();
  fee.summary = '滞纳金日费率与不足一天计法';
  fee.currentChoice = '保留逾期按天加收，' + choice;
  expect(dailyArrearsFindings(doc)).toEqual([]);
});

it.each([
  '费率待确认，计日方式已确认',
  '费率已确认与取整待确认',
  '费率和计日方式待确认，已确认日费率',
  '费率与取整待确认，零头向上取整',
  '费率待确认',
  '确认费率与不足一天计法后暂停自动算费',
  '费率与取整待确认，日费率为2%',
])(
  'blocks conflicting or missing decisions despite the summary: %s',
  (choice) => {
    const { doc, fee } = provisionalDraft();
    fee.summary = '滞纳金日费率与不足一天计法';
    fee.currentChoice = '逾期按天加收，' + choice;
    expect(dailyArrearsFindings(doc)).not.toEqual([]);
  },
);

function deferredDayDraft() {
  const { doc, fee } = provisionalDraft();
  fee.currentChoice = '逾期按天加收滞纳金，日费率待确认。';
  const choice = {
    ...structuredClone(fee),
    id: 'day-count',
    summary: '逾期不足一天的计费方式',
    currentChoice: '演练保留逐笔截止与银行实收时点，暂不据此折算计费天数。',
    alternatives: [
      {
        id: 'complete',
        label: '每满24小时计一天',
        businessEffect: '零头不收费',
      },
      {
        id: 'started',
        label: '每开始 24 小时计一天',
        businessEffect: '零头收费',
      },
    ],
  };
  doc.assumptions?.push(choice);
  return { doc, choice, fee };
}

it('accepts both linked day-count options when billing is explicitly deferred', () => {
  const { doc, fee } = deferredDayDraft();
  expect(dailyArrearsFindings(doc)).toEqual([]);
  fee.currentChoice = '逾期按天加收滞纳金。';
  expect(dailyArrearsIssues(doc).join(' ')).toContain('rate');
});

it.each([
  'one option',
  'confirmed',
  'settled',
  'unrelated',
  'no deferral',
  'low impact',
  'story only',
  'conflicting decision',
])('rejects incomplete or settled day-count decisions: %s', (scenario) => {
  const { doc, choice } = deferredDayDraft();
  if (scenario === 'one option') choice.alternatives.pop();
  if (scenario === 'confirmed') choice.status = 'user_confirmed';
  if (scenario === 'settled')
    choice.currentChoice += '已约定每满24小时计一天。';
  if (scenario === 'unrelated')
    choice.targetRefs = [{ storyId: 'other', stepId: 'payment' }];
  if (scenario === 'no deferral') choice.currentChoice = '保留实收时间。';
  if (scenario === 'low impact') choice.impact = 'low';
  if (scenario === 'story only')
    choice.targetRefs = choice.targetRefs.map(({ storyId }) => ({ storyId }));
  if (scenario === 'conflicting decision')
    doc.assumptions?.push({
      ...choice,
      id: 'settled',
      status: 'user_overridden',
      currentChoice: '向上取整',
    });
  expect(dailyArrearsIssues(doc).join(' ')).toContain('partial day treatment');
});

it.each([
  '材料约定按天加收滞纳金，参数待定。',
  '按天加收已经明确，需确认费率。',
])(
  'reads an explicit daily obligation in the linked fee rationale: %s',
  (rationale) => {
    const { doc, fee } = provisionalDraft();
    fee.summary = '滞纳金日费率、基数和不足一天的计法';
    fee.rationale = rationale;
    fee.currentChoice = '费率、计费基数及尾数天口径确定前暂停自动计费。';
    expect(dailyArrearsIssues(doc)).toEqual([]);
    fee.currentChoice = '费率确定前暂停自动计费。';
    expect(dailyArrearsIssues(doc).join(' ')).toContain(
      'partial day treatment',
    );
    fee.rationale = '未约定按天加收滞纳金。';
    expect(dailyArrearsIssues(doc).join(' ')).toContain(
      'daily late fee obligation',
    );
  },
);

it('recognizes positive principal while rejecting zero principal', () => {
  const doc = fixture();
  const bill = doc.stories[0]!.steps[1]!;
  const amount = doc.entities
    .find((e) => e.id === bill.workObjectRef)!
    .attributes!.find((a) => a.name === 'requested_minor_units')!;
  amount.name = 'principal';
  amount.label = '本金';
  bill.values.principal = bill.values.requested_minor_units!;
  delete bill.values.requested_minor_units;
  doc.rules[0]!.expression =
    'confirmations.exists(c, c.paid_minor_units == request.principal)';
  expect(dailyArrearsIssues(doc)).toEqual([]);
  bill.values.principal = 0;
  expect(dailyArrearsIssues(doc).join(' ')).toContain('missing open balance');
});

it('does not borrow the partial-day topic from an unrelated decision', () => {
  const { doc, fee } = provisionalDraft();
  doc.assumptions?.push({
    ...fee,
    id: 'other',
    summary: '不足一天的计法',
    targetRefs: [{ storyId: 'other' }],
  });
  fee.currentChoice = '逾期按天加收滞纳金，费率与取整待确认';
  expect(dailyArrearsIssues(doc).join(' ')).toContain('partial day treatment');
});

it('blocks a conflicting confirmed fee even with a pending draft', () => {
  const { doc, fee } = provisionalDraft();
  doc.assumptions?.push({
    ...fee,
    id: 'actual',
    status: 'user_confirmed',
    summary: '滞纳金费率',
    currentChoice: '1%',
  });
  expect(dailyArrearsIssues(doc).join(' ')).toContain('rate');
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
  const { doc } = provisionalDraft();
  const completion = doc.rules[0];
  const request = doc.stories[0]?.steps[1];
  if (completion?.kind !== 'completion' || !request)
    throw new Error('Missing payment');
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
