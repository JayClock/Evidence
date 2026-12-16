import { describe, expect, it } from 'vitest';
import { createDomainGraph, resolveStoryTraces } from '@evidence/model-core';
import { fixtureRuleOfKind } from '@evidence/model-core/testing';
import { buildWhatIfFocusContext } from './whatIfFocusContext.js';
import {
  buildDeterministicWhatIfTriggers,
  evaluateWhatIfTrigger,
} from './whatIfTriggers.js';
import { readFixtureModel } from '../../tests/fixtureModels.js';

describe('What-If evaluation on declared stories', () => {
  it('keeps the annual target fixed and verifies an overdue request with its derived deadline', async () => {
    const { document: model, issues } = await readFixtureModel(
      '../../evidence-model-core/tests/fixtures/models/shared-evidence-performance/',
    );
    expect(issues).toEqual([]);
    const annual = fixtureRuleOfKind(
      model.rules.find(
        ({ id }) => id === 'rule.request.annual-target-completed',
      ),
      'completion',
    );
    model.rules.push({
      ...annual,
      id: 'rule.annual-shortfall',
      kind: 'breach',
      expression:
        'results.exists(c, request.target_amount_minor > c.amount_minor)',
    });
    const graph = createDomainGraph(model);
    const flow = resolveStoryTraces(model)[0]!;
    const request = flow.steps.find(
      (step) => step.entityId === '843d459b-881c-55cf-9078-a96c455a4ffd',
    )!;
    const triggers = buildDeterministicWhatIfTriggers(graph, flow, request);
    expect(triggers).toMatchObject([
      {
        category: 'missing_confirmation',
        hypothesis: { asOf: '2027-01-03T09:00:00.000Z' },
      },
      {
        category: 'late_confirmation',
        hypothesis: { confirmedAt: '2027-01-03T09:00:00.000Z' },
      },
      {
        category: 'deficit',
        targetedRuleId: 'rule.annual-shortfall',
        hypothesis: {
          downstreamValues: {
            '7436c7f9-10ab-550b-b95b-9d97717ab8bd': {
              amount_minor: 49_999_999,
            },
          },
        },
      },
    ]);
    const trigger = triggers[0]!;
    const local = evaluateWhatIfTrigger(graph, flow, request, trigger);
    expect(local.breached).toBe(true);
    expect(local.completionGap).toEqual({
      requestId: request.entityId,
      ruleId: annual.id,
      deadline: '2027-01-02T09:00:00Z',
    });
    expect(local.ruleOutcomes.map(({ ruleId }) => ruleId)).toEqual([
      'rule.annual-shortfall',
      annual.id,
    ]);
    expect(
      buildWhatIfFocusContext(graph, {
        flowId: flow.flowId,
        storyId: request.storyId,
        stepId: request.stepId,
        entityId: request.entityId,
        triggerSummary: trigger.triggerSummary,
        triggerKind: trigger.category,
        targetedRuleId: trigger.targetedRuleId,
      }),
    ).toMatchObject({
      request: { id: request.entityId },
      triggerSummary: trigger.triggerSummary,
      triggerKind: trigger.category,
      expectedItems: trigger.expectedItems,
      targetedRuleId: annual.id,
      verdict: {
        breached: true,
        structuralBreach: local.structuralBreach,
        completionGap: local.completionGap,
        ruleOutcomes: local.ruleOutcomes,
      },
    });
  });

  it('runs native derivations and a deadline decision on a real declared payment trace', async () => {
    const { document: model, issues } = await readFixtureModel(
      '../../evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model/',
    );
    expect(issues).toEqual([]);
    const request = model.entities.find(
      ({ key }) => key === 'request.payment',
    )!;
    if (request.category !== 'evidence')
      throw new Error('Missing payment request');
    const total = {
      name: 'requested_total',
      label: '请求总额',
      meaning: '按数量与单价计算',
      valueType: 'decimal' as const,
      required: false,
      derivedByRuleRef: 'rule.requested-total',
    };
    request.attributes!.push(total);
    model.rules.push({
      ...fixtureRuleOfKind(model.rules[0], 'derivation'),
      id: total.derivedByRuleRef,
      target: { entityRef: request.id, attribute: total.name },
    });
    model.rules.push({
      type: 'rule',
      id: 'rule.late-payment',
      trigger: { event: 'on_deadline', subjectRef: request.id },
      kind: 'breach',
      label: '付款逾期',
      description: '有应付货款的请求已超过约定时限',
      contextRef: request.contextRef!,
      bindings: {
        asOf: { type: 'timestamp' },
        request: { ref: request.id },
      },
      expression: 'asOf > request.expired_at && request.requested_total > 0.0',
      resultType: 'bool',
    });
    const flow = resolveStoryTraces(model)[0]!;
    const current = flow.steps.find(({ entityId }) => entityId === request.id)!;
    const graph = createDomainGraph(model);
    const [trigger] = buildDeterministicWhatIfTriggers(graph, flow, current);
    const result = evaluateWhatIfTrigger(graph, flow, current, trigger!);
    expect(result.ruleOutcomes).toContainEqual({
      ruleId: 'rule.late-payment',
      kind: 'breach',
      label: '付款逾期',
      description: '有应付货款的请求已超过约定时限',
      result: true,
    });
    expect(result.breached).toBe(true);
  });
});
