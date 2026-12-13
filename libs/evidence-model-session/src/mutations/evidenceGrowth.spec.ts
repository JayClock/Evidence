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
  required: true,
} as const;
const payment = {
  key: 'evidence.payment',
  name: 'Payment Confirmation',
  label: '付款确认',
  stage: 'fulfillment',
  contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
  responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
  times: [occurrence],
  keyData: [field],
} as const;
const split = {
  request: {
    mode: 'create',
    key: 'request.payment',
    name: 'Payment Request',
    label: '付款申请',
    deadlineMeaning: '按合同时限到账',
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
const contractContext = { id: payment.contextRef };
const channel = {
  type: 'entity',
  category: 'context',
  kind: 'pre_contract',
  id: 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de',
  key: 'context.sale',
  name: 'Sales Channel',
  label: '销售渠道',
} as const;
const channelRole = {
  type: 'entity',
  category: 'role',
  kind: 'party',
  id: '10ad7f96-5451-4e81-823c-8847de119b4a',
  contextRef: channel.id,
  key: 'role.quoter',
  name: 'Quoter',
  label: '报价方',
} as const;
const quote = {
  key: 'evidence.quote',
  name: 'Quotation',
  label: '报价',
  stage: 'proposal',
  contextRef: channel.id,
  responsibleRoleRef: channelRole.id,
  subjectMatter: 'service',
  times: [
    {
      name: 'started_at',
      timeRole: 'start',
      label: '开始',
      meaning: '报价生效',
    },
    {
      name: 'expired_at',
      timeRole: 'deadline',
      label: '截止',
      meaning: '报价失效',
    },
  ],
} as const;
const seed = () => {
  const model = createEmptyDomainModel();
  const fixture = createProcurementModel();
  model.entities.push(
    ...fixture.entities.filter(
      (entity) =>
        entity.id === payment.contextRef ||
        ('contextRef' in entity &&
          entity.contextRef === payment.contextRef &&
          (entity.category === 'role' || entity.kind === 'contract')),
    ),
  );
  const root = model.entities.find(
    (entity) => entity.category === 'evidence' && entity.kind === 'contract',
  )!;
  root.attributes = root.attributes?.filter(({ timeRole }) => timeRole);
  storm(model);
  return model;
};

describe('evidence growth', () => {
  it('rejects pairing a quotation with a fulfillment request', () => {
    const model = seed();
    model.entities.push(channel, channelRole);
    batchAddEvidenceMutator(model, {
      evidences: [{ ...quote, times: [...quote.times] }],
    });
    const session = createModelSession({ document: model });
    expect(() =>
      session.dispatch({
        operator: 'split_evidence_to_pair',
        input: { ...pairIntent(model), evidenceRef: ref(model, quote.key) },
      }),
    ).toThrow('履约阶段');
    expect(session.getDocument()).toBe(model);
  });

  it('validates the whole evidence batch before committing it', () => {
    const model = seed();
    model.entities.push(channel, channelRole);
    const session = createModelSession({ document: model });
    const good = { ...quote, times: [...quote.times] };
    for (const bad of [
      {
        ...good,
        key: 'evidence.no-owner',
        responsibleRoleRef: payment.responsibleRoleRef,
      },
      { ...good, key: 'evidence.no-deadline', times: [good.times[0]!] },
      { ...good, key: 'evidence.no-subject', subjectMatter: undefined },
    ]) {
      expect(() =>
        session.dispatch({
          operator: 'batch_add_evidence_stubs',
          input: { evidences: [good, bad] },
        }),
      ).toThrow();
      expect(session.getDocument()).toBe(model);
    }
    const { document } = session.dispatch({
      operator: 'batch_add_evidence_stubs',
      input: { evidences: [good] },
    });
    expect(DomainModelDocumentSchema.safeParse(document).success).toBe(true);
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
      kind: 'reference',
      entityRef: ref(after, split.request.key),
      attribute: 'requested_amount',
    });
    expect(
      graph.attribute(ref(after, split.request.key), 'requested_amount')
        ?.source,
    ).toEqual({ kind: 'fact' });
    expect(
      graph.attribute(ref(after, split.request.key), 'expired_at'),
    ).toMatchObject({
      name: 'expired_at',
      timeRole: 'deadline',
      required: true,
    });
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
            kind: 'reference',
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
          : {
              operator,
              input: {
                evidenceRef: id,
                requestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
              },
            },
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

  it('rejects pairing across contracts without changing the draft', () => {
    const model = seed();
    splitEvidenceToPairMutator(model, pairIntent(model));
    const session = createModelSession({ document: model });
    const { result } = session.dispatch({
      operator: 'create_contract_context',
      input: {
        contextKey: 'context.foreign',
        name: 'Other',
        label: '另一个合同',
      },
    });
    session.dispatch({
      operator: 'batch_add_evidence_stubs',
      input: {
        evidences: [
          {
            ...payment,
            key: 'evidence.foreign',
            contextRef: result.contextId,
            responsibleRoleRef: result.partyRoleIds[1],
            times: [occurrence],
            keyData: [field],
          },
        ],
      },
    });
    const before = session.getDocument();
    expect(() =>
      session.dispatch({
        operator: 'split_evidence_to_pair',
        input: {
          evidenceRef: ref(before, 'evidence.foreign'),
          request: { mode: 'reuse', ref: ref(before, split.request.key) },
        },
      }),
    ).toThrow('不能跨合同');
    expect(session.getDocument()).toBe(before);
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
          deadlineMeaning: '按退款约定期限支付',
        },
        confirmation: {
          key: 'evidence.refund',
          name: 'Refund Confirmation',
          label: '退款确认',
          occurrence: { label: '退款到账', meaning: '退款实际到账时间' },
        },
      },
    });
    expect(model.rules.some(({ kind }) => kind === 'breach')).toBe(false);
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
      source: { kind: 'fact' },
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
    ).toEqual(Array(5).fill(contractContext.id));
    expect(DomainModelDocumentSchema.safeParse(model).success).toBe(true);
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
              deadlineMeaning: '按退款约定期限支付',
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
    expect(afterEscalation.rules.some(({ kind }) => kind === 'breach')).toBe(
      false,
    );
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
    ).toEqual(Array(6).fill(contractContext.id));
    session.undo();
    expect(session.getDocument()).toEqual(beforeEscalation);
  });

  it('leaves missing sources undecided and does not treat a hypothesis as a fact', () => {
    const model = seed();
    bindKeyDataSourceMutator(model, {
      evidenceRef: ref(model, payment.key),
      attribute: 'amount',
      decision: { kind: 'direct', source: { kind: 'fact' } },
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
          request: {
            key: 'request.refund',
            name: 'Refund',
            label: '退款',
            deadlineMeaning: '按退款约定期限支付',
          },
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

it('uses the anchor clock when forking a paired compensation request', () => {
  const session = paymentSession();
  session.dispatch({
    operator: 'record_breach_outcome',
    input: {
      ...timedRefund,
      forkSource: { ...paymentAnchor, values: { expired_at: breachAsOf } },
    },
  });
  const model = session.getDocument();
  const asOf = model.stories[0]!.steps[1]!.asOf;
  const branch = model.stories[1]!;
  expect(branch.forkedFrom).not.toHaveProperty('asOf');
  expect(branch.steps[0]).toMatchObject({
    asOf,
    values: { started_at: asOf, expired_at: breachAsOf },
  });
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
              required: true,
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
