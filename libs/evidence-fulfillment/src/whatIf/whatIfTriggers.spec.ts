import { describe, expect, it } from 'vitest';
import {
  createDomainGraph,
  resolveStoryTraces,
  type FlowFixtureTrace,
  type FlowStepTrace,
} from '@evidence/model-core';
import {
  createProcurementModel as procurementFixture,
  fixtureRuleOfKind,
} from '@evidence/model-core/testing';

import {
  buildDeterministicWhatIfTriggers,
  evaluateWhatIfTrigger,
} from './whatIfTriggers.js';
import { createWhatIfScenario } from './whatIfScenario.js';
import { readFixtureModel } from '../../tests/fixtureModels.js';

// This isolated request can be opened without signing a contract. Fields unrelated
// to a trial are optional, and the service owns the modeled cutoff policy.
function createProcurementModel() {
  const model = procurementFixture();
  const request = model.entities.find((e) => e.key === 'request.payment')!;
  model.relationships = model.relationships.filter(
    (e) => e.id !== 'relation.request-references-contract',
  );
  for (const entity of model.entities)
    for (const attr of entity.attributes ?? [])
      if (
        ['quantity', 'requested_minor_units', 'paid_minor_units'].includes(
          attr.name,
        )
      )
        attr.required = false;
  const deadline = request.attributes!.find((a) => a.timeRole === 'deadline')!;
  deadline.derivedByRuleRef = 'rule.cutoff';
  model.rules.push({
    ...fixtureRuleOfKind(model.rules[1], 'derivation'),
    id: 'rule.cutoff',
    bindings: {},
    expression: '"2026-12-31T01:00:00+08:00"',
    resultType: 'timestamp',
    target: { entityRef: request.id, attribute: deadline.name },
  });
  return model;
}

const step: FlowStepTrace = {
  sequence: 1,
  stepHash: 'first',
  entityId: '186b3e07-8be8-5cea-ad93-f899c416d066',
  entityKind: 'fulfillment_request',
  entityLabel: '付款请求',
  storyId: 'payment',
  stepId: 'pay',
  ref: 'payment#pay',
  origin: 'local',
  actorRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
  activity: '发起',
  asOf: '2026-12-31T00:30:00+08:00',
  basedOn: [],
  gaps: [],
  values: { expired_at: '2026-12-31T01:00:00+08:00' },
};

const trace = { steps: [step], fixtures: [] };

it.each(['provider', 'role'] as const)(
  'resolves external proof absence in What-If when the rule binds its %s',
  (binding) => {
    const model = createProcurementModel();
    const confirmation = model.entities.find(
      ({ key }) => key === 'confirmation.payment',
    );
    if (confirmation?.category !== 'evidence')
      throw new Error('Missing payment confirmation');
    const provider = {
      ...confirmation,
      id: 'external-proof',
      key: 'confirmation.external',
    };
    const role = {
      type: 'entity',
      category: 'role',
      kind: 'evidence',
      id: 'external-role',
      key: 'role.external',
      name: 'External receipt',
      label: '外部回执',
      contextRef: confirmation.contextRef!,
    } as const;
    model.entities.push(provider, role);
    model.relationships.push(
      {
        type: 'relationship',
        id: 'references-external',
        kind: 'references',
        sourceRef: confirmation.id,
        targetRef: role.id,
        label: '引用',
      },
      {
        type: 'relationship',
        id: 'provides-external',
        kind: 'plays_role',
        sourceRef: provider.id,
        targetRef: role.id,
        label: '提供',
      },
    );
    const rule = {
      ...fixtureRuleOfKind(model.rules[0], 'completion'),
      id: 'missing-external-proof',
      kind: 'breach' as const,
      trigger: { event: 'on_deadline' as const, subjectRef: step.entityId },
      bindings: { proof: { ref: binding === 'role' ? role.id : provider.id } },
      expression: 'proof == null',
    };
    model.rules.push(rule);
    const scenario = createWhatIfScenario(
      createDomainGraph(model),
      trace,
      step,
    );
    expect(scenario.expectedItems).toContainEqual({
      id: provider.id,
      kind: 'proof',
      label: provider.label,
    });
    const trial = scenario.apply();
    expect(trial.bindingsOf(rule)).toEqual({ proof: null });
    expect(trial.decide(rule)).toEqual({ ruleId: rule.id, result: true });
  },
);

