import { describe, expect, it } from 'vitest';
import {
  createEmptyDomainModel,
  isEvidenceEntity,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  DomainModelDocumentSchema,
  createDomainGraph,
} from '@evidence/model-core';
import { evaluateScenario } from '@evidence/fulfillment';
import {
  createPaymentStory,
  createProcurementModel,
  fixtureRuleOfKind,
} from '@evidence/model-core/testing';

import { createModelSession } from '../session/createModelSession.js';
import {
  assignFulfillmentContextMutator,
  recordBreachOutcomeMutator,
  splitEvidenceToPairMutator,
} from './evidenceGrowth.js';
import { upsertEntities } from './batchEntities.js';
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
  upsertEntities(model, {
    entities: [
      {
        ...payment,
        category: 'evidence',
        kind: 'other_evidence',
        attributes: {
          upsert: [
            {
              ...occurrence,
              required: true,
              keyData: true,
              valueType: 'timestamp',
            },
            { ...field, keyData: true },
          ],
        },
      },
    ],
  });
  return model;
};

function splitCommand({
  evidenceRef,
  ...transform
}: ReturnType<typeof pairIntent>) {
  return {
    operator: 'upsert_entities' as const,
    input: {
      entities: [
        {
          ref: evidenceRef,
          transform: { kind: 'split_to_pair' as const, ...transform },
        },
      ],
    },
  };
}

