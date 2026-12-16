import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { expect, it } from 'vitest';
import { dailyArrearsIssues } from './dailyArrears.js';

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
      summary: '日费率',
      currentChoice: '具体费率未定',
      rationale: '无约定',
      targetRefs: [{ storyId: story.id, stepId: request.id }],
      alternatives: [
        { id: 'agree', label: '另约', businessEffect: '按另约核算' },
      ],
    },
  ];
  return doc;
}
it('forks the open balance at the due date and observes settlement without a rate', () => {
  const doc = fixture();
  const before = structuredClone(doc);
  expect(dailyArrearsIssues(doc)).toEqual([]);
  expect(doc).toEqual(before);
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
