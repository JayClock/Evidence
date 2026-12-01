import {
  buildDeterministicWhatIfTriggers,
  createDomainGraph,
  executeOperator,
  resolveStoryTraces,
} from '@evidence-poc/evidence-model-core';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence-poc/evidence-model-core/testing';
import { describe, expect, it, vi } from 'vitest';
import { extractExceptionStory } from './exceptionStoryExtractor.js';
import { EXCEPTION_STORY_EXTRACTION_PROMPT } from './prompts.js';

const compensation = {
  kind: 'compensation_pair',
  storySummary: '卖方向买方催付，买方付款后出具补付回单。',
  condition: '到期未付款',
  request: {
    name: 'Supplemental Payment Request',
    label: '补付请求',
    fulfillmentAction: '补足货款',
    responsibleRoleRef: 'role.seller',
    deadlineMeaning: '催付后三天内',
  },
  confirmation: {
    name: 'Supplemental Payment Receipt',
    label: '补付回单',
    responsibleRoleRef: 'role.buyer',
  },
};
const escalation = {
  kind: 'terminal_escalation',
  storySummary: '卖方提交仲裁申请书。',
  condition: '催付无果',
  remedyKind: 'arbitration',
  handoffName: 'Arbitration Application',
  handoffLabel: '仲裁申请书',
  responsibleRoleRef: 'role.seller',
};
const correction = {
  kind: 'rule_challenge',
  storySummary: '双方签署延期协议后可以放行。',
  targetRuleId: 'rule.payment-completed',
  rationale: '允许展期',
  suggestedCondition: '已确认展期则按新期限核对',
  missingEvidenceHint: '延期协议',
};
const clarification = {
  kind: 'needs_clarification',
  missingPoints: ['确认凭据'],
  followUpPrompt: '买方用什么凭据确认补付完成？',
};
const fixture = () => {
  const model = createProcurementModel();
  model.stories.push(createPaymentStory());
  const flow = resolveStoryTraces(model)[0]!;
  return {
    model,
    flow,
    currentStep: { storyId: 'payment', stepId: 'request' },
    exceptionStory: '  三天内补足货款并出具补付回单。  ',
  };
};