describe('fixture dependencies in What-If scenarios', () => {
  const product: FlowFixtureTrace = {
    storyId: 'catalogue',
    fixtureId: 'register',
    ref: 'catalogue#register',
    origin: 'prerequisite',
    entityId: 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
    entityLabel: '商品',
    dependsOn: [],
    values: { product_code: 'SKU-1' },
  };
  const variant: FlowFixtureTrace = {
    ...product,
    storyId: 'payment',
    fixtureId: 'variant',
    ref: 'payment#variant',
    origin: 'local',
    dependsOn: [product.ref],
    values: { product_code: 'SKU-2' },
  };
  const current = { ...step, basedOn: [variant.ref] };
  const graph = createDomainGraph(createProcurementModel());

  it('binds only causal fixtures, including shared transitive prerequisites in authored order', () => {
    const prior = {
      ...step,
      stepId: 'previous',
      ref: 'payment#previous',
      basedOn: [variant.ref],
    };
    const request = {
      ...step,
      sequence: 2,
      basedOn: ['payment#previous', product.ref],
    };
    const unrelated = { ...variant, fixtureId: 'other', ref: 'payment#other' };
    const scenario = createWhatIfScenario(
      graph,
      { steps: [prior, request], fixtures: [product, variant, unrelated] },
      request,
    );
    expect(scenario.upstream).toEqual([prior]);
    expect(scenario.upstreamFixtures).toEqual([product, variant]);
    const rule = {
      ...graph.rules()[0]!,
      bindings: {
        products: { ref: product.entityId, cardinality: 'many' as const },
      },
      expression: 'size(products) == 2 && products[0].product_code == "SKU-1"',
    };
    const trial = scenario.apply();
    expect(trial.decide(rule).result).toBe(true);
    const { products } = trial.bindingsOf(rule);
    expect((products as unknown[])[0]).not.toBe(product.values);
    expect(() =>
      trial.bindingsOf({
        ...rule,
        bindings: { product: { ref: product.entityId } },
      }),
    ).toThrow('found 2');
  });

  it.each(['step list', 'step clock', 'fixture value'] as const)(
    'keeps a materialized upstream contract independent of edits to its published %s',
    (part) => {
      const model = createProcurementModel();
      const derivation = model.rules.find(
        ({ id }) => id === 'rule.contract-total',
      )!;
      derivation.bindings = { product: { ref: product.entityId } };
      derivation.expression = 'product.product_code == "SKU-1" ? 100 : 0';
      const contract = {
        ...step,
        entityId: derivation.target!.entityRef,
        entityKind: 'contract' as const,
        stepId: 'sign',
        ref: 'payment#sign',
        basedOn: [product.ref],
        values: {},
      };
      const request = {
        ...step,
        sequence: 2,
        basedOn: ['payment#sign', variant.ref],
      };
      const scenario = createWhatIfScenario(
        createDomainGraph(model),
        { steps: [contract, request], fixtures: [product, variant] },
        request,
      );
      const decision = {
        ...model.rules[0]!,
        bindings: { contract: { ref: contract.entityId } },
        expression: 'contract.total_minor_units == 100',
      };
      if (part === 'step list') scenario.upstream.length = 0;
      if (part === 'step clock')
        Reflect.set(scenario.upstream[0]!, 'asOf', '2099-01-01T00:00:00Z');
      if (part === 'fixture value')
        Reflect.set(
          scenario.upstreamFixtures[0]!.values,
          'product_code',
          'changed',
        );
      expect(scenario.apply().decide(decision).result).toBe(true);
      expect(contract.asOf).toBe(step.asOf);
      expect(product.values['product_code']).toBe('SKU-1');
    },
  );

  it('rejects missing dependencies on steps and fixtures, and cycles between fixtures', () => {
    const create = (fixtures: FlowFixtureTrace[]) =>
      createWhatIfScenario(graph, { steps: [current], fixtures }, current);
    expect(() => create([])).toThrow(`Missing dependency '${variant.ref}'.`);
    expect(() => create([variant])).toThrow(
      `Missing dependency '${product.ref}'.`,
    );
    expect(() =>
      create([variant, { ...product, dependsOn: [variant.ref] }]),
    ).toThrow('Cyclic fixture dependency');
  });

  it('keeps domain seeds available when rewinding the business clock', () => {
    const scenario = createWhatIfScenario(
      graph,
      { steps: [current], fixtures: [product, variant] },
      current,
    );
    const asOf = '2000-01-01T00:00:00Z';
    expect(scenario.apply({ asOf }).asOf).toBe(asOf);
  });

  it.each([
    [
      'column-subscription',
      'journey-subscribe-third-party',
      ['bill-1', 'authorize-debit', 'instruct', 'open'],
    ],
    ['home-renovation', 'custom-design', ['start', 'handover']],
    ['commodity-rfp', 'direct-order', ['ship']],
  ] as const)(
    'offers both timing failures on the downstream requests in %s',
    async (example, flowId, stepIds) => {
      const { document, issues } = await readFixtureModel(
        example === 'home-renovation'
          ? '../../evidence-model-core/tests/fixtures/acceptance/home-renovation/.evidence/model/'
          : `../../evidence-model-core/tests/fixtures/regression/${example}/.evidence/model/`,
      );
      expect(issues).toEqual([]);
      const graph = createDomainGraph(document);
      const flow = resolveStoryTraces(document).find(
        (flow) => flow.flowId === flowId,
      )!;
      for (const stepId of stepIds) {
        const request = flow.steps.find((step) => step.stepId === stepId)!;
        const triggers = buildDeterministicWhatIfTriggers(graph, flow, request);
        expect(
          triggers.map(({ category }) => category),
          stepId,
        ).toEqual(
          expect.arrayContaining(['missing_confirmation', 'late_confirmation']),
        );
        if (example === 'column-subscription' && stepId === 'bill-1') {
          expect(
            triggers.find(({ category }) => category === 'missing_proof'),
          ).toMatchObject({
            triggerSummary: expect.stringContaining(
              '但缺少《预付费扣款凭证》、《代付支付凭证》',
            ),
          });
          const late = triggers.find(
            ({ category }) => category === 'late_confirmation',
          )!;
          expect(
            evaluateWhatIfTrigger(graph, flow, request, late).attempts,
          ).toEqual([
            expect.objectContaining({
              entityRef: '7b1dff83-be05-5a2d-a2a7-732b34b52992',
              entityLabel: '订阅款到账确认',
              ok: false,
              status: 409,
              code: 'state.conflict',
            }),
          ]);
        }
        if (example === 'commodity-rfp') {
          expect(
            triggers.find(({ category }) => category === 'deficit'),
          ).toMatchObject({
            label: '「实际交付件数」不足',
            triggerSummary: '供货方的实际交付件数只有 2，少于约定的 3',
          });
        }
        for (const trigger of triggers)
          expect(
            evaluateWhatIfTrigger(graph, flow, request, trigger).breached,
            stepId,
          ).toBe(true);
      }
    },
  );
});

