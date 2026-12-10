import { describe, expect, it } from 'vitest';
import {
  createEmptyDomainModel,
  DomainModelDocumentSchema,
  isEvidenceEntity,
  type DomainModelDocument,
} from '@evidence/schema';
import { createDomainGraph } from '@evidence/model-core';
import { evaluateScenario } from '@evidence/fulfillment';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';

import { createModelSession } from '../session/createModelSession.js';
import {
  assignFulfillmentContextMutator,
  batchAddEvidenceMutator,
  recordBreachOutcomeMutator,
  splitEvidenceToPairMutator,
} from './evidenceGrowth.js';
import { bindKeyDataSourceMutator } from './fieldSource.js';

const occurrence = {
  name: 'created_at',
  label: '付款时间',
  meaning: '资金实际到账时间',
  timeRole: 'occurrence',
} as const;
const field = {
  name: 'amount',
  label: '金额',
  meaning: '申请中约定的付款金额',
  valueType: 'int',
} as const;
const payment = {
  key: 'evidence.payment',
  name: 'Payment Confirmation',
  label: '付款确认',
  stage: 'fulfillment',
  times: [occurrence],
  keyData: [field],
} as const;
const split = {
  request: {
    mode: 'create',
    key: 'request.payment',
    name: 'Payment Request',
    label: '付款申请',
  },
  inputAttributes: [
    { confirmationAttribute: 'amount', requestAttribute: 'requested_amount' },
  ],
} as const;
const ref = (model: DomainModelDocument, entityKey: string) =>
  model.entities.find(({ key }) => key === entityKey)!.id;
const pairIntent = (model: DomainModelDocument) => ({
  ...split,
  evidenceRef: ref(model, payment.key),
  inputAttributes: [...split.inputAttributes],
});
const storm = (draft: DomainModelDocument) =>
  batchAddEvidenceMutator(draft, {
    evidences: [
      { ...payment, times: [...payment.times], keyData: [...payment.keyData] },
    ],
  });
const contractContext = {
  type: 'entity',
  category: 'context',
  kind: 'contract',
  id: 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de',
  key: 'context.sale',
  name: 'Sales Agreement',
  label: '买卖合同',
} as const;

const seed = () => {
  const model = createEmptyDomainModel();
  model.entities.push(contractContext);
  storm(model);
  return model;
};