describe('exception story extraction', () => {
  it.each([compensation, escalation, correction, clarification])(
    'validates a $kind draft against the request snapshot',
    async (draft) => {
      const input = fixture();
      const before = structuredClone(input.model);
      const generate = vi.fn().mockResolvedValue(JSON.stringify(draft));
      await expect(
        extractExceptionStory(input, { agent: { generate } }),
      ).resolves.toEqual(draft);
      const [call] = generate.mock.calls[0]!;
      expect(call.systemPrompt).toBe(EXCEPTION_STORY_EXTRACTION_PROMPT);
      expect(JSON.parse(call.userPrompt)).toMatchObject({
        exceptionStory: input.exceptionStory.trim(),
        contractContext: {
          contractTitle: '采购合同',
          rightHolder: '卖方',
          obligor: '买方',
          availableRoles: [
            { id: 'role.buyer', label: '买方' },
            { id: 'role.seller', label: '卖方' },
          ],
        },
      });
      expect(input.model).toEqual(before);
    },
  );

  it('rebuilds native verdicts with full receipt names when the request has no decision rules', async () => {
    const input = fixture();
    input.model.rules = [];
    const graph = createDomainGraph(input.model);
    const step = input.flow.steps.find(
      ({ stepId }) => stepId === input.currentStep.stepId,
    )!;
    const confirmation = graph.fulfillmentPair(step.entityId)!
      .confirmations[0]!;
    confirmation.label = '买方财务与供应商共同签章的货款支付最终确认凭证';
    const expectedItems = [
      { id: confirmation.id, label: confirmation.label, kind: 'confirmation' },
    ];
    const generate = vi.fn().mockResolvedValue(compensation);
    const triggers = buildDeterministicWhatIfTriggers(
      graph,
      input.flow.steps,
      step,
    );
    expect(triggers).toHaveLength(2);
    for (const trigger of triggers) {
      await expect(
        extractExceptionStory(
          {
            ...input,
            triggerKind: trigger.category,
            triggerSummary: trigger.triggerSummary,
            expectedItems: trigger.expectedItems,
          },
          { agent: { generate } },
        ),
      ).resolves.toEqual(compensation);
      const prompt = JSON.parse(generate.mock.lastCall![0].userPrompt);
      expect(prompt).toMatchObject({
        rules: [],
        triggerKind: trigger.category,
        expectedItems,
        verdict: {
          breached: true,
          ruleOutcomes: [],
          structuralBreach: {
            kind: trigger.category,
            deadline: step.values.expired_at,
            expectedItems,
          },
        },
      });
      expect(prompt).not.toHaveProperty('targetedRuleId');
    }
    await expect(
      extractExceptionStory(
        {
          ...input,
          triggerKind: 'late_confirmation',
          triggerSummary: triggers[0]!.triggerSummary,
        },
        { agent: { generate } },
      ),
    ).rejects.toThrow('触发情境已变化');
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it('strips foreign roles and rule references, also when a request has no rules', async () => {
    const input = fixture();
    input.model.rules = [];
    input.model.entities.push({
      type: 'entity',
      id: 'role.outside',
      category: 'role',
      kind: 'party',
      name: 'External Buyer',
      label: '其他合同买方',
      contextRef: 'context.catalogue',
    });
    const generate = vi
      .fn()
      .mockResolvedValueOnce({
        ...compensation,
        request: {
          ...compensation.request,
          responsibleRoleRef: 'role.outside',
        },
        confirmation: {
          ...compensation.confirmation,
          responsibleRoleRef: 'party.buyer-agent',
        },
      })
      .mockResolvedValueOnce({
        ...escalation,
        responsibleRoleRef: 'role.unknown',
      })
      .mockResolvedValueOnce(correction);
    const extract = () => extractExceptionStory(input, { agent: { generate } });
    const pair = await extract();
    expect(pair.kind).toBe('compensation_pair');
    if (pair.kind === 'compensation_pair') {
      expect(pair.request).not.toHaveProperty('responsibleRoleRef');
      expect(pair.confirmation).not.toHaveProperty('responsibleRoleRef');
    }
    expect(await extract()).not.toHaveProperty('responsibleRoleRef');
    expect(await extract()).toMatchObject({ kind: 'needs_clarification' });
  });

  it('keeps the native verdict when a cross-pair rule depends on a later receipt', async () => {
    const input = fixture();
    const completion = input.model.rules[0]!;
    const acceptanceId = 'confirmation.acceptance';
    input.model.entities.push({
      ...input.model.entities.find(({ id }) => id === 'confirmation.payment')!,
      id: acceptanceId,
    });
    completion.bindings.acceptance = { ref: acceptanceId };
    completion.expression = 'acceptance.confirmed_at <= request.expired_at';
    const step = input.flow.steps.find(({ stepId }) => stepId === 'request')!;
    const [trigger] = buildDeterministicWhatIfTriggers(
      createDomainGraph(input.model),
      input.flow.steps,
      step,
    );
    const generate = vi.fn().mockResolvedValue(compensation);
    await extractExceptionStory(
      {
        ...input,
        triggerKind: trigger!.category,
        triggerSummary: trigger!.triggerSummary,
      },
      { agent: { generate } },
    );
    expect(
      JSON.parse(generate.mock.calls[0]![0].userPrompt).verdict,
    ).toMatchObject({
      breached: true,
      structuralBreach: { kind: 'missing_confirmation' },
      ruleOutcomes: [],
      unevaluatedRules: [
        {
          ruleId: completion.id,
          reason: expect.stringContaining(acceptanceId),
        },
      ],
    });
  });

  it('uses the signed contract term in preference to a carried request value', async () => {
    const input = fixture();
    input.model.entities
      .find(({ id }) => id === 'request.payment')!
      .attributes!.push({
        name: 'agreed_quantity',
        label: '采购数量',
        meaning: '合同约定数量',
        valueType: 'int',
        source: {
          kind: 'contract-term',
          entityRef: 'contract.procurement',
          attribute: 'quantity',
        },
      });
    const flow = {
      ...input.flow,
      steps: input.flow.steps.map((step) =>
        step.stepId === 'request'
          ? { ...step, values: { ...step.values, agreed_quantity: 3 } }
          : step,
      ),
    };
    const generate = vi.fn().mockResolvedValue(clarification);
    await extractExceptionStory({ ...input, flow }, { agent: { generate } });
    expect(
      JSON.parse(generate.mock.calls[0]![0].userPrompt).contractContext
        .contractTerms,
    ).toEqual([{ label: '采购数量', value: '2' }]);
  });

  it('supplies the modeled disposition and asks about a duplicate condition', async () => {
    const input = fixture();
    input.model = executeOperator(
      input.model,
      {
        operator: 'record_breach_outcome',
        input: {
          requestRef: 'request.payment',
          condition: escalation.condition,
          outcome: {
            kind: 'terminal_escalation',
            remedyKind: 'arbitration',
            handoff: {
              id: 'evidence.handoff',
              name: escalation.handoffName,
              label: escalation.handoffLabel,
            },
          },
        },
      },
      { source: 'ui' },
    ).document;
    const generate = vi.fn().mockResolvedValue(escalation);
    expect(
      await extractExceptionStory(input, { agent: { generate } }),
    ).toMatchObject({ kind: 'needs_clarification' });
    expect(
      JSON.parse(generate.mock.calls[0]![0].userPrompt).contractContext
        .modeledBreachOutcomes,
    ).toEqual([
      {
        kind: 'terminal_escalation',
        condition: escalation.condition,
        remedyKind: 'arbitration',
        handoffTitle: escalation.handoffLabel,
      },
    ]);
  });

  it('rejects non-requests, stale rule references and empty stories before invoking the model', async () => {
    const input = fixture();
    const generate = vi.fn();
    for (const stepId of ['sign', 'confirm']) {
      await expect(
        extractExceptionStory(
          { ...input, currentStep: { ...input.currentStep, stepId } },
          { agent: { generate } },
        ),
      ).rejects.toThrow(
        'Exception story extraction is only available for fulfillment requests.',
      );
    }
    await expect(
      extractExceptionStory(
        { ...input, targetedRuleId: 'rule.foreign' },
        { agent: { generate } },
      ),
    ).rejects.toThrow('目标规则');
    await expect(
      extractExceptionStory(
        { ...input, exceptionStory: ' ' },
        { agent: { generate } },
      ),
    ).rejects.toThrow('1–4000');
    expect(generate).not.toHaveBeenCalled();
  });

  it.each([
    { ...compensation, request: { ...compensation.request, fine: 100 } },
    { ...clarification, missingPoints: ['谁', '何时', '做什么'] },
    { ...escalation, remedyKind: 'fine' },
  ])('rejects unmodeled fields and invalid alternatives', async (draft) => {
    await expect(
      extractExceptionStory(fixture(), {
        agent: { generate: async () => draft },
      }),
    ).rejects.toThrow();
  });
});
