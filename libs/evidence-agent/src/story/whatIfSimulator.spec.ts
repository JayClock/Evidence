import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { describe, expect, it, vi } from 'vitest';

import {
  WHAT_IF_EXPLANATION_PROMPT,
  WHAT_IF_EXTRACTION_PROMPT,
  WHAT_IF_SPECULATIVE_PROMPT,
} from './prompts.js';
import { flowFixture, modelFixture, stepFixture } from './testing/fixtures.js';
import { projectStoryFacts } from './flowStoryProjector.js';
import { createStoryNarrator } from './storyNarrator.js';
import type { WhatIfInput } from './types.js';
import { simulateWhatIf } from './whatIfSimulator.js';

type StrictInput = Omit<WhatIfInput, 'allowSpeculative'>;
const fixture = (): { -readonly [K in keyof StrictInput]: StrictInput[K] } => {
  const model = modelFixture();
  Object.assign(model.entities.find(({ id }) => id === 'context.purchase')!, {
    label: '采购结算',
    rootRefs: ['contract.purchase'],
  });
  model.entities.push({
    type: 'entity',
    id: 'contract.purchase',
    category: 'evidence',
    kind: 'contract',
    label: '采购合同',
    roleRefs: ['role.seller', 'role.buyer'],
    attributes: [
      {
        name: 'price',
        label: '合同价款',
        meaning: '约定价款',
        valueType: 'int',
      },
    ],
    sourceSnippet: { text: '原始合同摘录', source: 'contract' },
  });
  const requestEntity = model.entities.find(
    ({ id }) => id === 'request.payment',
  )!;
  Object.assign(requestEntity, {
    responsibleRoleRef: 'role.seller',
    fulfillmentAction: '支付采购货款',
  });
  requestEntity.attributes![0]!.source = {
    kind: 'contract-term',
    entityRef: 'contract.purchase',
    attribute: 'price',
  };
  requestEntity.attributes!.push({
    name: 'expired_at',
    timeRole: 'deadline',
    label: '付款期限',
    meaning: '约定的最迟付款时间',
    valueType: 'timestamp',
  });
  model.entities.push({
    type: 'entity',
    id: 'confirmation.payment',
    category: 'evidence',
    kind: 'fulfillment_confirmation',
    label: '付款确认单',
    contextRef: 'context.purchase',
    attributes: [
      {
        name: 'confirmed_at',
        timeRole: 'occurrence',
        label: '付款时间',
        meaning: '实际支付时间',
        valueType: 'timestamp',
      },
      {
        name: 'paid_amount',
        label: '已付金额',
        meaning: '本次实付金额',
        valueType: 'int',
      },
    ],
  });
  model.relationships.push({
    type: 'relationship',
    id: 'relation.payment',
    kind: 'references',
    label: '确认付款请求',
    sourceRef: 'confirmation.payment',
    targetRef: 'request.payment',
  });
  const bindings = {
    request: { ref: 'request.payment' },
    payment: { ref: 'confirmation.payment' },
  };
  model.rules.push(
    {
      type: 'rule',
      id: 'rule.payment-breach',
      kind: 'breach',
      label: '付款逾期',
      description: '实际付款时间晚于约定期限时构成逾期',
      contextRef: 'context.purchase',
      bindings,
      expression: 'payment.confirmed_at > request.expired_at',
      resultType: 'bool',
    },
    {
      type: 'rule',
      id: 'rule.payment-completion',
      kind: 'completion',
      label: '付款金额足额',
      description: '实付金额达到请求金额',
      contextRef: 'context.purchase',
      bindings,
      expression: 'payment.paid_amount >= request.amount',
      resultType: 'bool',
    },
  );
  const request = stepFixture({
    stepId: 'request',
    values: { ref: 'PAY-1', amount: 100, expired_at: '2026-04-01T23:59:59Z' },
  });
  const payment = stepFixture({
    sequence: 2,
    entityId: 'confirmation.payment',
    entityKind: 'fulfillment_confirmation',
    entityLabel: '付款确认单',
    stepId: 'confirm',
    targetActorRef: 'role.seller',
    actorRef: 'role.buyer',
    basedOn: ['purchase#request'],
    values: {
      ref: 'PAY-2',
      confirmed_at: '2026-04-01T12:00:00Z',
      paid_amount: 100,
    },
    asOf: '2026-04-01T12:00:00Z',
  });
  return {
    model,
    flow: flowFixture([request, payment]),
    currentStep: { storyId: request.storyId, stepId: request.stepId },
    hypothesisQuestion: '如果到了4月2日买方仍未付款会怎样？',
  };
};