describe('deterministic What-If triggers', () => {
  it.each(['deadline', 'expired_at'])(
    'ignores an unmarked %s timestamp when looking for a deadline',
    (name) => {
      const graph = createDomainGraph(createProcurementModel());
      const deadline = graph.attribute(step.entityId, 'expired_at')!;
      delete deadline.timeRole;
      deadline.name = name;
      graph.getRule('rule.cutoff')!.target!.attribute = name;
      const current = { ...step, values: { [name]: step.values.expired_at } };
      expect(
        createWhatIfScenario(graph, { steps: [current], fixtures: [] }, current)
          .apply()
          .requestDeadline(),
      ).toBeUndefined();
    },
  );
  it.each([
    [step.asOf, '2026-12-31T17:00:00.000Z'],
    ['2027-01-03T01:00:00+08:00', '2027-01-03T17:00:00.000Z'],
  ])(
    'names the business day at the deadline offset when starting at %s',
    (asOf, instant) => {
      const graph = createDomainGraph(createProcurementModel());
      const current = { ...step, asOf };
      const rule = {
        ...fixtureRuleOfKind(graph.rules()[0], 'completion'),
        kind: 'breach' as const,
        trigger: {
          event: 'on_deadline' as const,
          subjectRef: current.entityId,
        },
        expression: 'now > request.expired_at',
        bindings: {
          now: { type: 'timestamp' as const },
          request: { ref: step.entityId },
        },
      };
      const [card] = buildDeterministicWhatIfTriggers(
        graph,
        { steps: [current], fixtures: [] },
        current,
        [rule],
      );
      expect(card?.triggerSummary).toContain('过了 2026年12月31日 01:00，');
      expect(card?.triggerSummary).toContain(
        '买方仍未完成约定（未收到《付款确认》',
      );
      expect(card?.triggerSummary).not.toMatch(/T\d\d:|[？?]|判定结果/u);
      expect(card?.hypothesis).toEqual({ asOf: instant });
    },
  );

  it('does not offer request triggers on confirmations, supporting evidence, or contracts', () => {
    const graph = createDomainGraph(createProcurementModel());
    for (const [entityId, entityKind] of [
      ['462c8452-5d3d-53b2-a9a6-e4450c3c83f1', 'fulfillment_confirmation'],
      ['bf5e7bcd-5fd6-53e1-af74-aacade851f6a', 'other_evidence'],
      ['bec92c11-2455-5e8f-a8c0-07e6e3759259', 'contract'],
    ] as const) {
      const current = { ...step, entityId, entityKind };
      expect(
        buildDeterministicWhatIfTriggers(
          graph,
          { steps: [current], fixtures: [] },
          current,
          graph.rules(),
        ),
      ).toEqual([]);
    }
  });

  it('evaluates a proof-based breach alongside completion of the same request', () => {
    const model = createProcurementModel();
    const completion = fixtureRuleOfKind(model.rules[0], 'completion');
    model.rules.push({
      ...completion,
      id: 'rule.bank-slip',
      kind: 'breach',
      bindings: { slip: { ref: 'bf5e7bcd-5fd6-53e1-af74-aacade851f6a' } },
      expression: 'slip == null',
    });
    completion.bindings = {
      receipts: {
        ref: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        cardinality: 'many',
      },
    };
    completion.expression = 'receipts.exists(r, r.paid_minor_units > 0)';
    const graph = createDomainGraph(model);
    const [card] = buildDeterministicWhatIfTriggers(graph, trace, step, [
      completion,
    ]);
    expect(card).toMatchObject({
      category: 'missing_confirmation',
      targetedRuleId: completion.id,
    });
    const outcome = evaluateWhatIfTrigger(graph, trace, step, card!);
    expect(outcome.breached).toBe(true);
    expect(outcome.ruleOutcomes).toMatchObject([
      { ruleId: 'rule.bank-slip', result: true, kind: 'breach' },
      { ruleId: completion.id, result: false, kind: 'completion' },
    ]);
    expect(outcome.completionGap).toBeUndefined();
    const trial = createWhatIfScenario(graph, trace, step).apply(
      card?.hypothesis,
    );
    expect(trial.bindingsOf(completion)).toEqual({ receipts: [] });
    expect(trial.decide(completion).result).toBe(false);
  });

  it('blocks downstream on a missed completion deadline without an explicit breach rule', () => {
    const graph = createDomainGraph(createProcurementModel());
    const [trigger] = buildDeterministicWhatIfTriggers(graph, trace, step);
    expect(evaluateWhatIfTrigger(graph, trace, step, trigger!)).toMatchObject({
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

  it('offers both native timing failures without a decision rule and respects the deadline boundary', () => {
    const model = createProcurementModel();
    model.rules = model.rules.filter((rule) => rule.kind === 'derivation');
    const graph = createDomainGraph(model);
    graph.fulfillmentPair(step.entityId)!.request.fulfillmentAction =
      '支付货款';
    const expectedItems = [
      {
        id: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        label: '付款确认',
        kind: 'confirmation',
      },
      {
        id: 'bf5e7bcd-5fd6-53e1-af74-aacade851f6a',
        label: '银行回单',
        kind: 'proof',
      },
    ];
    const triggers = buildDeterministicWhatIfTriggers(graph, trace, step);
    expect(triggers.map(({ category }) => category)).toEqual([
      'missing_confirmation',
      'late_confirmation',
      'missing_proof',
    ]);
    expect(triggers.map((item) => item.label)).toEqual([
      '到期仍未支付货款',
      '超时后才支付货款',
      '缺少佐证单据',
    ]);
    for (const trigger of triggers.slice(0, 2)) {
      expect(trigger).toMatchObject({
        expectedItems,
        obligorLabel: '买方',
        fulfillmentAction: '支付货款',
        deadlineDisplay: expect.stringContaining('2026年12月31日'),
      });
      expect(trigger.targetedRuleId).toBeUndefined();
      expect(evaluateWhatIfTrigger(graph, trace, step, trigger)).toMatchObject({
        breached: true,
        ruleOutcomes: [],
        structuralBreach: {
          kind: trigger.category,
          deadline: step.values.expired_at,
          expectedItems,
        },
      });
      const onTime = {
        ...trigger,
        hypothesis: {
          asOf: step.values.expired_at as string,
          confirmedAt:
            trigger.category === 'late_confirmation'
              ? (step.values.expired_at as string)
              : undefined,
        },
      };
      expect(evaluateWhatIfTrigger(graph, trace, step, onTime).breached).toBe(
        false,
      );
    }
    const late = triggers[1]!;
    expect(
      evaluateWhatIfTrigger(graph, trace, step, {
        ...late,
        hypothesis: { ...late.hypothesis, confirmedAt: step.asOf },
      }).structuralBreach,
    ).toBeUndefined();
  });

  it('retains full confirmation and bound proof names and excludes evidence already in the causal history', () => {
    const model = createProcurementModel();
    const graph = createDomainGraph(model);
    const confirmation = graph.getEntity(
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    )!;
    const slip = graph.getEntity('bf5e7bcd-5fd6-53e1-af74-aacade851f6a')!;
    confirmation.name = 'Delivery Acceptance';
    confirmation.label = '双方联合评审核准的用户故事交付验收凭证';
    slip.label = '银行与结算机构共同出具的逐笔跨境支付清算回单';
    model.rules[0]!.bindings.slip = { ref: slip.id };
    const expectedItems = [
      { id: confirmation.id, label: confirmation.label, kind: 'confirmation' },
      { id: slip.id, label: slip.label, kind: 'proof' },
    ];
    for (const trigger of buildDeterministicWhatIfTriggers(
      graph,
      trace,
      step,
    )) {
      expect(trigger.expectedItems).toEqual(expectedItems);
      for (const { label } of expectedItems.filter(
        (item) =>
          trigger.category !== 'late_confirmation' ||
          item.kind === 'confirmation',
      ))
        expect(trigger.triggerSummary).toContain(`《${label}》`);
    }
    const earlier = {
      ...step,
      stepId: 'previous-request',
      ref: 'payment#previous-request',
      sequence: 0,
    };
    const prior = {
      ...step,
      basedOn: ['payment#previous-request'],
      actorRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      entityId: confirmation.id,
      stepId: 'previous-receipt',
      ref: 'payment#previous-receipt',
      entityKind: 'fulfillment_confirmation' as const,
    };
    const current = {
      ...step,
      sequence: 2,
      basedOn: ['payment#previous-receipt'],
    };
    const triggers = buildDeterministicWhatIfTriggers(
      graph,
      { steps: [earlier, prior, current], fixtures: [] },
      current,
    );
    expect(triggers).toMatchObject([
      { category: 'missing_confirmation', expectedItems: [expectedItems[1]] },
      { category: 'missing_proof', expectedItems: [expectedItems[1]] },
    ]);
    const receivedProof = { ...prior, stepId: 'bank-slip', entityId: slip.id };
    const complete = {
      ...current,
      basedOn: [...current.basedOn, 'payment#bank-slip'],
    };
    expect(
      buildDeterministicWhatIfTriggers(
        graph,
        { steps: [earlier, prior, receivedProof, complete], fixtures: [] },
        complete,
      ),
    ).toEqual([]);
  });

  it.each([0, 100, 10_000])(
    'preserves native verdicts with a later payment amount of %i and an unavailable rule input',
    (amount) => {
      const model = createProcurementModel();
      const completion = fixtureRuleOfKind(model.rules[0], 'completion');
      model.rules.push(
        {
          ...completion,
          id: 'rule.missing',
          kind: 'breach',
          trigger: { event: 'on_deadline', subjectRef: step.entityId },
          expression: 'size(confirmations) == 0',
        },
        {
          ...completion,
          id: 'rule.late',
          kind: 'breach',
          expression:
            'confirmations.exists(c, c.confirmed_at > request.expired_at)',
        },
        {
          ...completion,
          id: 'rule.paid',
          expression: 'confirmations.exists(c, c.paid_minor_units > 0)',
        },
        {
          ...completion,
          id: 'rule.unavailable-limit',
          kind: 'breach',
          trigger: { event: 'on_deadline', subjectRef: step.entityId },
          bindings: { cutoff: { type: 'int' } },
          expression: 'cutoff > 0',
        },
      );
      const graph = createDomainGraph(model);
      const later = {
        ...step,
        sequence: 2,
        entityId: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        entityKind: 'fulfillment_confirmation' as const,
        stepId: 'paid',
        values: { confirmed_at: step.asOf, paid_minor_units: amount },
      };
      const flow = { steps: [step, later], fixtures: [] };
      const [missing, late] = buildDeterministicWhatIfTriggers(
        graph,
        flow,
        step,
      );
      for (const [trigger, isLate] of [
        [missing!, false],
        [late!, true],
      ] as const) {
        const { ruleOutcomes, unevaluatedRules, structuralBreach, breached } =
          evaluateWhatIfTrigger(graph, flow, step, trigger);
        expect(structuralBreach?.kind).toBe(trigger.category);
        expect(breached).toBe(true);
        expect(
          ruleOutcomes.map(({ ruleId, result }) => [ruleId, result]),
        ).toEqual([
          ['rule.late', false],
          ['rule.missing', true],
          ['rule.paid', false],
          [completion.id, false],
        ]);
        expect(unevaluatedRules).toMatchObject([
          {
            ruleId: 'rule.unavailable-limit',
            reason: expect.stringContaining('cutoff'),
          },
        ]);
        if (isLate)
          expect(
            createWhatIfScenario(graph, flow, step).apply(trigger.hypothesis)
              .attempts,
          ).toMatchObject([{ ok: false, status: 409 }]);
      }
      expect(later.values).toEqual({
        confirmed_at: step.asOf,
        paid_minor_units: amount,
      });
    },
  );

  it('uses the first failed completion after expiry and gives explicit breaches precedence', () => {
    const model = createProcurementModel();
    const completion = fixtureRuleOfKind(model.rules[0], 'completion');
    model.rules.push({
      ...completion,
      id: 'rule.always-complete',
      expression: 'true',
    });
    const graph = createDomainGraph(model);
    const [trigger] = buildDeterministicWhatIfTriggers(graph, trace, step);
    expect(
      evaluateWhatIfTrigger(graph, trace, step, trigger!).completionGap,
    ).toEqual({
      requestId: step.entityId,
      ruleId: completion.id,
      deadline: step.values.expired_at,
    });
    model.rules.push({
      ...completion,
      id: 'rule.explicit',
      kind: 'breach',
      expression: 'true',
    });
    expect(
      evaluateWhatIfTrigger(graph, trace, step, trigger!).completionGap,
    ).toBeUndefined();
  });

  it('offers both timing failures alongside a single verifiable shortfall', () => {
    const model = createProcurementModel();
    const amountRule = {
      ...model.rules[0]!,
      id: 'rule.amount',
      bindings: { request: { ref: step.entityId } },
      expression: 'request.requested_minor_units >= 100',
    };
    model.rules.push(amountRule, {
      ...amountRule,
      id: 'rule.second-threshold',
    });
    const current = {
      ...step,
      values: { ...step.values, requested_minor_units: 100 },
    };
    const graph = createDomainGraph(model);
    expect(
      buildDeterministicWhatIfTriggers(
        graph,
        { steps: [current], fixtures: [] },
        current,
      ).map(({ category }) => category),
    ).toEqual([
      'missing_confirmation',
      'late_confirmation',
      'deficit',
      'missing_proof',
    ]);
  });

  it('derives a deficit trigger from a filtered, summed series of confirmations', () => {
    const model = createProcurementModel();
    const completion = model.rules[0]!;
    completion.expression =
      'confirmations.filter(c, c.confirmed_at <= request.expired_at).map(c, c.paid_minor_units).sum() >= request.requested_minor_units';
    const graph = createDomainGraph(model);
    const request = {
      ...step,
      values: { ...step.values, requested_minor_units: 100 },
    };
    const flow = { steps: [request], fixtures: [] };
    const deficit = buildDeterministicWhatIfTriggers(graph, flow, request).find(
      (item) => item.category === 'deficit',
    );
    const confirmationId = graph.fulfillmentPair(step.entityId)!
      .confirmations[0]!.id;
    expect(deficit).toMatchObject({
      label: '「确认金额」不足',
      triggerSummary: '买方的确认金额略低于约定金额',
      hypothesis: {
        confirmedAt: step.asOf,
        downstreamValues: {
          [confirmationId]: { paid_minor_units: 99 },
        },
      },
    });
    expect(evaluateWhatIfTrigger(graph, flow, request, deficit!)).toMatchObject(
      {
        breached: true,
        ruleOutcomes: [
          expect.objectContaining({
            ruleId: completion.id,
            kind: 'completion',
            result: false,
          }),
        ],
      },
    );
  });

  it.each([
    { amounts: [100], lateAmount: 0 },
    { amounts: [40, 60], lateAmount: 0 },
    { amounts: [40, 61], lateAmount: 0 },
    { amounts: [40, 60], lateAmount: 20 },
  ])(
    'recomputes the deadline review with receipts $amounts and $lateAmount late',
    ({ amounts, lateAmount }) => {
      const model = createProcurementModel();
      const receipt = model.entities.find(
        ({ key }) => key === 'confirmation.payment',
      );
      if (receipt?.category !== 'evidence' || !receipt.responsibleRoleRef)
        throw new Error('Missing receipt or responsible role');
      const actorRef = receipt.responsibleRoleRef;
      const review = {
        ...receipt,
        id: 'confirmation.deadline-review',
        key: 'confirmation.deadline-review',
        label: '到期核对',
        attributes: receipt.attributes!.filter(
          ({ timeRole }) => timeRole === 'occurrence',
        ),
      };
      model.entities.push(review);
      const receiptBasis = model.relationships.find(
        ({ sourceRef, targetRef }) =>
          sourceRef === receipt.id && targetRef === step.entityId,
      )!;
      model.relationships.push({
        ...receiptBasis,
        id: 'relation.review-references-request',
        sourceRef: review.id,
      });
      receiptBasis.sourceCardinality = { min: 0, max: 'many' };
      review.attributes.push({
        name: 'agreed',
        label: '应收金额',
        meaning: '请求约定金额',
        valueType: 'int',
        required: true,
        source: {
          kind: 'reference',
          entityRef: step.entityId,
          attribute: 'requested_minor_units',
        },
      });
      const completion = fixtureRuleOfKind(model.rules[0], 'completion');
      const requestBinding = { request: { ref: step.entityId } };
      const reviewBinding = { review: { ref: review.id } };
      const receiptBinding = {
        receipts: { ref: receipt.id, cardinality: 'many' as const },
      };
      completion.trigger = {
        event: 'on_emit',
        subjectRef: review.id,
        requestRef: step.entityId,
      };
      completion.bindings = {
        reviews: { ref: review.id, cardinality: 'many' },
      };
      completion.expression = 'reviews.exists(r, !r.underpaid)';
      for (const [name, valueType, bindings, expression] of [
        [
          'received',
          'int',
          { ...requestBinding, ...receiptBinding },
          'receipts.filter(r, r.confirmed_at <= request.expired_at).map(r, r.paid_minor_units).sum()',
        ],
        [
          'outstanding',
          'int',
          reviewBinding,
          'review.agreed > review.received ? review.agreed - review.received : 0',
        ],
        ['underpaid', 'bool', reviewBinding, 'review.outstanding > 0'],
      ] as const) {
        const id = `rule.review-${name}`;
        review.attributes.push({
          name,
          label: name,
          meaning: name,
          valueType,
          required: true,
          derivedByRuleRef: id,
        });
        model.rules.push({
          ...fixtureRuleOfKind(model.rules[1], 'derivation'),
          id,
          bindings,
          expression,
          resultType: valueType,
          target: { entityRef: review.id, attribute: name },
        });
      }
      model.rules.push(
        {
          ...completion,
          id: 'rule.review-at-deadline',
          kind: 'precondition',
          trigger: { event: 'before_emit', subjectRef: review.id },
          bindings: { ...requestBinding, ...reviewBinding },
          expression: 'review.confirmed_at >= request.expired_at',
        },
        {
          ...completion,
          id: 'rule.valid-receipt',
          kind: 'precondition',
          trigger: { event: 'before_emit', subjectRef: receipt.id },
          bindings: { receipt: { ref: receipt.id } },
          expression: 'receipt.paid_minor_units > 0',
        },
      );
      const request = {
        ...step,
        values: { ...step.values, requested_minor_units: 100 },
      };
      const allAmounts = lateAmount ? [...amounts, lateAmount] : amounts;
      const receipts = allAmounts.map(
        (amount, index): FlowStepTrace => ({
          ...step,
          entityId: receipt.id,
          entityKind: 'fulfillment_confirmation',
          entityLabel: receipt.label,
          actorRef,
          sequence: index + 2,
          ref: `payment#receipt-${index}`,
          stepId: `receipt-${index}`,
          asOf:
            index === amounts.length
              ? '2026-12-31T01:10:00+08:00'
              : `2026-12-31T00:4${index}:00+08:00`,
          basedOn: [request.ref],
          values: { paid_minor_units: amount },
        }),
      );
      const reviewStep: FlowStepTrace = {
        ...receipts[0]!,
        entityId: review.id,
        entityLabel: review.label,
        sequence: receipts.length + 2,
        ref: 'payment#review',
        stepId: 'review',
        asOf: lateAmount
          ? '2026-12-31T01:20:00+08:00'
          : '2026-12-31T01:00:00+08:00',
        basedOn: [request.ref, ...receipts.map(({ ref }) => ref)],
        values: { underpaid: false },
      };
      const flow = { steps: [request, ...receipts, reviewStep], fixtures: [] };
      const graph = createDomainGraph(model);
      const scenario = createWhatIfScenario(graph, flow, request);
      const trigger = buildDeterministicWhatIfTriggers(
        graph,
        flow,
        request,
      ).find(({ category }) => category === 'deficit');
      expect(trigger).toMatchObject({
        label: '「确认金额」不足',
        hypothesis: {
          replay: {
            through: reviewStep.ref,
            stepRef: receipts[amounts.length - 1]!.ref,
            values: { paid_minor_units: expect.any(Number) },
          },
        },
      });
      expect(trigger!.triggerSummary).toContain('试算');
      const replay = trigger!.hypothesis.replay!;
      const normal = scenario.apply({ replay: { ...replay, values: {} } });
      expect(normal.requestState).toBe('completed');
      expect(normal.factsOf(reviewStep)).toMatchObject({
        received: amounts.reduce((sum, amount) => sum + amount, 0),
        outstanding: 0,
        underpaid: false,
      });
      const trial = scenario.apply(trigger!.hypothesis);
      for (const receipt of receipts) {
        if (receipt.ref !== replay.stepRef)
          expect(trial.factsOf(receipt)).toMatchObject(receipt.values);
      }
      const recomputed = trial.factsOf(reviewStep);
      expect(recomputed.received).toBeLessThan(100);
      expect(recomputed).toMatchObject({
        outstanding: 100 - Number(recomputed.received),
        underpaid: true,
      });
      expect(
        evaluateWhatIfTrigger(graph, flow, request, trigger!),
      ).toMatchObject({
        breached: true,
        ruleOutcomes: [{ ruleId: completion.id, result: false }],
        adjudication: {
          stepRef: reviewStep.ref,
          acceptedStepRefs: [...receipts, reviewStep].map(({ ref }) => ref),
        },
      });
      expect(() =>
        scenario.apply({
          replay: {
            through: reviewStep.ref,
            stepRef: reviewStep.ref,
            values: { underpaid: true },
          },
        }),
      ).toThrow('unknown or derived');

      const first = receipts[0]!;
      const prefix = { ...flow, steps: [request, first] };
      expect(
        buildDeterministicWhatIfTriggers(graph, prefix, request).some(
          ({ category }) => category === 'deficit',
        ),
      ).toBe(false);
      const beforeReview = scenario.apply({
        replay: { through: first.ref, stepRef: first.ref, values: {} },
      });
      expect(beforeReview.requestState).toBe('open');
      expect(reviewStep.values.underpaid).toBe(false);

      const underpaidRequest = {
        ...request,
        values: { ...request.values, requested_minor_units: 200 },
      };
      expect(
        buildDeterministicWhatIfTriggers(
          graph,
          { ...flow, steps: [underpaidRequest, ...receipts, reviewStep] },
          underpaidRequest,
        ).some(({ category }) => category === 'deficit'),
      ).toBe(false);
    },
  );

  it.each([
    [
      'confirmation',
      'completion',
      'request.requested_minor_units == item.amount',
      false,
    ],
    ['proof', 'breach', 'item.amount != request.requested_minor_units', true],
    [
      'confirmation',
      'breach',
      'item.amount < request.requested_minor_units',
      true,
    ],
  ] as const)(
    'verifies a shortfall on a %s using %s %s',
    (kind, ruleKind, expression, failedResult) => {
      const model = createProcurementModel();
      const graph = createDomainGraph(model);
      const pair = graph.fulfillmentPair(step.entityId)!;
      const source = (kind === 'proof' ? pair.proofs : pair.confirmations)[0]!;
      source.attributes!.push({
        name: 'amount',
        label: '实付金额',
        meaning: '单位为人民币分',
        valueType: 'int',
        required: false,
      });
      const rule = model.rules[0]!;
      rule.kind = ruleKind;
      rule.bindings = {
        request: { ref: step.entityId },
        item: { ref: source.id },
      };
      rule.expression = expression;
      model.rules.push({ ...rule, id: 'rule.same-limit' });
      const request = {
        ...step,
        values: { ...step.values, requested_minor_units: 3900 },
      };
      const flow = { steps: [request], fixtures: [] };
      const deficits = buildDeterministicWhatIfTriggers(
        graph,
        flow,
        request,
      ).filter((item) => item.category === 'deficit');
      expect(deficits).toHaveLength(1);
      expect(deficits[0]).toMatchObject({
        label: '「实付金额」不足',
        triggerSummary: '买方的实付金额只有 38.99元，少于约定的 39.00元',
        hypothesis: {
          confirmedAt: step.asOf,
          downstreamValues: { [source.id]: { amount: 3899 } },
        },
      });
      expect(
        evaluateWhatIfTrigger(graph, flow, request, deficits[0]!),
      ).toMatchObject({
        breached: true,
        ruleOutcomes: expect.arrayContaining([
          {
            ruleId: rule.id,
            kind: ruleKind,
            label: rule.label,
            description: rule.description,
            result: failedResult,
          },
        ]),
      });
    },
  );

  it.each([
    ['bool', 'r.result == true', false],
    ['bool', 'false != r.result', false],
    ['enum', 'r.result == "passed"', 'failed'],
  ] as const)(
    'verifies a %s quality counterexample for %s',
    (valueType, condition, abnormal) => {
      const model = createProcurementModel();
      const graph = createDomainGraph(model);
      const receipt = graph.fulfillmentPair(step.entityId)!.confirmations[0]!;
      receipt.attributes!.push({
        name: 'result',
        label: '核验结果',
        meaning: '核验结果',
        valueType,
        required: false,
      });
      model.rules[0]!.expression = `confirmations.exists(r, ${condition})`;
      const card = buildDeterministicWhatIfTriggers(graph, trace, step).find(
        (item) => item.category === 'quality_failed',
      )!;
      expect(card).toMatchObject({
        label: '「核验结果」未达标',
        hypothesis: {
          downstreamValues: { [receipt.id]: { result: abnormal } },
        },
      });
      expect(evaluateWhatIfTrigger(graph, trace, step, card)).toMatchObject({
        breached: true,
        ruleOutcomes: [{ kind: 'completion', result: false }],
      });
      model.rules[0]!.expression += ' && false';
      expect(
        buildDeterministicWhatIfTriggers(graph, trace, step).some(
          (item) => item.category === 'quality_failed',
        ),
      ).toBe(false);
    },
  );

  it('keeps main confirmations present and outstanding proofs absent for both binding cardinalities', () => {
    const model = createProcurementModel();
    const graph = createDomainGraph(model);
    const pair = graph.fulfillmentPair(step.entityId)!;
    const proof = pair.proofs[0]!;
    const rule = model.rules[0]!;
    rule.bindings = {
      receipt: { ref: pair.confirmations[0]!.id },
      proof: { ref: proof.id },
      proofs: { ref: proof.id, cardinality: 'many' },
    };
    rule.expression = 'receipt != null && proof != null && size(proofs) > 0';
    const trigger = buildDeterministicWhatIfTriggers(graph, trace, step).find(
      (item) => item.category === 'missing_proof',
    )!;
    const scenario = createWhatIfScenario(graph, trace, step);
    expect(trigger.triggerSummary).toBe(
      '买方虽已提交《付款确认》，但缺少《银行回单》',
    );
    expect(scenario.apply(trigger.hypothesis).bindingsOf(rule)).toEqual({
      receipt: { confirmed_at: step.asOf },
      proof: null,
      proofs: [],
    });
    expect(evaluateWhatIfTrigger(graph, trace, step, trigger)).toMatchObject({
      breached: true,
      ruleOutcomes: [{ result: false }],
    });
    expect(() =>
      scenario.apply({ downstreamValues: { [proof.id]: { unknown: 0 } } }),
    ).toThrow('unknown or derived');
  });

  it('evaluates absent single evidence without borrowing a later receipt or hiding other errors', () => {
    const graph = createDomainGraph(createProcurementModel());
    const later: FlowStepTrace = {
      ...step,
      sequence: 2,
      entityId: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      entityKind: 'fulfillment_confirmation',
      entityLabel: '付款确认',
      stepId: 'confirm',
      asOf: '2027-01-01T10:00:00+08:00',
      basedOn: [`${step.storyId}#${step.stepId}`],
      values: { paid_minor_units: 100 },
    };
    const trial = createWhatIfScenario(
      graph,
      { steps: [step, later], fixtures: [] },
      step,
    ).apply();
    const rule = {
      ...graph.rules()[0]!,
      bindings: {
        receipt: { ref: later.entityId },
        slip: { ref: 'bf5e7bcd-5fd6-53e1-af74-aacade851f6a' },
        request: { ref: step.entityId },
      },
    };
    expect(trial.bindingsOf(rule)).toEqual({
      receipt: null,
      slip: null,
      request: { ...step.values, started_at: step.asOf },
    });
    const decides = (expression: string) =>
      trial.decide({ ...rule, expression }).result;
    expect(decides('receipt == null && slip == null')).toBe(true);
    expect(() => decides('receipt.paid_minor_units > 0')).toThrow(
      'No such key: paid_minor_units',
    );
    expect(decides('receipt != null && receipt.paid_minor_units > 0')).toBe(
      false,
    );
    expect(decides('receipt.paid_minor_units > 0 || slip == null')).toBe(true);
    expect(() =>
      decides('cel.bind(r, receipt, r.paid_minor_units > 0)'),
    ).toThrow('No such key: paid_minor_units');
    expect(() => decides('receipt.typo > 0')).toThrow('No such key: typo');
    expect(() => decides('request.requested_minor_units > 0')).toThrow(
      'No such key',
    );
    expect(() =>
      trial.bindingsOf({
        ...rule,
        bindings: { contract: { ref: 'bec92c11-2455-5e8f-a8c0-07e6e3759259' } },
      }),
    ).toThrow(
      "requires one 'bec92c11-2455-5e8f-a8c0-07e6e3759259' example, found 0",
    );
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
        required: false,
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
      const card = buildDeterministicWhatIfTriggers(
        graph,
        { steps: [current], fixtures: [] },
        current,
        [rule],
      ).find((card) => card.category === 'deficit');
      expect(card?.triggerSummary).toContain(below);
      if (threshold) expect(card?.triggerSummary).toContain(threshold);
      expect(card?.triggerSummary).not.toMatch(/[？?]/u);
      expect(card?.triggerSummary).not.toMatch(/最小(?:货币)?单位|minorUnits/u);
      expect(card?.hypothesis?.values).toEqual({
        amount: { currency, minorUnits: 9999 },
      });
    },
  );
});