describe('evidence growth', () => {
  it.each(['pre_contract', undefined] as const)(
    'rejects an unstaged supporting fact with owner %s before creating a request',
    (owner) => {
      const model = seed();
      const fact = model.entities.find(isEvidenceEntity)!;
      delete fact.stage;
      if (owner) {
        model.entities[0] = { ...contractContext, kind: owner };
        fact.contextRef = contractContext.id;
      }
      const before = structuredClone(model);
      expect(() =>
        splitEvidenceToPairMutator(model, pairIntent(model)),
      ).toThrow('履约阶段');
      expect(model).toEqual(before);
    },
  );

  it('stores named, unanchored evidence without inventing missing time or roles', () => {
    const model = seed();
    batchAddEvidenceMutator(model, {
      evidences: [
        {
          key: 'evidence.rfp',
          name: 'Inquiry',
          label: '询价',
          stage: 'rfp',
          times: [{ ...occurrence, name: 'started_at', timeRole: 'start' }],
        },
        {
          key: 'evidence.quote',
          name: 'Quotation',
          label: '报价',
          stage: 'proposal',
        },
      ],
    });
    expect(DomainModelDocumentSchema.parse(model).entities).toEqual(
      model.entities,
    );
    expect(model.entities.at(-1)).toMatchObject({ attributes: [] });
    const before = structuredClone(model);
    expect(() =>
      batchAddEvidenceMutator(model, {
        evidences: [
          {
            key: 'contract.valid',
            name: 'Agreement',
            label: '合约',
            stage: 'contract',
          },
          {
            key: 'evidence.invalid',
            name: 'Invalid Name',
            label: '无效命名',
            stage: 'contract',
            // @ts-expect-error External tool callers can supply a noncanonical name.
            times: [{ ...occurrence, name: 'agreed_at' }],
          },
        ],
      }),
    ).toThrow('signed_at');
    expect(model).toEqual(before);
  });

  it('attaches stubs to existing contexts and rejects invalid ownership atomically', () => {
    const model = createProcurementModel();
    const contextRef = ref(model, 'context.procurement');
    const responsibleRoleRef = ref(model, 'role.buyer');
    const preContract = {
      ...contractContext,
      kind: 'pre_contract',
    } as const;
    model.entities.push(preContract);
    const receipt = {
      ...payment,
      contextRef,
      responsibleRoleRef,
      times: [occurrence],
      keyData: [field],
    };
    const quote = {
      key: 'evidence.quote',
      name: 'Quotation',
      label: '报价',
      stage: 'proposal',
      contextRef: preContract.id,
    } as const;
    const before = structuredClone(model);
    for (const [invalid, error] of [
      [
        { ...quote, contextRef: '366bd5b0-6d8c-56cf-a473-4fbd2da5ace2' },
        'unknown contextRef',
      ],
      [
        { ...quote, contextRef: responsibleRoleRef },
        'must reference a Context',
      ],
      [{ ...quote, contextRef }, 'Pre-contract Context'],
      [{ ...quote, responsibleRoleRef }, '必须属于凭证'],
      [{ ...quote, contextRef: undefined, responsibleRoleRef }, '必须属于凭证'],
      [{ ...quote, responsibleRoleRef: contextRef }, 'must be a Party Role'],
    ] as const) {
      expect(() =>
        batchAddEvidenceMutator(model, { evidences: [receipt, invalid] }),
      ).toThrow(error);
      expect(model).toEqual(before);
    }
    const { createdIds } = batchAddEvidenceMutator(model, {
      evidences: [receipt, quote],
    });
    expect(model.entities.slice(-2)).toMatchObject([
      {
        id: createdIds[0],
        contextRef,
        responsibleRoleRef,
        attributes: [
          { ...occurrence, valueType: 'timestamp', keyData: true },
          { ...field, keyData: true },
        ],
      },
      { id: createdIds[1], contextRef: preContract.id },
    ]);
    expect(DomainModelDocumentSchema.safeParse(model).success).toBe(true);
  });

  it('keeps the confirmation ID and its time, links the actual request attribute, and undoes the batch together', () => {
    const model = seed();
    const session = createModelSession({ document: model });
    const before = session.getDocument();
    session.dispatch(
      { operator: 'split_evidence_to_pair', input: pairIntent(model) },
      { rationale: 'split' },
    );
    const after = session.getDocument();
    const graph = createDomainGraph(after);
    expect(
      graph
        .fulfillmentPair(ref(after, split.request.key))
        ?.confirmations.map(({ id }) => id),
    ).toEqual([ref(model, payment.key)]);
    expect(
      graph.attribute(ref(model, payment.key), 'confirmed_at'),
    ).toMatchObject({
      ...occurrence,
      name: 'confirmed_at',
    });
    expect(
      graph.attribute(ref(model, payment.key), 'created_at'),
    ).toBeUndefined();
    expect(graph.attribute(ref(model, payment.key), 'amount')?.source).toEqual({
      kind: 'preceding-evidence',
      entityRef: ref(after, split.request.key),
      attribute: 'requested_amount',
    });
    expect(
      graph.attribute(ref(after, split.request.key), 'requested_amount')
        ?.source,
    ).toEqual({ kind: 'request-input' });
    expect(
      graph.attribute(ref(after, split.request.key), 'expired_at'),
    ).toBeUndefined();
    session.undo();
    expect(session.getDocument()).toEqual(before);
  });

  it.each([
    'split_evidence_to_pair',
    'promote_evidence_to_confirmation',
  ] as const)(
    '%s keeps story values, field sources and scoped CEL reads attached to a promoted fact',
    (operator) => {
      const model = createProcurementModel();
      const id = 'bf5e7bcd-5fd6-53e1-af74-aacade851f6a';
      const graph = createDomainGraph(model);
      const stamp = graph.attribute(id, 'created_at')!;
      stamp.derivedByRuleRef = 'rule.slip-time';
      model.rules.push({
        ...model.rules[1]!,
        id: stamp.derivedByRuleRef,
        resultType: 'timestamp',
        expression: 'contract.signed_at',
        target: { entityRef: id, attribute: stamp.name },
      });
      graph
        .getEntity('462c8452-5d3d-53b2-a9a6-e4450c3c83f1')!
        .attributes!.push({
          ...stamp,
          name: 'bank_time',
          derivedByRuleRef: undefined,
          timeRole: undefined,
          source: {
            kind: 'preceding-evidence',
            entityRef: id,
            attribute: stamp.name,
          },
        });
      const rule = model.rules[0]!;
      rule.bindings = {
        slips: { ref: id, cardinality: 'many' },
        other: { type: 'map' },
      };
      rule.expression = `slips.exists(s, 'created_at' in s && s.created_at == s['created_at'] && s.created_at == other.created_at && 'created_at' in other)`;
      const story = createPaymentStory();
      const step = story.steps.at(-1)!;
      step.workObjectRef = id;
      step.values = { created_at: step.asOf };
      model.stories.push(story);
      const session = createModelSession({
        document: model,
      });
      session.dispatch(
        operator === 'split_evidence_to_pair'
          ? {
              operator,
              input: {
                evidenceRef: id,
                request: {
                  mode: 'reuse',
                  ref: '186b3e07-8be8-5cea-ad93-f899c416d066',
                },
              },
            }
          : { operator, input: { evidenceRef: id } },
      );
      const promoted = session.getDocument();
      expect(promoted.stories[0]!.steps.at(-1)!.values).toEqual({
        confirmed_at: step.asOf,
      });
      expect(promoted.rules.at(-1)!.target).toEqual({
        entityRef: id,
        attribute: 'confirmed_at',
      });
      expect(promoted.rules[0]!.expression).toBe(
        `slips.exists(s, "confirmed_at" in s && s.confirmed_at == s["confirmed_at"] && s.confirmed_at == other.created_at && 'created_at' in other)`,
      );
      expect(
        session
          .getGraph()
          .attribute('462c8452-5d3d-53b2-a9a6-e4450c3c83f1', 'bank_time')
          ?.source,
      ).toMatchObject({ entityRef: id, attribute: 'confirmed_at' });
      session.undo();
      expect(session.getDocument()).toEqual(model);
    },
  );

  it('preserves a draft when a business field already occupies the confirmation time name', () => {
    const model = seed();
    createDomainGraph(model)
      .getEntity(ref(model, payment.key))!
      .attributes!.push({ ...field, name: 'confirmed_at' });
    const session = createModelSession({
      document: model,
    });
    expect(() =>
      session.dispatch({
        operator: 'split_evidence_to_pair',
        input: pairIntent(model),
      }),
    ).toThrow('confirmed_at');
    expect(session.getDocument()).toBe(model);
    expect(session.canUndo()).toBe(false);
  });

  it('rejects foreign and half-assigned pairs, but accepts provenance across contracts', () => {
    const model = seed();
    splitEvidenceToPairMutator(model, pairIntent(model));
    model.entities.push({
      ...contractContext,
      id: '11dbb0c9-49b5-5d7f-a78b-1d32cdd0fbe5',
      key: 'context.other',
    });
    const request = model.entities.find(
      ({ id }) => id === ref(model, split.request.key),
    )!;
    const confirmation = model.entities.find(
      ({ id }) => id === ref(model, payment.key),
    )!;
    Object.assign(request, { contextRef: contractContext.id });
    expect(() => DomainModelDocumentSchema.parse(model)).toThrow('must share');
    Object.assign(confirmation, {
      contextRef: '11dbb0c9-49b5-5d7f-a78b-1d32cdd0fbe5',
    });
    expect(() => DomainModelDocumentSchema.parse(model)).toThrow('must share');
    model.relationships = [];
    expect(DomainModelDocumentSchema.safeParse(model).success).toBe(true);
    expect(() =>
      splitEvidenceToPairMutator(model, {
        evidenceRef: ref(model, payment.key),
        request: { mode: 'reuse', ref: ref(model, split.request.key) },
      }),
    ).toThrow('不能跨合同');
  });

  it('anchors the entire pair and its compensation together without inventing an executable breach rule', () => {
    const model = seed();
    splitEvidenceToPairMutator(model, pairIntent(model));
    recordBreachOutcomeMutator(model, {
      requestRef: ref(model, split.request.key),
      condition: '资金未能按约到账',
      outcome: {
        kind: 'compensation_pair',
        request: {
          key: 'request.refund',
          name: 'Refund Request',
          label: '退款申请',
        },
        confirmation: {
          key: 'evidence.refund',
          name: 'Refund Confirmation',
          label: '退款确认',
          occurrence: { label: '退款到账', meaning: '退款实际到账时间' },
        },
      },
    });
    expect(model.rules).toEqual([]);
    expect(
      createDomainGraph(model).attribute(
        ref(model, 'evidence.refund'),
        'confirmed_at',
      ),
    ).toEqual({
      name: 'confirmed_at',
      label: '退款到账',
      meaning: '退款实际到账时间',
      timeRole: 'occurrence',
      valueType: 'timestamp',
      required: true,
      keyData: true,
      source: { kind: 'result-fact' },
    });
    expect(model.relationships).toContainEqual(
      expect.objectContaining({
        flowKind: 'breach_compensation',
        sourceRef: ref(model, 'request.refund'),
        targetRef: ref(model, split.request.key),
      }),
    );
    assignFulfillmentContextMutator(model, {
      requestRef: ref(model, split.request.key),
      contextRef: contractContext.id,
    });
    expect(
      model.entities
        .filter(isEvidenceEntity)
        .map(({ contextRef }) => contextRef),
    ).toEqual(Array(4).fill(contractContext.id));
    expect(DomainModelDocumentSchema.safeParse(model).success).toBe(true);
  });

  it('promotes a fulfillment fact without supplying an unknown deadline or confirmation time', () => {
    const model = seed();
    batchAddEvidenceMutator(model, {
      evidences: [
        {
          key: 'evidence.delivery',
          name: 'Delivery Receipt',
          label: '交货回执',
          stage: 'fulfillment',
        },
        {
          key: 'evidence.quote',
          name: 'Quotation',
          label: '报价',
          stage: 'proposal',
        },
      ],
    });
    const session = createModelSession({
      document: model,
    });
    const request = {
      mode: 'create' as const,
      key: 'request.delivery',
      name: 'Delivery Request',
      label: '请求交货',
    };
    const before = session.getDocument();
    expect(() =>
      session.dispatch(
        {
          operator: 'split_evidence_to_pair',
          input: {
            evidenceRef: ref(model, 'evidence.quote'),
            request,
          },
        },
        { rationale: 'invalid promotion' },
      ),
    ).toThrow('履约阶段');
    expect(session.getDocument()).toBe(before);
    session.dispatch(
      {
        operator: 'split_evidence_to_pair',
        input: {
          evidenceRef: ref(model, 'evidence.delivery'),
          request,
        },
      },
      { rationale: 'delivery pair' },
    );
    const graph = createDomainGraph(session.getDocument());
    expect(
      graph.fulfillmentPair(ref(session.getDocument(), request.key))
        ?.confirmations,
    ).toEqual([
      expect.objectContaining({
        id: ref(model, 'evidence.delivery'),
        kind: 'fulfillment_confirmation',
        attributes: [],
      }),
    ]);
    expect(
      graph.attribute(ref(session.getDocument(), request.key), 'expired_at'),
    ).toBeUndefined();
    expect(session.getDocument().rules).toEqual([]);
  });

  it('extends compensation one step at a time and closes a branch with a hand-off', () => {
    const model = seed();
    splitEvidenceToPairMutator(model, pairIntent(model));
    const session = createModelSession({
      document: model,
    });
    session.dispatch(
      {
        operator: 'record_breach_outcome',
        input: {
          requestRef: ref(model, split.request.key),
          condition: '未按期到账',
          outcome: {
            kind: 'compensation_pair',
            request: {
              key: 'request.refund',
              name: 'Refund Request',
              label: '请求退款',
            },
            confirmation: {
              key: 'evidence.refund',
              name: 'Refund Confirmation',
              label: '退款确认',
            },
          },
        },
      },
      { rationale: 'refund' },
    );
    const escalation = {
      requestRef: ref(session.getDocument(), 'request.refund'),
      condition: '退款逾期',
      outcome: {
        kind: 'terminal_escalation' as const,
        remedyKind: 'arbitration' as const,
        handoff: {
          key: 'evidence.dispute',
          name: 'Arbitration Referral',
          label: '移交仲裁',
        },
      },
    };
    const beforeEscalation = session.getDocument();
    session.dispatch(
      { operator: 'record_breach_outcome', input: escalation },
      { rationale: 'escalate' },
    );
    const afterEscalation = session.getDocument();
    expect(afterEscalation.relationships).toContainEqual(
      expect.objectContaining({
        sourceRef: ref(afterEscalation, escalation.outcome.handoff.key),
        targetRef: escalation.requestRef,
        flowKind: 'escalation',
        terminalRemedyKind: 'arbitration',
      }),
    );
    expect(afterEscalation.rules).toEqual([]);
    expect(() =>
      session.dispatch(
        {
          operator: 'record_breach_outcome',
          input: {
            ...escalation,
            condition: ' 退款逾期 ',
          },
        },
        { rationale: 'duplicate outcome' },
      ),
    ).toThrow('已有处理分支');
    expect(() =>
      session.dispatch(
        {
          operator: 'split_evidence_to_pair',
          input: {
            evidenceRef: ref(afterEscalation, escalation.outcome.handoff.key),
            request: { mode: 'reuse', ref: escalation.requestRef },
          },
        },
        { rationale: 'invalid hand-off promotion' },
      ),
    ).toThrow('争议移交');
    expect(session.getDocument()).toBe(afterEscalation);
    session.dispatch(
      {
        operator: 'assign_fulfillment_context',
        input: {
          requestRef: ref(session.getDocument(), 'request.refund'),
          contextRef: contractContext.id,
        },
      },
      { rationale: 'anchor branch' },
    );
    expect(
      session
        .getDocument()
        .entities.filter(isEvidenceEntity)
        .map(({ contextRef }) => contextRef),
    ).toEqual(Array(5).fill(contractContext.id));
    session.undo();
    session.undo();
    expect(session.getDocument()).toEqual(beforeEscalation);
  });

  it('leaves missing sources undecided and does not treat a hypothesis as a fact', () => {
    const model = seed();
    bindKeyDataSourceMutator(model, {
      evidenceRef: ref(model, payment.key),
      attribute: 'amount',
      decision: { kind: 'direct', source: { kind: 'result-fact' } },
    });
    bindKeyDataSourceMutator(model, {
      evidenceRef: ref(model, payment.key),
      attribute: 'amount',
      decision: { kind: 'unknown' },
    });
    expect(
      createDomainGraph(model).attribute(ref(model, payment.key), 'amount')
        ?.source,
    ).toBeUndefined();
    expect(() =>
      recordBreachOutcomeMutator(model, {
        requestRef: '366bd5b0-6d8c-56cf-a473-4fbd2da5ace2',
        condition: '超时',
        outcome: {
          kind: 'compensation_pair',
          request: { key: 'request.refund', name: 'Refund', label: '退款' },
          confirmation: {
            key: 'evidence.refund',
            name: 'Refund Confirmation',
            label: '退款确认',
          },
        },
      }),
    ).toThrow('366bd5b0-6d8c-56cf-a473-4fbd2da5ace2');
  });
});

