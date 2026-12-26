import { describe, expect, it } from 'vitest';
import { createDomainGraph, resolveStoryTraces } from '@evidence/model-core';
import {
  createFinanceReplayFixture,
  fixtureRuleOfKind,
} from '@evidence/model-core/testing';
import { buildRouteAddresses } from '../delivery/routeAddressing.js';
import { evaluateScenario } from '../scenario/scenarioStudio.js';
import { buildWhatIfFocusContext } from './whatIfFocusContext.js';
import { createWhatIfScenario } from './whatIfScenario.js';
import {
  buildDeterministicWhatIfTriggers,
  evaluateWhatIfTrigger,
} from './whatIfTriggers.js';
import { readFixtureModel } from '../../tests/fixtureModels.js';

describe('What-If evaluation on declared stories', () => {
  it.each([
    ["$['id']", true],
    ['$.other_contract_id', false],
    ['$.id[*]', false],
  ])('shares the baseline path binding for %s', (jsonpath, valid) => {
    const { model, payment, requestRef } =
      createFinanceReplayFixture('installments');
    const sign = payment.steps[0]!;
    const request = payment.steps[1]!;
    const contract = model.entities.find(
      ({ id }) => id === sign.workObjectRef,
    )!;
    contract.attributes!.push({
      name: 'other_contract_id',
      label: '另一合同编号',
      meaning: '样本中另一份合同的编号',
      valueType: 'id',
      required: true,
    });
    sign.values.other_contract_id = 'order-two';
    const graph = createDomainGraph(model);
    const route = buildRouteAddresses(model, graph).find(
      ({ method, entityRef, parameterEntityRefs }) =>
        method === 'POST' &&
        entityRef === requestRef &&
        Object.values(parameterEntityRefs).includes(contract.id),
    )!;
    const [parameter] = Object.entries(route.parameterEntityRefs).find(
      ([, entityRef]) => entityRef === contract.id,
    )!;
    request.basedOn = [];
    request.pathParameters = { [parameter]: { stepRef: sign.id, jsonpath } };
    const ordinary = evaluateScenario(model, payment.id)[1]!;
    const flow = resolveStoryTraces(model).find(
      ({ flowId }) => flowId === payment.id,
    )!;
    const { steps, fixtures } = flow;
    for (const trace of [{ steps, fixtures }, structuredClone(flow)]) {
      const current = trace.steps[1]!;
      const scenario = createWhatIfScenario(graph, trace, current);
      if (valid) {
        expect(ordinary).toMatchObject({
          status: 201,
          evidence: { parentInstanceIds: ['order-one'] },
        });
        expect(scenario.apply().factsOf(current)).toEqual(ordinary.values);
      } else {
        expect(ordinary).toMatchObject({
          status: 422,
          bindingDiagnostic: {
            issues: [{ code: 'invalid_path_capture', parameter }],
          },
        });
        expect(() => scenario.apply()).toThrow(
          'capturing the referenced instance ID',
        );
      }
    }
  });

  it('replays a remedy through an intermediate receipt with the same fixture and request lineage', () => {
    const { model, payment, financeRef, requestRef } =
      createFinanceReplayFixture('installments');
    const product = model.entities.find(({ key }) => key === 'thing.product')!;
    const sign = payment.steps[0]!;
    payment.fixtures = [
      {
        id: 'register',
        workObjectRef: product.id,
        values: { product_code: 'SKU-1' },
      },
    ];
    sign.basedOn = ['register'];
    const total = model.rules.find(({ id }) => id === 'rule.contract-total')!;
    total.bindings.product = { ref: product.id };
    total.expression =
      'product.product_code == "SKU-1" ? contract.quantity * 100 : 0';
    model.rules.push({
      type: 'rule',
      id: 'rule.payment-overdue',
      kind: 'breach',
      label: '付款逾期',
      description: '请求已超过约定的付款时限',
      contextRef: payment.primaryContextRef,
      trigger: { event: 'on_deadline', subjectRef: requestRef },
      bindings: { asOf: { type: 'timestamp' }, request: { ref: requestRef } },
      expression: 'asOf > request.expired_at',
      resultType: 'bool',
    });
    model.relationships.push({
      type: 'relationship',
      id: 'relation.overdue-payment-handoff',
      kind: 'references',
      flowKind: 'breach_compensation',
      sourceRef: financeRef,
      targetRef: requestRef,
      label: '逾期付款交接',
    });
    const story = model.stories.find(({ id }) => id === 'remainder')!;
    const partial = story.steps[0]!;
    const handoff = story.steps[2]!;
    handoff.basedOn = [partial.id];
    handoff.asOf = '2026-01-01T02:00:00Z';
    handoff.sequence = 2;
    story.steps = [partial, handoff];

    const graph = createDomainGraph(model);
    const route = buildRouteAddresses(model, graph).find(
      ({ method, breachBranch }) =>
        method === 'POST' &&
        breachBranch?.relationshipRef === 'relation.overdue-payment-handoff',
    )!;
    const ordinary = evaluateScenario(model, story.id);
    const flow = resolveStoryTraces(model).find(
      ({ flowId }) => flowId === story.id,
    )!;
    const request = flow.steps.find(({ entityId }) => entityId === requestRef)!;
    const scenario = createWhatIfScenario(graph, flow, request);
    expect(scenario.upstreamFixtures.map(({ ref }) => ref)).toEqual([
      'payment#register',
    ]);
    expect(scenario.apply().factsOf(flow.steps[0]!)).toEqual(
      ordinary[0]!.values,
    );
    expect(ordinary.at(-1)).toMatchObject({
      status: 201,
      gaps: [],
      evidence: { parentInstanceIds: ['receipt-partial'] },
      values: { recognized_minor_units: 40 },
    });
    const replay = {
      through: 'remainder#handoff',
      stepRef: 'remainder#partial',
    };
    const baseline = scenario.apply({ replay: { ...replay, values: {} } });
    expect(baseline.requestState).toBe('breached');
    expect(baseline.attempts.at(-1)).toMatchObject({
      ok: true,
      stepRef: replay.through,
      instance: {
        creationRouteId: route.id,
        parentRefs: ['receipt-partial'],
        values: ordinary.at(-1)!.values,
      },
    });
    const trial = scenario.apply({
      replay: { ...replay, values: { paid_minor_units: 41 } },
    });
    expect(trial.attempts.at(-1)).toMatchObject({
      ok: true,
      instance: {
        creationRouteId: route.id,
        values: { recognized_minor_units: 41 },
      },
    });

    const [parameter] = Object.entries(route.parameterEntityRefs).find(
      ([, entityRef]) => entityRef === sign.workObjectRef,
    )!;
    handoff.pathParameters = {
      [parameter]: { stepRef: 'payment#sign', jsonpath: '$.quantity' },
    };
    expect(evaluateScenario(model, story.id).at(-1)).toMatchObject({
      status: 422,
      bindingDiagnostic: {
        routeId: route.id,
        issues: [{ code: 'invalid_path_capture', parameter }],
      },
    });
    const rejectedFlow = resolveStoryTraces(model).find(
      ({ flowId }) => flowId === story.id,
    )!;
    const rejectedRequest = rejectedFlow.steps.find(
      ({ ref }) => ref === request.ref,
    )!;
    const rejected = createWhatIfScenario(graph, rejectedFlow, rejectedRequest);
    const rejectedTrial = rejected.apply({ replay: { ...replay, values: {} } });
    expect(rejectedTrial.attempts.at(-1)).toMatchObject({
      ok: false,
      status: 422,
      code: 'input.invalid',
      stepRef: replay.through,
      message: expect.stringContaining('capturing the referenced instance ID'),
    });
  });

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
