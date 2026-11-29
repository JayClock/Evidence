import { describe, expect, it } from 'vitest';
import { createDomainGraph } from '../model/graph.js';
import { createProcurementModel } from '../testing/modelFixture.js';
import type { FlowStepTrace } from './types.js';
import {
  buildDeterministicWhatIfTriggers,
  evaluateWhatIfTrigger,
} from './whatIfTriggers.js';
import { whatIfDecisionRules, whatIfRulesForStep } from './whatIfRules.js';
import { createWhatIfScenario } from './whatIfScenario.js';

const step: FlowStepTrace = {
  sequence: 1,
  stepHash: 'first',
  entityId: 'request.payment',
  entityKind: 'fulfillment_request',
  entityLabel: '付款请求',
  storyId: 'payment',
  stepId: 'pay',
  inherited: false,
  actorRef: 'role.buyer',
  activity: '发起',
  asOf: '2026-12-31T00:30:00+08:00',
  basedOn: [],
  gaps: [],
  values: { expired_at: '2026-12-31T01:00:00+08:00' },
};

describe('deterministic What-If triggers', () => {
  it.each(['deadline', 'expired_at'])(
    'ignores an unmarked %s timestamp when looking for a deadline',
    (name) => {
      const graph = createDomainGraph(createProcurementModel());
      const deadline = graph.attribute(step.entityId, 'expired_at')!;
      delete deadline.timeRole;
      deadline.name = name;
      const current = { ...step, values: { [name]: step.values.expired_at } };
      expect(
        createWhatIfScenario(graph, [current], current)
          .apply()
          .requestDeadline(),
      ).toBeUndefined();
    },
  );
  it.each([
    [step.asOf, '2027年1月1日', '2026-12-31T17:00:00.000Z'],
    ['2027-01-03T01:00:00+08:00', '2027年1月4日', '2027-01-03T17:00:00.000Z'],
  ])(
    'names the business day at the deadline offset when starting at %s',
    (asOf, day, instant) => {
      const graph = createDomainGraph(createProcurementModel());
      const current = { ...step, asOf };
      const rule = {
        ...graph.rules()[0]!,
        kind: 'breach' as const,
        expression: 'now > request.expired_at',
        bindings: {
          now: { type: 'timestamp' as const },
          request: { ref: step.entityId },
        },
      };
      const [card] = buildDeterministicWhatIfTriggers(
        graph,
        [current],
        current,
        [rule],
      );
      expect(card?.triggerSummary).toContain(day);
      expect(card?.triggerSummary).toContain('买方仍未出具《付款确认》');
      expect(card?.triggerSummary).not.toMatch(/T\d\d:|[？?]|判定结果/u);
      expect(card?.hypothesis).toEqual({ asOf: instant });
    },
  );

  it('finds decisions bound to any member of the pair only from its request, in rule ID order', () => {
    const model = createProcurementModel();
    const completion = model.rules[0]!;
    model.rules.push({
      ...completion,
      id: 'rule.bank-slip',
      kind: 'breach',
      bindings: { slip: { ref: 'evidence.bank-slip' } },
      expression: 'slip == null',
    });
    completion.bindings = {
      receipts: { ref: 'confirmation.payment', cardinality: 'many' },
    };
    completion.expression = 'receipts.exists(r, r.paid_minor_units > 0)';
    const graph = createDomainGraph(model);
    const decisions = whatIfDecisionRules(graph, step.entityId);
    expect(decisions.map((rule) => rule.id)).toEqual([
      'rule.bank-slip',
      completion.id,
    ]);
    for (const [entityId, entityKind] of [
      ['confirmation.payment', 'fulfillment_confirmation'],
      ['evidence.bank-slip', 'other_evidence'],
      ['contract.procurement', 'contract'],
    ] as const) {
      expect(whatIfDecisionRules(graph, entityId)).toEqual([]);
      expect(whatIfRulesForStep(graph, entityId, decisions)).toEqual([]);
      const current = { ...step, entityId, entityKind };
      expect(
        buildDeterministicWhatIfTriggers(graph, [current], current, decisions),
      ).toEqual([]);
    }

    const [card] = buildDeterministicWhatIfTriggers(graph, [step], step, [
      completion,
    ]);
    expect(card).toMatchObject({
      category: 'overdue',
      targetedRuleId: completion.id,
    });
    const outcome = evaluateWhatIfTrigger(graph, [step], step, card!);
    expect(outcome.breached).toBe(true);
    expect(outcome.ruleOutcomes).toMatchObject([
      { ruleId: 'rule.bank-slip', result: true, kind: 'breach' },
      { ruleId: completion.id, result: false, kind: 'completion' },
    ]);
    expect(outcome.completionGap).toBeUndefined();
    const trial = createWhatIfScenario(graph, [step], step).apply(
      card?.hypothesis,
    );
    expect(trial.bindingsOf(completion)).toEqual({ receipts: [] });
    expect(trial.decide(completion).result).toBe(false);
  });

  it('blocks downstream on a missed completion deadline without an explicit breach rule', () => {
    const graph = createDomainGraph(createProcurementModel());
    const [trigger] = buildDeterministicWhatIfTriggers(graph, [step], step);
    expect(evaluateWhatIfTrigger(graph, [step], step, trigger!)).toMatchObject({
      trigger,
      breached: true,
      completionGap: {
        requestId: step.entityId,
        ruleId: trigger!.targetedRuleId,
        deadline: step.values.expired_at,
      },
    });
    expect(step.asOf).toBe('2026-12-31T00:30:00+08:00');
  });

  it('keeps the named missing receipt on a bilingual card', () => {
    const model = createProcurementModel();
    model.entities.find(({ id }) => id === 'confirmation.payment')!.label =
      '付款确认（Payment Confirmation）';
    model.entities.find(({ id }) => id === 'role.buyer')!.label =
      '买方（Buyer）';
    const [trigger] = buildDeterministicWhatIfTriggers(
      createDomainGraph(model),
      [step],
      step,
    );
    expect(trigger?.triggerSummary).toContain('买方仍未出具《付款确认》');
    expect(trigger!.triggerSummary.length).toBeLessThanOrEqual(30);
  });

  it('evaluates absent single evidence without borrowing a later receipt or hiding other errors', () => {
    const graph = createDomainGraph(createProcurementModel());
    const later: FlowStepTrace = {
      ...step,
      sequence: 2,
      entityId: 'confirmation.payment',
      entityKind: 'fulfillment_confirmation',
      entityLabel: '付款确认',
      stepId: 'confirm',
      asOf: '2027-01-01T10:00:00+08:00',
      basedOn: [`${step.storyId}#${step.stepId}`],
      values: { paid_minor_units: 100 },
    };
    const trial = createWhatIfScenario(graph, [step, later], step).apply();
    const rule = {
      ...graph.rules()[0]!,
      bindings: {
        receipt: { ref: later.entityId },
        slip: { ref: 'evidence.bank-slip' },
        request: { ref: step.entityId },
      },
    };
    expect(trial.bindingsOf(rule)).toEqual({
      receipt: null,
      slip: null,
      request: step.values,
    });
    const decides = (expression: string) =>
      trial.decide({ ...rule, expression }).result;
    expect(decides('receipt == null && slip == null')).toBe(true);
    expect(decides('receipt.paid_minor_units > 0')).toBe(false);
    expect(decides('receipt.paid_minor_units > 0 || slip == null')).toBe(true);
    expect(decides('cel.bind(r, receipt, r.paid_minor_units > 0)')).toBe(false);
    expect(() => decides('receipt.typo > 0')).toThrow('No such key: typo');
    expect(() => decides('request.requested_minor_units > 0')).toThrow(
      'No such key',
    );
    expect(() =>
      trial.bindingsOf({
        ...rule,
        bindings: { contract: { ref: 'contract.procurement' } },
      }),
    ).toThrow("requires one 'contract.procurement' example, found 0");
  });

  it.each([
    ['CNY', '99.99元', '100.00元'],
    ['JPY', '9,999日元', '10,000日元'],
    ['KWD', '9.999科威特第纳尔', '10.000科威特第纳尔'],
    ['XZZ', '略低于约定金额', undefined],
  ])(
    'describes a one-subunit shortfall in %s and submits the exact amount',
    (currency, below, threshold) => {
      const graph = createDomainGraph(createProcurementModel());
      graph.getEntity(step.entityId)!.attributes!.push({
        name: 'amount',
        label: '实际到账',
        valueType: 'money',
        meaning: '入账金额',
      });
      const current = {
        ...step,
        values: { amount: { currency, minorUnits: 10000 } },
      };
      const rule = {
        ...graph.rules()[0]!,
        expression: 'request.amount.minorUnits >= 10000',
        bindings: { request: { ref: step.entityId } },
      };
      const [card] = buildDeterministicWhatIfTriggers(
        graph,
        [current],
        current,
        [rule],
      );
      expect(card?.triggerSummary).toContain(below);
      if (threshold) expect(card?.triggerSummary).toContain(threshold);
      expect(card!.triggerSummary.length).toBeLessThanOrEqual(30);
      expect(card?.triggerSummary).not.toMatch(/[？?]/u);
      expect(card?.triggerSummary).not.toMatch(/最小(?:货币)?单位|minorUnits/u);
      expect(card?.hypothesis?.values).toEqual({
        amount: { currency, minorUnits: 9999 },
      });
    },
  );
});