function paymentSession() {
  const model = createProcurementModel();
  model.stories.push(createPaymentStory());
  return createModelSession({ document: model });
}

const paymentAnchor = { storyId: 'payment', stepId: 'request' };
const breachAsOf = '2026-01-02T09:00:00Z';
const refund = {
  requestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
  condition: '付款逾期',
  outcome: {
    kind: 'compensation_pair',
    request: { name: 'Refund Request', label: '退款请求' },
    confirmation: { name: 'Refund Receipt', label: '退款回执' },
  },
} as const;
const timedRefund = {
  ...refund,
  outcome: {
    ...refund.outcome,
    request: { ...refund.outcome.request, deadlineMeaning: '次日此时前退款' },
  },
};

it('evaluates the compensation branch with its confirmed clocks and undoes it in one operation', () => {
  const session = paymentSession();
  const before = session.getDocument();
  const expiredAt = '2026-01-03T09:00:00Z';
  session.dispatch({
    operator: 'record_breach_outcome',
    input: {
      ...timedRefund,
      forkSource: {
        ...paymentAnchor,
        asOf: breachAsOf,
        values: {
          started_at: '2026-01-02T17:00:00+08:00',
          expired_at: expiredAt,
        },
      },
    },
  });
  const model = session.getDocument();
  const branch = model.stories[1]!;
  const values = { started_at: breachAsOf, expired_at: expiredAt };
  expect(branch.forkedFrom).toMatchObject({
    ...paymentAnchor,
    asOf: breachAsOf,
  });
  expect(branch.steps[0]).toMatchObject({ asOf: breachAsOf, values });
  expect(evaluateScenario(model, branch.id).at(-1)).toMatchObject({
    ref: `${branch.id}#step-1`,
    status: 409,
    gaps: [expect.stringContaining('breached request')],
  });
  session.undo();
  expect(session.getDocument()).toEqual(before);
});