const explanation = {
  businessImpactExplanation:
    '若到了4月2日买方财务部仍未按《采购合同》支付货款，供应商销售部就无法凭《付款确认单》核销《付款申请单》上的款项。此时已超过双方约定的期限，依赖这笔货款的交付需要暂缓。双方应逐笔核对到账记录和仍欠的凭据，再确认补正及后续交付安排。',
};

const signed = (stepId: string, sequence = 1, price = 100) =>
  stepFixture({
    entityId: 'contract.purchase',
    entityKind: 'contract',
    entityLabel: '采购合同',
    stepId,
    sequence,
    values: { price },
  });

describe('native CEL What-If sandbox', () => {
  it('evaluates a value-only question at the current step’s business time', async () => {
    const input = fixture();
    input.hypothesisQuestion = '如果请求金额改为80元，会怎样？';
    const values = { amount: 80 };
    const generate = vi
      .fn()
      .mockResolvedValueOnce({ values })
      .mockResolvedValueOnce(explanation);
    const result = await simulateWhatIf(input, { agent: { generate } });
    expect(JSON.parse(generate.mock.calls[0][0].userPrompt)).toMatchObject({
      step: { asOf: '2026-04-01T10:00:00Z' },
    });
    expect(result.hypothesis).toEqual({ values });
    expect(JSON.parse(generate.mock.calls[1][0].userPrompt)).toMatchObject({
      storyContext: { displayDate: '2026年4月1日 10:00 UTC' },
      contractContext: { contractTerms: [{ label: '合同价款', value: '100' }] },
    });
  });
  it('extracts an overdue request clock, computes CEL decisions and only then explains', async () => {
    const input = fixture();
    const original = structuredClone(input);
    const generate = vi
      .fn()
      .mockResolvedValueOnce({
        asOf: '2026-04-02T12:00:00Z',
      })
      .mockResolvedValueOnce(explanation);
    const result = await simulateWhatIf(input, { agent: { generate } });
    expect(result.ruleOutcome).toEqual({
      ruleId: 'rule.payment-breach',
      label: '付款逾期',
      kind: 'breach',
      description: '实际付款时间晚于约定期限时构成逾期',
      result: false,
    });
    expect(result.ruleOutcomes).toEqual([
      result.ruleOutcome,
      {
        ruleId: 'rule.payment-completion',
        label: '付款金额足额',
        kind: 'completion',
        description: '实付金额达到请求金额',
        result: false,
      },
    ]);
    expect(result.businessImpactExplanation).toBe(
      explanation.businessImpactExplanation,
    );
    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate.mock.calls[0]![0].systemPrompt).toBe(
      WHAT_IF_EXTRACTION_PROMPT,
    );
    const request = generate.mock.calls[1]![0];
    expect(request.systemPrompt).toBe(WHAT_IF_EXPLANATION_PROMPT);
    expect(JSON.parse(request.userPrompt)).toMatchObject({
      storyContext: {
        actorLabel: '供应商销售部',
        counterpartyLabel: '买方财务部',
        workObjectTitle: '付款申请单',
        referenceCode: 'PAY-1',
        displayDate: '2026年4月2日 12:00 UTC',
        completionGap: { missingConfirmations: ['付款确认单'] },
      },
      changes: [],
      obligations: [
        {
          workObjectTitle: '付款申请单',
          action: '支付采购货款',
          obligor: '买方财务部',
          rightHolder: '供应商销售部',
        },
      ],
      upstream: [],
      ruleOutcomes: [
        { label: '付款逾期', kind: '违约约定', result: '该违约约定未触发' },
        {
          label: '付款金额足额',
          kind: '完成条件',
          result: '截止时仍未达成，构成逾期违约',
        },
      ],
    });
    expect(request.userPrompt).not.toMatch(
      /rule\.payment|paid_amount|confirmed_at|"expression"|"bindings"|T12:00:00|\btrue\b|\bfalse\b/u,
    );
    expect(input).toEqual(original);
  });

  it('supports deterministic structured overrides and explicit single-rule selection', async () => {
    const input = fixture();
    input.ruleId = 'rule.payment-completion';
    input.hypothesis = { values: { amount: 50 } };
    const generate = vi.fn().mockResolvedValue({
      businessImpactExplanation: '实付不足，付款尚未完成。',
    });
    const result = await simulateWhatIf(input, { agent: { generate } });
    expect(result.ruleOutcome).toEqual({
      ruleId: 'rule.payment-completion',
      label: '付款金额足额',
      kind: 'completion',
      description: '实付金额达到请求金额',
      result: false,
    });
    expect(result.ruleOutcomes).toHaveLength(1);
    expect(generate).toHaveBeenCalledOnce();
    expect(generate.mock.calls[0]![0].systemPrompt).toBe(
      WHAT_IF_EXPLANATION_PROMPT,
    );
  });

  it('does not confuse a later evaluation clock with a late actual payment', async () => {
    const input = fixture();
    input.hypothesis = { asOf: '2026-04-02T12:00:00Z' };
    const generate = vi.fn().mockResolvedValue(explanation);
    expect(
      (await simulateWhatIf(input, { agent: { generate } })).ruleOutcome.result,
    ).toBe(false);
  });

  it('infers a request breach only after its effective deadline when its sole completion decision is false', async () => {
    const input = fixture();
    const due = '2026-04-01T23:59:59Z';
    const later = '2026-04-02T00:00:00Z';
    const simulate = (asOf: string, values?: Record<string, unknown>) =>
      simulateWhatIf(
        { ...input, hypothesis: { asOf, values } },
        { explanation: 'local' },
      );
    const completion = input.model.rules[1]!;
    completion.bindings = { payment: { ref: 'confirmation.payment' } };
    completion.expression = 'payment.paid_amount >= 100';
    const after = await simulate(later);
    expect(
      after.ruleOutcomes.map(({ kind, result }) => [kind, result]),
    ).toEqual([
      ['breach', false],
      ['completion', false],
    ]);
    expect(after.completionGap).toEqual({
      requestId: 'request.payment',
      ruleId: completion.id,
      deadline: due,
    });
    expect(after.businessImpactExplanation).toMatch(
      /付款申请单.*买方财务部尚未出具《付款确认单》.*已超过约定的截止时限.*履约条件未达成.*后续步骤将被阻断/u,
    );
    expect(after.businessImpactExplanation).not.toContain('未触发违约');
    expect((await simulate(due)).completionGap).toBeUndefined();
    expect(
      (await simulate(input.flow.steps[0]!.asOf)).completionGap,
    ).toBeUndefined();
    expect(
      (await simulate(later, { expired_at: later })).completionGap,
    ).toBeUndefined();
    completion.expression = 'payment == null';
    expect((await simulate(later)).completionGap).toBeUndefined();
    completion.expression = 'payment.paid_amount >= 100';
    input.model.rules.push({ ...completion, id: 'rule.another-completion' });
    expect((await simulate(later)).completionGap).toBeUndefined();
    input.model.rules.pop();
    input.model.rules[0]!.expression = 'payment == null';
    expect((await simulate(later)).completionGap).toBeUndefined();
  });

  it('supplies the verified deadline, missing receipt and completion gap to the narrator', async () => {
    const input = fixture();
    const generate = vi
      .fn()
      .mockResolvedValue({ businessImpactExplanation: '待核对' });
    const result = await simulateWhatIf(
      {
        ...input,
        hypothesis: { asOf: '2026-04-02T00:00:00Z' },
      },
      { agent: { generate } },
    );
    expect(JSON.parse(generate.mock.calls[0]![0].userPrompt)).toMatchObject({
      storyContext: {
        completionGap: {
          deadline: '2026年4月1日 23:59:59 UTC',
          missingConfirmations: ['付款确认单'],
        },
      },
      ruleOutcomes: [
        { result: '该违约约定未触发' },
        { result: '截止时仍未达成，构成逾期违约' },
      ],
    });
    expect(result.businessImpactExplanation).toContain('后续步骤将被阻断');
  });

  it('grounds explanations, speculation and cached challenges in the same contract without a signing scene', async () => {
    const input = fixture();
    const { model, flow } = input;
    const current = flow.steps[0]!;
    const request = model.entities.find(({ id }) => id === current.entityId)!;
    const receipt = model.entities.find(
      ({ id }) => id === 'confirmation.payment',
    )!;
    model.entities.push(
      { ...request, id: 'request.refund', label: '退款请求' },
      { ...receipt, id: 'confirmation.refund', label: '退款回执' },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'other_evidence',
        id: 'evidence.handoff',
        label: '仲裁移交书',
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'contract',
        id: 'contract.other',
        label: '无关合同',
      },
    );
    const edge = model.relationships[0]!;
    model.relationships.push(
      {
        ...edge,
        id: 'rel.refunded',
        sourceRef: 'confirmation.refund',
        targetRef: 'request.refund',
      },
      {
        ...edge,
        id: 'rel.compensate',
        sourceRef: 'request.refund',
        flowKind: 'breach_compensation',
        notes: '逾期未付则退款',
      },
      {
        ...edge,
        id: 'rel.escalate',
        sourceRef: 'evidence.handoff',
        flowKind: 'escalation',
        terminalRemedyKind: 'arbitration',
        notes: '争议未解决则移交',
      },
    );
    const expected = {
      contractTitle: '采购合同',
      contextTitle: '采购结算',
      rightHolder: '供应商销售部',
      obligor: '买方财务部',
      contractTerms: [{ label: '合同价款', value: '100' }],
      modeledBreachOutcomes: [
        {
          kind: 'compensation_pair',
          condition: '逾期未付则退款',
          requestTitle: '退款请求',
          confirmationTitles: ['退款回执'],
        },
        {
          kind: 'terminal_escalation',
          condition: '争议未解决则移交',
          remedyKind: 'arbitration',
          handoffTitle: '仲裁移交书',
        },
      ],
    };
    const generate = vi.fn().mockResolvedValue(explanation);
    await simulateWhatIf(
      { ...input, hypothesis: { asOf: '2026-04-02T12:00:00Z' } },
      { agent: { generate } },
    );
    await simulateWhatIf(
      { ...input, model: { ...model, rules: [] }, allowSpeculative: true },
      { agent: { generate } },
    );

    const scene = projectStoryFacts(flow, model).scenes[0]!;
    const authored = {
      ...scene,
      narrative: { ...scene.narrative, status: 'authored' as const },
    };
    const narrator = createStoryNarrator({ agent: { generate } });
    const enrich = () =>
      narrator.enrichStep(authored, [], {
        challengeSource: {
          graph: createDomainGraph(model),
          steps: flow.steps,
          current,
        },
      });
    generate.mockResolvedValue({ challenges: [] });
    expect((await enrich())?.cached).toBe(false);
    expect(generate).toHaveBeenCalledTimes(3);
    for (const [{ userPrompt }] of generate.mock.calls) {
      expect(JSON.parse(userPrompt).contractContext).toEqual(expected);
      expect(userPrompt).not.toMatch(/原始合同摘录|无关合同/u);
    }
    model.entities.find(
      ({ id }) => id === 'contract.purchase',
    )!.sourceSnippet!.text = '修订的原始合同摘录';
    expect((await enrich())?.cached).toBe(true);
    model.relationships.find(({ id }) => id === 'rel.compensate')!.notes =
      '逾期七天才退款';
    expect((await enrich())?.cached).toBe(false);
    expect(generate.mock.lastCall![0].userPrompt).toContain('逾期七天才退款');
  });

  it('uses only the signed fields sourced by the request or read by its decision', async () => {
    const input = fixture();
    const contract = input.model.entities.find(
      ({ id }) => id === 'contract.purchase',
    )!;
    contract.attributes!.push(
      {
        name: 'minimum',
        label: '起付金额',
        meaning: '付款下限',
        valueType: 'int',
      },
      {
        name: 'annex',
        label: '合同附件原文',
        meaning: '附件',
        valueType: 'string',
      },
    );
    input.model.entities.push({
      ...contract,
      id: 'contract.other',
      label: '无关合同',
    });
    const signature = signed('signed', 1, 120);
    Object.assign(signature.values, { minimum: 90, annex: '原始合同摘录' });
    const other = {
      ...signed('other', 2),
      entityId: 'contract.other',
      entityLabel: '无关合同',
    };
    const current = {
      ...input.flow.steps[0]!,
      sequence: 3,
      basedOn: ['purchase#signed', 'purchase#other'],
    };
    input.flow = flowFixture([signature, other, current]);
    input.model.rules[1]!.bindings.contract = { ref: contract.id };
    input.model.rules[1]!.expression = 'request.amount >= contract.minimum';
    const generate = vi.fn().mockResolvedValue(explanation);
    await simulateWhatIf(
      { ...input, hypothesis: { values: { amount: 80 } } },
      { agent: { generate } },
    );
    const scene = projectStoryFacts(input.flow, input.model).scenes[2]!;
    generate.mockResolvedValue({ challenges: [] });
    await createStoryNarrator({ agent: { generate } }).enrichStep(
      { ...scene, narrative: { ...scene.narrative, status: 'authored' } },
      [{ stepIndex: 1, headline: '签约', summary: '原始合同摘录' }],
      {
        challengeSource: {
          graph: createDomainGraph(input.model),
          steps: input.flow.steps,
          current,
        },
      },
    );
    expect(generate).toHaveBeenCalledTimes(2);
    for (const [{ userPrompt }] of generate.mock.calls) {
      expect(JSON.parse(userPrompt).contractContext.contractTerms).toEqual([
        { label: '合同价款', value: '120' },
        { label: '起付金额', value: '90' },
      ]);
      expect(userPrompt).not.toMatch(/合同附件原文|原始合同摘录|无关合同/u);
    }
  });

  it.each([
    [50, '2026-04-01T12:00:00Z', false, false],
    [100, '2026-04-02T12:00:00Z', true, true],
    [100, '2026-04-01T12:00:00Z', false, true],
  ] as const)(
    'explains a request amount of %s at %s offline, preserving both decisions',
    async (amount, time, breach, complete) => {
      const input = fixture();
      const [late, minimum] = input.model.rules;
      late!.bindings = {
        request: { ref: 'request.payment' },
        now: { type: 'timestamp' },
      };
      late!.expression = 'now > request.expired_at';
      minimum!.expression = 'request.amount >= 100';
      input.hypothesis = {
        asOf: time,
        values: { amount },
      };
      const generate = vi.fn();
      const result = await simulateWhatIf(input, {
        explanation: 'local',
        agent: { generate },
      });
      expect(generate).not.toHaveBeenCalled();
      expect(result.ruleOutcomes.map(({ result }) => result)).toEqual([
        breach,
        complete,
      ]);
      const prose = result.businessImpactExplanation;
      expect(prose.length).toBeGreaterThanOrEqual(100);
      expect(prose.length).toBeLessThanOrEqual(150);
      expect(prose).toContain('供应商销售部复核《付款申请单》');
      expect(prose).toContain(`「金额」为${amount}`);
      expect(prose).toContain(breach ? '已触发「付款逾期」' : '未触发违约');
      expect(prose).toContain(
        complete ? '满足约定的完成条件' : '不足以确认履约完成',
      );
      expect(prose).toContain(
        breach || !complete ? '商定补正办法' : '整理本次核对的履约凭据',
      );
    },
  );

  it('keeps the same grounded local story when an optional provider is offline or a required explanation repeats instructions', async () => {
    const input = fixture();
    input.ruleId = 'rule.payment-completion';
    input.model.rules[1]!.bindings = { request: { ref: 'request.payment' } };
    input.model.rules[1]!.expression = 'request.amount >= 100';
    input.hypothesis = { values: { amount: 75 } };
    const generate = vi.fn().mockRejectedValueOnce(new Error('offline'));
    const local = await simulateWhatIf(input, {
      explanation: 'local',
      agent: { generate },
    });
    expect(local.businessImpactExplanation).toMatch(
      /供应商销售部.*付款申请单.*75.*不足以确认履约完成.*买方财务部办理《付款确认单》/u,
    );
    await expect(
      simulateWhatIf(input, { explanation: 'optional', agent: { generate } }),
    ).resolves.toEqual(local);
    const leaked = explanation.businessImpactExplanation.replace(
      '供应商销售部',
      '在当前模型假设推演下的供应商销售部',
    );
    generate.mockResolvedValueOnce({ businessImpactExplanation: leaked });
    await expect(
      simulateWhatIf(input, { agent: { generate } }),
    ).resolves.toEqual(local);
    expect(
      JSON.parse(generate.mock.calls[1]![0].userPrompt).storyContext
        .nextExpectation,
    ).toBe('买方财务部办理《付款确认单》');
  });

  it('injects only the explicit asOf into a request deadline rule, with no wall clock', async () => {
    const input = fixture();
    input.ruleId = 'rule.deadline';
    input.model.rules.push({
      type: 'rule',
      id: 'rule.deadline',
      kind: 'breach',
      label: '付款期限已过',
      description: '推演时点已过付款期限',
      contextRef: 'context.purchase',
      bindings: {
        request: { ref: 'request.payment' },
        now: { type: 'timestamp' },
      },
      expression: 'now > request.expired_at',
      resultType: 'bool',
    });
    input.hypothesis = { asOf: '2026-04-02T00:00:00Z' };
    const generate = vi.fn().mockResolvedValue(explanation);
    expect(
      (await simulateWhatIf(input, { agent: { generate } })).ruleOutcome,
    ).toMatchObject({ ruleId: 'rule.deadline', kind: 'breach', result: true });
  });

  it('retains exact int64 comparisons instead of rounding to JavaScript numbers', async () => {
    const input = fixture();
    input.ruleId = 'rule.payment-completion';
    input.model.rules[1]!.expression = 'request.amount >= 9007199254740993';
    input.hypothesis = { values: { amount: '9007199254740992' } };
    const generate = vi.fn().mockResolvedValue(explanation);
    expect(
      (await simulateWhatIf(input, { agent: { generate } })).ruleOutcome.result,
    ).toBe(false);
    input.hypothesis = { values: { amount: '9007199254740993' } };
    expect(
      (await simulateWhatIf(input, { agent: { generate } })).ruleOutcome.result,
    ).toBe(true);
  });

  it('recomputes derivations from overridden input, ignoring asserted derived facts', async () => {
    const input = fixture();
    const request = input.model.entities.find(
      ({ id }) => id === 'request.payment',
    )!;
    request.attributes!.find(
      ({ name }) => name === 'amount',
    )!.derivedByRuleRef = 'rule.net-payment';
    request.attributes!.push({
      name: 'gross',
      label: '总付款额',
      meaning: '未扣手续费的总金额',
      valueType: 'int',
    });
    input.model.rules.push({
      type: 'rule',
      id: 'rule.net-payment',
      kind: 'derivation',
      label: '净付款额',
      description: '扣除十元手续费',
      contextRef: 'context.purchase',
      bindings: { request: { ref: request.id } },
      expression: 'request.gross - 10',
      resultType: 'int',
      target: { entityRef: request.id, attribute: 'amount' },
    });
    input.model.rules[1]!.expression = 'request.amount >= 100';
    Object.assign(input.flow.steps[0]!.values, {
      gross: 110,
      amount: 999,
    });
    Object.assign(input.flow.steps[0]!, {
      derivedAssertions: { amount: 999 },
    });
    input.hypothesis = { values: { gross: 80 } };
    input.ruleId = 'rule.payment-completion';
    const generate = vi.fn().mockResolvedValue(explanation);
    expect(
      (await simulateWhatIf(input, { agent: { generate } })).ruleOutcome.result,
    ).toBe(false);
    expect(
      JSON.parse(generate.mock.calls[0]![0].userPrompt).currentFacts,
    ).toContainEqual({ label: '金额', value: '70' });
    input.hypothesis = { values: { amount: 200 } };
    await expect(
      simulateWhatIf(input, { agent: { generate } }),
    ).rejects.toThrow('derived field');
  });

  it('resolves transitive dependencies and native many-binding macros', async () => {
    const input = fixture();
    const first = signed('signed');
    const second = {
      ...signed('amended', 2, 50),
      basedOn: ['purchase#signed'],
    };
    const request = {
      ...input.flow.steps[0]!,
      sequence: 3,
      basedOn: ['purchase#amended'],
    };
    input.flow = flowFixture([first, second, request]);
    input.model.rules = [
      {
        type: 'rule',
        id: 'rule.all-prices',
        kind: 'completion',
        label: '达到约定价款',
        description: '请求金额达到每项合同门槛',
        contextRef: 'context.purchase',
        bindings: {
          contracts: { ref: first.entityId, cardinality: 'many' },
          request: { ref: request.entityId },
        },
        expression: 'contracts.all(c, request.amount >= c.price)',
        resultType: 'bool',
      },
    ];
    input.hypothesis = { values: { amount: 75 } };
    const generate = vi.fn().mockResolvedValue(explanation);
    expect(
      (await simulateWhatIf(input, { agent: { generate } })).ruleOutcome.result,
    ).toBe(false);
  });

  it.each([
    { values: { invented: 50 } },
    { values: { amount: 1.2 } },
    { values: { expired_at: 'April 2' } },
    { values: { paid_amount: 80 } },
    { asOf: '2026-04-02' },
    {},
    { ruleOutcome: { result: true } },
  ])(
    'rejects unsupported hypotheses without asking for an impact explanation: %j',
    async (hypothesis) => {
      const generate = vi.fn().mockResolvedValueOnce(hypothesis);
      await expect(
        simulateWhatIf(fixture(), { agent: { generate } }),
      ).rejects.toThrow();
      expect(generate).toHaveBeenCalledOnce();
    },
  );

  it('requires one causal contract instance for a single binding', async () => {
    const input = fixture();
    const request = { ...input.flow.steps[0]!, sequence: 3 };
    input.ruleId = 'rule.payment-completion';
    input.model.rules[1]!.bindings = {
      request: { ref: 'request.payment' },
      contract: { ref: 'contract.purchase' },
    };
    input.model.rules[1]!.expression = 'request.amount >= contract.price';
    input.hypothesis = { values: { amount: 50 } };
    const first = signed('signed');
    const second = signed('amended', 2);
    input.flow = flowFixture([first, request]);
    const generate = vi.fn().mockResolvedValue(explanation);
    await expect(
      simulateWhatIf(input, { agent: { generate } }),
    ).rejects.toThrow('found 0');
    input.flow = flowFixture([
      { ...request, basedOn: ['purchase#signed'] },
      { ...first, sequence: 4 },
    ]);
    await expect(
      simulateWhatIf(input, { agent: { generate } }),
    ).rejects.toThrow('must precede');
    input.flow = flowFixture([
      first,
      second,
      { ...request, basedOn: ['purchase#signed', 'purchase#amended'] },
    ]);
    await expect(
      simulateWhatIf(input, { agent: { generate } }),
    ).rejects.toThrow('found 2');
    expect(generate).not.toHaveBeenCalled();
  });

  it('propagates CEL errors and refuses to fabricate outcomes for unavailable scalar bindings', async () => {
    const input = fixture();
    input.hypothesis = { values: { amount: 50 } };
    input.model.rules[0]!.expression = 'payment.missing > 0';
    const generate = vi.fn().mockResolvedValue(explanation);
    await expect(
      simulateWhatIf(input, { agent: { generate } }),
    ).rejects.toThrow('rule.payment-breach');
    input.model.rules[0]!.bindings.penalty = { type: 'int' };
    input.model.rules[0]!.expression = 'penalty > 0';
    await expect(
      simulateWhatIf(input, { agent: { generate } }),
    ).rejects.toThrow("missing binding 'penalty'");
    expect(generate).not.toHaveBeenCalled();
  });

  it('rejects a missing step, unrelated rule, and malformed explanation', async () => {
    const input = fixture();
    input.hypothesis = { values: { amount: 50 } };
    const generate = vi
      .fn()
      .mockResolvedValue({ ruleOutcome: { result: false } });
    await expect(
      simulateWhatIf(
        { ...input, currentStep: { storyId: 'purchase', stepId: 'absent' } },
        { agent: { generate } },
      ),
    ).rejects.toThrow('current step');
    await expect(
      simulateWhatIf(
        { ...input, ruleId: 'unrelated' },
        { agent: { generate } },
      ),
    ).rejects.toThrow('No relevant');
    await expect(
      simulateWhatIf(input, { agent: { generate } }),
    ).rejects.toThrow();
    expect(generate).toHaveBeenCalledOnce();
  });

  it('resolves only authored step dependencies', async () => {
    const input = fixture();
    input.flow = flowFixture([
      { ...input.flow.steps[0]!, basedOn: ['unrelated-business-id'] },
    ]);
    await expect(simulateWhatIf(input)).rejects.toThrow('Missing dependency');
  });

  it('fails explicitly when a modeled derivation is missing or cannot make progress', async () => {
    const input = fixture();
    input.hypothesis = { asOf: '2026-04-02T10:00:00Z' };
    const amount = input.model.entities
      .find(({ id }) => id === 'request.payment')!
      .attributes!.find(({ name }) => name === 'amount')!;
    amount.derivedByRuleRef = 'rule.missing';
    const generate = vi.fn().mockResolvedValue(explanation);
    await expect(
      simulateWhatIf(input, { agent: { generate } }),
    ).rejects.toThrow('Missing derivation');
    input.model.rules.push({
      type: 'rule',
      id: 'rule.missing',
      kind: 'derivation',
      label: '循环推导',
      description: '无输入的循环推导',
      contextRef: 'context.purchase',
      bindings: { request: { ref: 'request.payment' } },
      expression: 'request.amount + 1',
      resultType: 'int',
      target: { entityRef: 'request.payment', attribute: 'amount' },
    });
    await expect(
      simulateWhatIf(input, { agent: { generate } }),
    ).rejects.toThrow('Cannot compute');
    expect(generate).not.toHaveBeenCalled();
  });

  it('snapshots the input before awaiting extraction so editor changes cannot mix revisions', async () => {
    const input = fixture();
    input.model.rules[0]!.bindings = {
      request: { ref: 'request.payment' },
      asOf: { type: 'timestamp' },
    };
    input.model.rules[0]!.expression = 'asOf > request.expired_at';
    const generate = vi
      .fn()
      .mockImplementationOnce(async () => {
        input.model.rules[0]!.expression = 'false';
        Object.assign(input.flow.steps[0]!.values, {
          expired_at: '2026-04-03T23:59:59Z',
        });
        return { asOf: '2026-04-02T12:00:00Z' };
      })
      .mockResolvedValueOnce(explanation);
    expect(
      (await simulateWhatIf(input, { agent: { generate } })).ruleOutcome.result,
    ).toBe(true);
  });

  it('rejects when no completion/breach rules exist and allowSpeculative is false', async () => {
    const input = fixture();
    input.model.rules = [];
    const generate = vi.fn().mockResolvedValue(explanation);
    await expect(
      simulateWhatIf(input, { agent: { generate } }),
    ).rejects.toThrow('No relevant completion/breach rule is modeled');
    expect(generate).not.toHaveBeenCalled();
  });

  it('explores a freeform question without extracting fields or running CEL', async () => {
    const input = fixture();
    input.hypothesisQuestion = '如果买方拒绝付款呢？';
    input.model.rules = [
      {
        type: 'rule',
        id: 'rule.unusable-derivation',
        kind: 'derivation',
        label: '不应执行的派生规则',
        description: 'AI 临时推想不重新求值。',
        contextRef: 'context.purchase',
        bindings: {},
        expression: 'missing_value',
        resultType: 'int',
        target: { entityRef: 'request.payment', attribute: 'amount' },
      },
    ];
    const before = structuredClone(input);
    const speculativeExplanation = {
      businessImpactExplanation:
        '若买方财务部拒绝付款，供应商销售部可能无法凭《付款确认单》核销《付款申请单》上的货款。双方需要先查明拒付涉及的款项，核对申请与实际到账记录，再确认是否需要补交凭据，以及后续交付是否需要等到双方核对一致后才能继续。',
    };
    const generate = vi.fn().mockResolvedValueOnce(speculativeExplanation);

    const result = await simulateWhatIf(
      { ...input, allowSpeculative: true },
      { agent: { generate } },
    );
    expect(result).toEqual({
      isSpeculative: true,
      ruleOutcomes: [],
      ...speculativeExplanation,
    });
    expect(generate).toHaveBeenCalledOnce();
    const request = generate.mock.calls[0]![0];
    expect(request.systemPrompt).toBe(WHAT_IF_SPECULATIVE_PROMPT);
    expect(JSON.parse(request.userPrompt)).toMatchObject({
      hypothesisQuestion: input.hypothesisQuestion,
      storyContext: {
        actorLabel: '供应商销售部',
        workObjectTitle: '付款申请单',
      },
      currentFacts: expect.arrayContaining([{ label: '金额', value: '100' }]),
      contractContext: { contractTitle: '采购合同', modeledBreachOutcomes: [] },
      upstream: [],
      ruleOutcomes: [],
    });
    expect(input).toEqual(before);
  });

  it('keeps even an unruled structured question in business terms and rejects technical speculative prose', async () => {
    const input = fixture();
    input.model.rules = [];
    input.hypothesis = {
      asOf: '2026-04-03T13:00:00+08:00',
      values: { amount: 40 },
    };
    const generate = vi.fn().mockResolvedValue({
      businessImpactExplanation: explanation.businessImpactExplanation.replace(
        '《付款确认单》',
        'rule.payment-breach',
      ),
    });
    await expect(
      simulateWhatIf(
        { ...input, allowSpeculative: true },
        { agent: { generate } },
      ),
    ).rejects.toThrow('业务语言');
    expect(generate).toHaveBeenCalledOnce();
    const prompt = JSON.parse(generate.mock.calls[0]![0].userPrompt);
    expect(prompt.storyContext.displayDate).toBe(
      '2026年4月3日 13:00 UTC+08:00',
    );
    expect(prompt.changes).toEqual([{ label: '金额', value: '40' }]);
    expect(prompt.currentFacts).toContainEqual(prompt.changes[0]);
    expect(prompt.ruleOutcomes).toEqual([]);
  });

  it.each([
    'contract',
    'fulfillment_confirmation',
    'other_evidence',
    'rfp',
    'proposal',
  ] as const)(
    'rejects %s before calling the agent, including speculative mode',
    async (kind) => {
      const input = fixture();
      const entity = {
        type: 'entity',
        id: `evidence.${kind}`,
        category: 'evidence',
        kind,
        label: '当前凭证',
      } as const;
      input.model.entities.push(entity);
      input.model.rules[0]!.bindings = { evidence: { ref: entity.id } };
      input.flow = flowFixture([
        stepFixture({ entityId: entity.id, entityKind: kind }),
      ]);
      const generate = vi.fn();
      for (const allowSpeculative of [false, true])
        await expect(
          simulateWhatIf(
            { ...input, allowSpeculative },
            { agent: { generate } },
          ),
        ).rejects.toThrow(
          'What-If is only available for fulfillment requests.',
        );
      expect(generate).not.toHaveBeenCalled();
    },
  );

  it('never changes a strict decision or downgrades errors when rules exist', async () => {
    const input = fixture();
    input.hypothesis = { values: { amount: 50 } };
    const generate = vi.fn().mockResolvedValue(explanation);
    const options = { agent: { generate } };
    await expect(
      simulateWhatIf({ ...input, allowSpeculative: true }, options),
    ).resolves.toMatchObject({
      isSpeculative: false,
      ruleOutcomes: expect.arrayContaining([
        expect.objectContaining({
          ruleId: 'rule.payment-completion',
          kind: 'completion',
          result: false,
        }),
      ]),
    });
    generate.mockClear();
    await expect(
      simulateWhatIf(
        { ...input, allowSpeculative: true, ruleId: 'rule.unknown' },
        options,
      ),
    ).rejects.toThrow('No relevant completion/breach rule is modeled');
    input.model.rules[0]!.expression = 'missing_value';
    await expect(
      simulateWhatIf({ ...input, allowSpeculative: true }, options),
    ).rejects.toThrow();
    expect(generate).not.toHaveBeenCalled();
  });
});