describe('evidence growth', () => {
  it('rejects pairing a quotation with a fulfillment request', () => {
    const model = seed();
    model.entities.push(channel, channelRole);
    const { times, ...entry } = quote;
    upsertEntities(model, {
      entities: [
        {
          ...entry,
          category: 'evidence',
          kind: 'proposal',
          attributes: {
            upsert: times.map((time) => ({
              ...time,
              valueType: 'timestamp' as const,
              required: true,
              keyData: true,
            })),
          },
        },
      ],
    });
    const session = createModelSession({ document: model });
    expect(() =>
      session.dispatch({
        ...splitCommand({
          ...pairIntent(model),
          evidenceRef: ref(model, quote.key),
        }),
      }),
    ).toThrow('履约阶段');
    expect(session.getDocument()).toBe(model);
  });

  it('validates the whole evidence batch before committing it', () => {
    const model = seed();
    model.entities.push(channel, channelRole);
    const session = createModelSession({ document: model });
    const { times, ...entry } = quote;
    const good = {
      ...entry,
      category: 'evidence' as const,
      kind: 'proposal' as const,
      attributes: {
        upsert: times.map((time) => ({
          ...time,
          valueType: 'timestamp' as const,
          required: true,
          keyData: true,
        })),
      },
    };
    for (const bad of [
      {
        ...good,
        key: 'evidence.no-owner',
        responsibleRoleRef: payment.responsibleRoleRef,
      },
      {
        ...good,
        key: 'evidence.no-deadline',
        attributes: { upsert: [good.attributes.upsert[0]!] },
      },
      { ...good, key: 'evidence.no-subject', subjectMatter: undefined },
    ]) {
      expect(() =>
        session.dispatch({
          operator: 'upsert_entities',
          input: { entities: [good, bad] },
        }),
      ).toThrow();
      expect(session.getDocument()).toBe(model);
    }
    const { document } = session.dispatch({
      operator: 'upsert_entities',
      input: { entities: [good] },
    });
    expect(DomainModelDocumentSchema.safeParse(document).success).toBe(true);
  });

  it('keeps the confirmation ID and its time, links the actual request attribute, and undoes the batch together', () => {
    const model = seed();
    const session = createModelSession({ document: model });
    const before = session.getDocument();
    session.dispatch(splitCommand(pairIntent(model)), { rationale: 'split' });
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
      graph.getEntity(ref(after, split.request.key))?.attributes?.[0],
    ).toMatchObject({
      name: 'id',
      valueType: 'id',
      required: true,
    });
    expect(
      graph.attribute(ref(after, split.request.key), 'id')?.source,
    ).toBeUndefined();
    // The existing low-level evidence did not declare an ID and is not backfilled.
    expect(graph.attribute(ref(after, payment.key), 'id')).toBeUndefined();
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

  it('lets an explicit split mapping declare a business field named id', () => {
    const model = seed();
    splitEvidenceToPairMutator(model, {
      ...pairIntent(model),
      inputAttributes: [
        { confirmationAttribute: 'amount', requestAttribute: 'id' },
      ],
    });
    expect(
      createDomainGraph(model).attribute(ref(model, split.request.key), 'id'),
    ).toMatchObject({
      label: field.label,
      valueType: field.valueType,
      keyData: true,
      source: { kind: 'fact' },
    });
  });

  it.each(['split_to_pair', 'promote_to_confirmation'] as const)(
    '%s keeps story values, field sources and scoped CEL reads attached to a promoted fact',
    (operator) => {
      const model = createProcurementModel();
      const id = 'bf5e7bcd-5fd6-53e1-af74-aacade851f6a';
      const graph = createDomainGraph(model);
      const stamp = graph.attribute(id, 'created_at')!;
      stamp.derivedByRuleRef = 'rule.slip-time';
      model.rules.push({
        ...fixtureRuleOfKind(model.rules[1], 'derivation'),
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
      };
      rule.expression = `slips.exists(s, 'created_at' in s && s.created_at == s['created_at'] && s.created_at == {'created_at': s.created_at}.created_at)`;
      const story = createPaymentStory();
      const step = story.steps.at(-1)!;
      step.workObjectRef = id;
      step.values = {};
      model.stories.push(story);
      const session = createModelSession({
        document: model,
      });
      const requestRef = '186b3e07-8be8-5cea-ad93-f899c416d066';
      session.dispatch({
        operator: 'upsert_entities',
        input: {
          entities: [
            {
              ref: id,
              transform:
                operator === 'split_to_pair'
                  ? {
                      kind: operator,
                      request: { mode: 'reuse', ref: requestRef },
                    }
                  : { kind: operator, requestRef },
            },
          ],
        },
      });
      const promoted = session.getDocument();
      expect(promoted.stories[0]!.steps.at(-1)).toMatchObject({
        asOf: step.asOf,
        values: {},
      });
      expect(promoted.rules.at(-1)!.target).toEqual({
        entityRef: id,
        attribute: 'confirmed_at',
      });
      expect(promoted.rules[0]!.expression).toBe(
        `slips.exists(s, "confirmed_at" in s && s.confirmed_at == s["confirmed_at"] && s.confirmed_at == {'created_at': s.confirmed_at}.created_at)`,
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
        ...splitCommand(pairIntent(model)),
      }),
    ).toThrow('confirmed_at');
    expect(session.getDocument()).toBe(model);
    expect(session.canUndo()).toBe(false);
  });

  it('rejects pairing across contracts without changing the draft', () => {
    const model = seed();
    splitEvidenceToPairMutator(model, pairIntent(model));
    const session = createModelSession({ document: model });
    session.dispatch({
      operator: 'grow_contract',
      input: {
        contracts: [
          {
            key: 'context.foreign',
            label: '另一个合同',
            roles: [
              { key: 'role.foreign-a', label: '甲方' },
              { key: 'role.foreign-b', label: '乙方' },
            ],
            contractEvidence: {
              key: 'evidence.foreign-contract',
              label: '另一个合同',
            },
          },
        ],
      },
    });
    session.dispatch({
      operator: 'grow_fulfillment',
      input: {
        contractContextRef: 'context.foreign',
        evidences: [
          {
            key: 'evidence.foreign',
            label: payment.label,
            kind: 'other_evidence',
            responsibleRoleRef: 'role.foreign-b',
          },
        ],
      },
    });
    const before = session.getDocument();
    expect(() =>
      session.dispatch({
        operator: 'upsert_entities',
        input: {
          entities: [
            {
              ref: ref(before, 'evidence.foreign'),
              transform: {
                kind: 'split_to_pair',
                request: { mode: 'reuse', ref: ref(before, split.request.key) },
              },
            },
          ],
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
        operator: 'grow_fulfillment',
        input: {
          contractContextRef: contractContext.id,
          breachOutcomes: [
            {
              requestRef: ref(model, split.request.key),
              condition: '未按期到账',
              outcome: {
                kind: 'remedy_pair',
                remedyRequest: {
                  key: 'request.refund',
                  name: 'Refund Request',
                  label: '请求退款',
                  deadlineMeaning: '按退款约定期限支付',
                },
                remedyConfirmation: {
                  key: 'evidence.refund',
                  name: 'Refund Confirmation',
                  label: '退款确认',
                },
              },
            },
          ],
        },
      },
      { rationale: 'refund' },
    );
    const escalation = {
      requestRef: ref(session.getDocument(), 'request.refund'),
      condition: '退款逾期',
      outcome: {
        kind: 'terminal' as const,
        terminalRemedyKind: 'arbitration' as const,
        handoff: {
          key: 'evidence.dispute',
          name: 'Arbitration Referral',
          label: '移交仲裁',
        },
      },
    };
    const beforeEscalation = session.getDocument();
    session.dispatch(
      {
        operator: 'grow_fulfillment',
        input: {
          contractContextRef: contractContext.id,
          breachOutcomes: [escalation],
        },
      },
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
          operator: 'grow_fulfillment',
          input: {
            contractContextRef: contractContext.id,
            breachOutcomes: [{ ...escalation, condition: ' 退款逾期 ' }],
          },
        },
        { rationale: 'duplicate outcome' },
      ),
    ).toThrow('已有处理分支');
    expect(() =>
      session.dispatch(
        {
          operator: 'upsert_entities',
          input: {
            entities: [
              {
                ref: ref(afterEscalation, escalation.outcome.handoff.key),
                transform: {
                  kind: 'split_to_pair',
                  request: { mode: 'reuse', ref: escalation.requestRef },
                },
              },
            ],
          },
        },
        { rationale: 'invalid hand-off promotion' },
      ),
    ).toThrow('争议移交');
    expect(session.getDocument()).toBe(afterEscalation);
    session.dispatch(
      {
        operator: 'grow_fulfillment',
        input: {
          contractContextRef: contractContext.id,
          assignRequestRefs: [ref(session.getDocument(), 'request.refund')],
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
    kind: 'remedy_pair',
    remedyRequest: { name: 'Refund Request', label: '退款请求' },
    remedyConfirmation: { name: 'Refund Receipt', label: '退款回执' },
  },
} as const;
const paymentBreach = {
  id: 'rule.overdue-payment',
  label: '逾期付款',
  description: '付款请求超过截止时间。',
  trigger: { event: 'on_deadline' as const, subjectRef: refund.requestRef },
  bindings: {},
  expression: 'true',
};
const timedRefund = {
  ...refund,
  breachRule: paymentBreach,
  outcome: {
    ...refund.outcome,
    remedyRequest: {
      ...refund.outcome.remedyRequest,
      deadlineMeaning: '次日此时前退款',
    },
  },
};

it('evaluates the compensation branch with its confirmed clocks and undoes it in one operation', () => {
  const session = paymentSession();
  const before = session.getDocument();
  const expiredAt = '2026-01-03T09:00:00Z';
  session.dispatch({
    operator: 'grow_fulfillment',
    input: {
      contractContextRef: 'context.procurement',
      breachOutcomes: [
        {
          ...timedRefund,
          forkSource: {
            ...paymentAnchor,
            asOf: breachAsOf,
            values: {
              expired_at: expiredAt,
            },
          },
        },
      ],
    },
  });
  const model = session.getDocument();
  const branch = model.stories[1]!;
  const values = { expired_at: expiredAt };
  expect(branch.forkedFrom).toMatchObject({
    ...paymentAnchor,
    asOf: breachAsOf,
  });
  expect(branch.steps[0]).toMatchObject({ asOf: breachAsOf, values });
  expect(evaluateScenario(model, branch.id).at(-1)).toMatchObject({
    ref: `${branch.id}#step-1`,
    status: 201,
    gaps: [],
  });
  session.undo();
  expect(session.getDocument()).toEqual(before);
});

it('allows an explicitly inclusive compensation at the exact payment deadline', () => {
  const session = paymentSession();
  session.dispatch({
    operator: 'grow_fulfillment',
    input: {
      contractContextRef: 'context.procurement',
      breachOutcomes: [
        {
          ...timedRefund,
          breachRule: {
            ...paymentBreach,
            bindings: {
              asOf: { type: 'timestamp' },
              payment: { ref: refund.requestRef },
            },
            expression: 'asOf >= payment.expired_at',
          },
          forkSource: {
            ...paymentAnchor,
            asOf: '2026-01-01T01:00:00Z',
            values: { expired_at: breachAsOf },
          },
        },
      ],
    },
  });
  const model = session.getDocument();
  const branch = model.stories.find((story) => story.kind === 'breach_branch');
  if (!branch) throw new Error('Missing refund branch');
  expect(evaluateScenario(model, branch.id).at(-1)).toMatchObject({
    status: 201,
    gaps: [],
  });
});

it('rejects a compensation at the pre-deadline anchor clock without changing the story', () => {
  const session = paymentSession();
  const before = session.getDocument();
  expect(() =>
    session.dispatch({
      operator: 'grow_fulfillment',
      input: {
        contractContextRef: 'context.procurement',
        breachOutcomes: [
          {
            ...timedRefund,
            forkSource: {
              ...paymentAnchor,
              values: { expired_at: breachAsOf },
            },
          },
        ],
      },
    }),
  ).toThrow(/strictly after deadline/);
  expect(session.getDocument()).toBe(before);
});

it.each([
  [{ asOf: breachAsOf }, 'expired_at'],
  [{ asOf: breachAsOf, values: { expired_at: '2026-01-04' } }, 'expired_at'],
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
        operator: 'grow_fulfillment',
        input: {
          contractContextRef: 'context.procurement',
          breachOutcomes: [
            { ...timedRefund, forkSource: { ...paymentAnchor, ...fork } },
          ],
        },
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
    operator: 'grow_fulfillment',
    input: {
      contractContextRef: model.stories[0]!.primaryContextRef,
      breachOutcomes: [
        {
          requestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
          condition: '未按期支付',
          breachRule: paymentBreach,
          forkSource: { ...paymentAnchor, asOf: breachAsOf, values, narration },
          outcome: {
            kind: 'terminal',
            terminalRemedyKind: 'arbitration',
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
      ],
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