it('uses the anchor clock when forking a compensation request without a confirmation', () => {
  const session = paymentSession();
  session.dispatch({
    operator: 'record_breach_outcome',
    input: {
      ...refund,
      outcome: { kind: 'compensation_pair', request: refund.outcome.request },
      forkSource: paymentAnchor,
    },
  });
  const model = session.getDocument();
  const asOf = model.stories[0]!.steps[1]!.asOf;
  const branch = model.stories[1]!;
  expect(branch.forkedFrom).not.toHaveProperty('asOf');
  expect(branch.steps[0]).toMatchObject({ asOf, values: { started_at: asOf } });
  expect(evaluateScenario(model, branch.id).at(-1)?.status).toBe(409);
});

it.each([
  [{ asOf: breachAsOf }, 'expired_at'],
  [
    { asOf: breachAsOf, values: { expired_at: '2026-01-02T08:59:59Z' } },
    'expired_at',
  ],
  [{ values: { expired_at: '2025-12-31T23:59:59Z' } }, 'expired_at'],
  [
    { asOf: '2025-12-31T23:59:59Z', values: { expired_at: breachAsOf } },
    '分叉锚点',
  ],
  [
    {
      asOf: breachAsOf,
      values: { started_at: '2026-01-01T00:00:00Z', expired_at: breachAsOf },
    },
    'started_at',
  ],
] as const)(
  'rejects inconsistent fork clocks %j without adding undo history',
  (fork, error) => {
    const session = paymentSession();
    const before = session.getDocument();
    expect(() =>
      session.dispatch({
        operator: 'record_breach_outcome',
        input: { ...timedRefund, forkSource: { ...paymentAnchor, ...fork } },
      }),
    ).toThrow(error);
    expect(session.getDocument()).toBe(before);
    expect(session.canUndo()).toBe(false);
  },
);

