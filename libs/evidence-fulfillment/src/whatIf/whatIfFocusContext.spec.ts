import { describe, expect, it } from 'vitest';

import { createDomainGraph, resolveStoryTraces } from '@evidence/model-core';
import {
  createPaymentStory,
  createProcurementModel,
  fixtureRuleOfKind,
} from '@evidence/model-core/testing';

import { buildDeterministicWhatIfTriggers } from './whatIfTriggers.js';
import {
  buildWhatIfFocusContext,
  type WhatIfFocusContext,
} from './whatIfFocusContext.js';

const focus = {
  flowId: 'payment',
  storyId: 'payment',
  stepId: 'request',
  entityId: '186b3e07-8be8-5cea-ad93-f899c416d066',
};

function fixture() {
  const model = createProcurementModel();
  model.stories.push(createPaymentStory());
  return model;
}

describe('What-If focus context', () => {
  it('opens an interview with or without a selected trigger on a fixture-backed request', () => {
    const model = fixture();
    const product = model.entities.find(
      (entity) => entity.key === 'thing.product',
    )!;
    if (product.category !== 'participant')
      throw new Error('Expected a product');

    const story = model.stories[0]!;
    story.fixtures = [
      {
        id: 'register',
        workObjectRef: product.id,
        values: { product_code: 'SKU-1' },
      },
    ];
    story.steps[0]!.basedOn.push('register');
    const receipt = model.entities.find(
      ({ id }) => id === story.steps[2]!.workObjectRef,
    )!;
    receipt.attributes!.find(
      ({ name }) => name === 'paid_minor_units',
    )!.required = false;
    const graph = createDomainGraph(model);
    expect(buildWhatIfFocusContext(graph, focus)).toMatchObject({
      request: { id: focus.entityId },
      verdict: undefined,
    });
    expect(
      buildWhatIfFocusContext(graph, {
        ...focus,
        triggerKind: 'late_confirmation',
      }),
    ).toMatchObject({
      request: { id: focus.entityId },
      verdict: {
        breached: true,
        structuralBreach: { kind: 'late_confirmation' },
        attempts: [{ entityRef: receipt.id, ok: true, status: 201 }],
      },
    });
  });

  it.each(['missing_confirmation', 'late_confirmation'] as const)(
    'reconstructs %s without a decision rule',
    (category) => {
      const document = fixture();
      document.rules = document.rules.filter(
        (rule) => rule.kind === 'derivation',
      );
      document.entities.push(
        {
          type: 'entity',
          category: 'context',
          kind: 'pre_contract',
          id: 'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
          key: 'context.sourcing',
          name: 'Sourcing',
          label: '询报价',
        },
        {
          type: 'entity',
          category: 'role',
          kind: 'party',
          id: '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
          key: 'role.inquirer',
          name: 'Inquirer',
          label: '询价方',
          contextRef: 'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
        },
        {
          type: 'entity',
          category: 'role',
          kind: 'party',
          id: 'ac028bd8-9ce4-5925-a8c2-1651da0f3e8b',
          key: 'role.observer',
          name: 'Observer',
          label: '见证方',
          contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        },
      );
      const graph = createDomainGraph(document);
      const receipt = graph.fulfillmentPair(focus.entityId)!.confirmations[0]!;
      receipt.label = '买方财务与供应商共同签章的货款支付最终确认凭证';
      const flow = resolveStoryTraces(document)[0]!;
      const step = flow.steps.find(({ stepId }) => stepId === focus.stepId)!;
      const trigger = buildDeterministicWhatIfTriggers(graph, flow, step).find(
        (item) => item.category === category,
      )!;
      const before = structuredClone(document);
      const context = buildWhatIfFocusContext(graph, {
        ...focus,
        triggerKind: category,
        triggerSummary: trigger.triggerSummary,
      });
      expect(context).toMatchObject({
        forkSource: {
          storyId: focus.storyId,
          stepId: focus.stepId,
          asOf: trigger.hypothesis.asOf,
        },
        triggerSummary: trigger.triggerSummary,
        triggerKind: category,
        verdict: {
          breached: true,
          ruleOutcomes: [],
          attempts:
            category === 'late_confirmation'
              ? [
                  {
                    entityRef: receipt.id,
                    entityLabel: receipt.label,
                    ok: false,
                    status: 422,
                    code: 'input.invalid',
                  },
                ]
              : [],
          structuralBreach: {
            kind: category,
            deadline: document.stories[0]!.steps[1]!.values.expired_at,
            expectedItems: [
              { id: receipt.id, label: receipt.label, kind: 'confirmation' },
              { label: '银行回单', kind: 'proof' },
            ],
          },
        },
        blockedSteps: [{ entityId: receipt.id, entityLabel: receipt.label }],
        contractContext: {
          contractTitle: '采购合同',
          rightHolder: '卖方',
          obligor: '买方',
          availableRoles: [
            { id: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4', label: '卖方' },
          ],
        },
      });
      expect(document).toEqual(before);
    },
  );

  it.each([1, 2])(
    'isolates a rejected late confirmation with %i replayed prerequisites',
    (copies) => {
      const model = fixture();
      const payment = model.stories[0]!;
      const receipt = payment.steps[2]!;
      model.stories.push(
        {
          ...payment,
          id: 'production',
          prerequisites: [{ storyId: payment.id, alias: 'materials' }],
          steps: [
            {
              ...payment.steps[1]!,
              id: 'consume',
              sequence: 1,
              basedOn: ['materials#confirm'],
            },
            {
              ...receipt,
              id: 'finish',
              sequence: 2,
              basedOn: ['consume', 'materials#confirm'],
            },
          ],
        },
        {
          ...payment,
          id: 'assembly',
          prerequisites: Array.from({ length: copies }, (_, index) => ({
            storyId: 'production',
            alias: `batch-${index}`,
          })),
          steps: [],
        },
      );
      model.journeys.push({
        type: 'journey',
        id: 'supply-chain',
        title: '原料与生产',
        rootStoryId: 'assembly',
        prerequisiteBindings: [],
        roleBindings: [],
      });
      const flow = resolveStoryTraces(model).find(
        ({ flowId }) => flowId === 'supply-chain',
      )!;
      const graph = createDomainGraph(model);
      const selected = {
        ...focus,
        flowId: flow.flowId,
        triggerKind: 'late_confirmation' as const,
      };
      const stepRefs = new Map(
        flow.steps.map(({ sequence, ref }) => [sequence, ref]),
      );
      const blockedRefs = (context: WhatIfFocusContext) =>
        context.blockedSteps.map(({ sequence }) => stepRefs.get(sequence));
      for (let index = 0; index < copies; index++) {
        const alias = `batch-${index}`;
        const context = buildWhatIfFocusContext(graph, {
          ...selected,
          stepRef: `${alias}/materials#request`,
        });
        expect(context.verdict).toMatchObject({
          breached: true,
          attempts: [
            { entityRef: receipt.workObjectRef, ok: false, status: 422 },
          ],
          ruleOutcomes: [{ kind: 'completion', result: false }],
        });
        expect(blockedRefs(context)).toEqual([
          `${alias}/materials#confirm`,
          `${alias}#consume`,
          `${alias}#finish`,
        ]);
      }
      if (copies === 1) {
        expect(blockedRefs(buildWhatIfFocusContext(graph, selected))).toEqual([
          'batch-0/materials#confirm',
          'batch-0#consume',
          'batch-0#finish',
        ]);
      } else {
        expect(() => buildWhatIfFocusContext(graph, selected)).toThrow(
          '履约请求',
        );
      }
    },
  );

  it('passes the rejected confirmation and its failing rule to the agent', () => {
    const model = fixture();
    const receipt = model.stories[0]!.steps[2]!;
    model.entities
      .find(({ id }) => id === receipt.workObjectRef)!
      .attributes!.find(({ name }) => name === 'paid_minor_units')!.required =
      false;
    model.rules.push({
      ...fixtureRuleOfKind(model.rules[0], 'completion'),
      id: 'rule.reject-late-confirmation',
      kind: 'precondition',
      trigger: { event: 'before_emit', subjectRef: receipt.workObjectRef },
      bindings: {
        request: { ref: focus.entityId },
        asOf: { type: 'timestamp' },
      },
      expression: 'asOf <= request.expired_at',
    });
    const context = buildWhatIfFocusContext(createDomainGraph(model), {
      ...focus,
      triggerKind: 'late_confirmation',
    });
    expect(context.verdict?.attempts).toEqual([
      expect.objectContaining({
        entityRef: receipt.workObjectRef,
        ok: false,
        status: 409,
        code: 'guard.rejected',
        failedRuleRef: 'rule.reject-late-confirmation',
        message: expect.any(String),
      }),
    ]);
  });

  it.each(['quality_failed', 'missing_proof'] as const)(
    'rebuilds the %s trial and its blocked scenes',
    (triggerKind) => {
      const graph = createDomainGraph(fixture());
      const pair = graph.fulfillmentPair(focus.entityId)!;
      const receipt = pair.confirmations[0]!;
      receipt.attributes!.push({
        name: 'accepted',
        label: '核验结果',
        meaning: '核验是否通过',
        valueType: 'bool',
        required: false,
      });
      const rule = graph.rules()[0]!;
      rule.expression = 'confirmations.exists(r, r.accepted == true)';
      const context = buildWhatIfFocusContext(graph, { ...focus, triggerKind });
      expect(context).toMatchObject({
        triggerKind,
        triggerSummary: expect.stringContaining(receipt.label),
        verdict: { breached: true },
        blockedSteps: [{ entityId: receipt.id }],
        hypothesis:
          triggerKind === 'missing_proof'
            ? { omitProofs: true }
            : { downstreamValues: { [receipt.id]: { accepted: false } } },
      });
    },
  );

  it('retains the verified structural verdict when a decision lacks a later receipt', () => {
    const model = fixture();
    const rule = model.rules[0]!;
    const acceptanceId = 'confirmation.acceptance';
    model.entities.push({
      ...model.entities.find(
        ({ id }) => id === '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      )!,
      id: acceptanceId,
      key: acceptanceId,
    });
    rule.bindings.acceptance = { ref: acceptanceId };
    rule.expression = 'acceptance.confirmed_at <= request.expired_at';
    expect(
      buildWhatIfFocusContext(createDomainGraph(model), {
        ...focus,
        triggerKind: 'missing_confirmation',
      }).verdict,
    ).toMatchObject({
      breached: true,
      structuralBreach: { kind: 'missing_confirmation' },
      ruleOutcomes: [],
      unevaluatedRules: [
        { ruleId: rule.id, reason: expect.stringContaining(acceptanceId) },
      ],
    });
  });

  it('uses the signed term and supplies existing remedies without inventing a hypothesis', () => {
    const model = fixture();
    model.entities
      .find(({ id }) => id === focus.entityId)!
      .attributes!.push({
        name: 'agreed_quantity',
        label: '采购数量',
        meaning: '合同约定数量',
        valueType: 'int',
        required: false,
        source: {
          kind: 'reference',
          entityRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
          attribute: 'quantity',
        },
      });
    model.stories[0]!.steps.find(
      ({ id }) => id === focus.stepId,
    )!.values.agreed_quantity = 3;
    const handoffRef = '713ff367-72b2-4db8-b4bc-1599d2cf42a1';
    model.entities.push({
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      id: handoffRef,
      key: 'evidence.handoff',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      name: 'Arbitration Application',
      label: '仲裁申请书',
    });
    model.relationships.push({
      type: 'relationship',
      id: 'relation.payment-escalation',
      kind: 'references',
      flowKind: 'escalation',
      terminalRemedyKind: 'arbitration',
      sourceRef: handoffRef,
      targetRef: focus.entityId,
      label: '移交争议处理',
      notes: '催付无果',
    });
    const context = buildWhatIfFocusContext(createDomainGraph(model), focus);
    expect(context.verdict).toBeUndefined();
    expect(context.forkSource).not.toHaveProperty('asOf');
    expect(context.contractContext).toMatchObject({
      contractTerms: [{ label: '采购数量', value: '2' }],
      modeledBreachOutcomes: [
        {
          kind: 'terminal_escalation',
          condition: '催付无果',
          remedyKind: 'arbitration',
          handoffTitle: '仲裁申请书',
        },
      ],
    });
  });

  it.each([
    [{ flowId: 'gone' }, '业务流'],
    [{ stepId: 'confirm' }, '履约请求'],
    [{ stepRef: 'payment#confirm' }, '履约请求'],
    [{ entityId: 'bec92c11-2455-5e8f-a8c0-07e6e3759259' }, '履约请求'],
    [{ targetedRuleId: 'rule.foreign' }, '目标规则'],
    [
      { triggerKind: 'late_confirmation' as const, triggerSummary: '过期情境' },
      '触发情境',
    ],
  ])('rejects stale or mismatched focus %j', (override, error) => {
    expect(() =>
      buildWhatIfFocusContext(createDomainGraph(fixture()), {
        ...focus,
        ...override,
      }),
    ).toThrow(error);
  });
});