it('commits a terminal handoff and its playable branch together', () => {
  const session = paymentSession();
  const model = session.getDocument();
  const narration = '付款逾期后，经办方提交仲裁移交单。';
  const values = { case_number: 'A-17' };
  session.dispatch({
    operator: 'record_breach_outcome',
    input: {
      requestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
      condition: '未按期支付',
      forkSource: { ...paymentAnchor, asOf: breachAsOf, values, narration },
      outcome: {
        kind: 'terminal_escalation',
        remedyKind: 'arbitration',
        handoff: {
          key: 'evidence.handoff',
          name: 'Arbitration Referral',
          label: '仲裁移交',
          keyData: [
            {
              name: 'case_number',
              label: '案号',
              meaning: '仲裁移交登记编号',
              valueType: 'string',
            },
          ],
        },
      },
    },
  });
  expect(session.getDocument().stories[1]).toMatchObject({
    kind: 'breach_branch',
    forkedFrom: { ...paymentAnchor, asOf: breachAsOf },
    steps: [
      {
        workObjectRef: ref(session.getDocument(), 'evidence.handoff'),
        basedOn: ['payment#request'],
        asOf: breachAsOf,
        values,
        narration,
      },
    ],
  });
  expect(session.undo()).toBe(true);
  expect(session.getDocument()).toEqual(model);
});
