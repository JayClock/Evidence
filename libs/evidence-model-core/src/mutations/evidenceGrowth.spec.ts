import { describe, expect, it } from 'vitest';
import {
  createEmptyDomainModel,
  DomainModelDocumentSchema,
  isEvidenceEntity,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import { createDomainGraph } from '../model/graph.js';
import {
  createPaymentStory,
  createProcurementModel,
} from '../testing/modelFixture.js';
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
  id: 'evidence.payment',
  name: 'Payment Confirmation',
  label: '付款确认',
  stage: 'fulfillment',
  times: [occurrence],
  keyData: [field],
} as const;
const split = {
  evidenceRef: payment.id,
  request: {
    mode: 'create',
    id: 'request.payment',
    name: 'Payment Request',
    label: '付款申请',
  },
  inputAttributes: [
    { confirmationAttribute: 'amount', requestAttribute: 'requested_amount' },
  ],
} as const;
const pairIntent = () => ({
  ...split,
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
  id: 'context.sale',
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
  it('stores named, unanchored evidence without inventing missing time or roles', () => {
    const model = seed();
    batchAddEvidenceMutator(model, {
      evidences: [
        {
          id: 'evidence.rfp',
          name: 'Inquiry',
          label: '询价',
          stage: 'rfp',
          times: [{ ...occurrence, name: 'started_at', timeRole: 'start' }],
        },
        {
          id: 'evidence.quote',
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
            id: 'contract.valid',
            name: 'Agreement',
            label: '合约',
            stage: 'contract',
          },
          {
            id: 'evidence.invalid',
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

  it('keeps the confirmation ID and its time, links the actual request attribute, and undoes the batch together', () => {
    const session = createModelSession({
      document: seed(),
    });
    const before = session.getDocument();
    session.dispatch(
      { operator: 'split_evidence_to_pair', input: pairIntent() },
      { rationale: 'split' },
    );
    const graph = createDomainGraph(session.getDocument());
    expect(
      graph
        .fulfillmentPair(split.request.id)
        ?.confirmations.map(({ id }) => id),
    ).toEqual([payment.id]);
    expect(graph.attribute(payment.id, 'confirmed_at')).toMatchObject({
      ...occurrence,
      name: 'confirmed_at',
    });
    expect(graph.attribute(payment.id, 'created_at')).toBeUndefined();
    expect(graph.attribute(payment.id, 'amount')?.source).toEqual({
      kind: 'preceding-evidence',
      entityRef: split.request.id,
      attribute: 'requested_amount',
    });
    expect(
      graph.attribute(split.request.id, 'requested_amount')?.source,
    ).toEqual({ kind: 'request-input' });
    expect(graph.attribute(split.request.id, 'expired_at')).toBeUndefined();
    session.undo();
    expect(session.getDocument()).toEqual(before);
  });

  it('keeps story values, field sources and scoped CEL reads attached to a promoted fact', () => {
    const model = createProcurementModel();
    const id = 'evidence.bank-slip';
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
    graph.getEntity('confirmation.payment')!.attributes!.push({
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
    session.dispatch({
      operator: 'split_evidence_to_pair',
      input: {
        evidenceRef: id,
        request: { mode: 'reuse', ref: 'request.payment' },
      },
    });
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
      session.getGraph().attribute('confirmation.payment', 'bank_time')?.source,
    ).toMatchObject({ entityRef: id, attribute: 'confirmed_at' });
    session.undo();
    expect(session.getDocument()).toEqual(model);
  });

  it('preserves a draft when a business field already occupies the confirmation time name', () => {
    const model = seed();
    createDomainGraph(model)
      .getEntity(payment.id)!
      .attributes!.push({ ...field, name: 'confirmed_at' });
    const session = createModelSession({
      document: model,
    });
    expect(() =>
      session.dispatch({
        operator: 'split_evidence_to_pair',
        input: pairIntent(),
      }),
    ).toThrow('confirmed_at');
    expect(session.getDocument()).toBe(model);
    expect(session.canUndo()).toBe(false);
  });

  it('rejects foreign and half-assigned pairs, but accepts provenance across contracts', () => {
    const model = seed();
    splitEvidenceToPairMutator(model, pairIntent());
    model.entities.push({ ...contractContext, id: 'context.other' });
    const request = model.entities.find(({ id }) => id === split.request.id)!;
    const confirmation = model.entities.find(({ id }) => id === payment.id)!;
    Object.assign(request, { contextRef: contractContext.id });
    expect(() => DomainModelDocumentSchema.parse(model)).toThrow('must share');
    Object.assign(confirmation, { contextRef: 'context.other' });
    expect(() => DomainModelDocumentSchema.parse(model)).toThrow('must share');
    model.relationships = [];
    expect(DomainModelDocumentSchema.safeParse(model).success).toBe(true);
    expect(() =>
      splitEvidenceToPairMutator(model, {
        evidenceRef: payment.id,
        request: { mode: 'reuse', ref: split.request.id },
      }),
    ).toThrow('不能跨合同');
  });

  it('anchors the entire pair and its compensation together without inventing an executable breach rule', () => {
    const model = seed();
    splitEvidenceToPairMutator(model, pairIntent());
    recordBreachOutcomeMutator(model, {
      requestRef: split.request.id,
      condition: '资金未能按约到账',
      outcome: {
        kind: 'compensation_pair',
        request: {
          id: 'request.refund',
          name: 'Refund Request',
          label: '退款申请',
        },
        confirmation: {
          id: 'evidence.refund',
          name: 'Refund Confirmation',
          label: '退款确认',
          occurrence: { label: '退款到账', meaning: '退款实际到账时间' },
        },
      },
    });
    expect(model.rules).toEqual([]);
    expect(
      createDomainGraph(model).attribute('evidence.refund', 'confirmed_at'),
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
        sourceRef: 'request.refund',
        targetRef: split.request.id,
      }),
    );
    assignFulfillmentContextMutator(model, {
      requestRef: split.request.id,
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
          id: 'evidence.delivery',
          name: 'Delivery Receipt',
          label: '交货回执',
          stage: 'fulfillment',
        },
        {
          id: 'evidence.quote',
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
      id: 'request.delivery',
      name: 'Delivery Request',
      label: '请求交货',
    };
    const before = session.getDocument();
    expect(() =>
      session.dispatch(
        {
          operator: 'split_evidence_to_pair',
          input: {
            evidenceRef: 'evidence.quote',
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
          evidenceRef: 'evidence.delivery',
          request,
        },
      },
      { rationale: 'delivery pair' },
    );
    const graph = createDomainGraph(session.getDocument());
    expect(graph.fulfillmentPair(request.id)?.confirmations).toEqual([
      expect.objectContaining({
        id: 'evidence.delivery',
        kind: 'fulfillment_confirmation',
        attributes: [],
      }),
    ]);
    expect(graph.attribute(request.id, 'expired_at')).toBeUndefined();
    expect(session.getDocument().rules).toEqual([]);
  });

  it('extends compensation one step at a time and closes a branch with a hand-off', () => {
    const model = seed();
    splitEvidenceToPairMutator(model, pairIntent());
    const session = createModelSession({
      document: model,
    });
    session.dispatch(
      {
        operator: 'record_breach_outcome',
        input: {
          requestRef: split.request.id,
          condition: '未按期到账',
          outcome: {
            kind: 'compensation_pair',
            request: {
              id: 'request.refund',
              name: 'Refund Request',
              label: '请求退款',
            },
            confirmation: {
              id: 'evidence.refund',
              name: 'Refund Confirmation',
              label: '退款确认',
            },
          },
        },
      },
      { rationale: 'refund' },
    );
    const escalation = {
      requestRef: 'request.refund',
      condition: '退款逾期',
      outcome: {
        kind: 'terminal_escalation' as const,
        remedyKind: 'arbitration' as const,
        handoff: {
          id: 'evidence.dispute',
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
        sourceRef: escalation.outcome.handoff.id,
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
            evidenceRef: escalation.outcome.handoff.id,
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
          requestRef: 'request.refund',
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
      evidenceRef: payment.id,
      attribute: 'amount',
      decision: { kind: 'direct', source: { kind: 'result-fact' } },
    });
    bindKeyDataSourceMutator(model, {
      evidenceRef: payment.id,
      attribute: 'amount',
      decision: { kind: 'unknown' },
    });
    expect(
      createDomainGraph(model).attribute(payment.id, 'amount')?.source,
    ).toBeUndefined();
    expect(() =>
      recordBreachOutcomeMutator(model, {
        requestRef: 'request.unseen',
        condition: '超时',
        outcome: {
          kind: 'compensation_pair',
          request: { id: 'request.refund', name: 'Refund', label: '退款' },
          confirmation: {
            id: 'evidence.refund',
            name: 'Refund Confirmation',
            label: '退款确认',
          },
        },
      }),
    ).toThrow('request.unseen');
  });
});

it('commits a terminal handoff and its playable branch together', () => {
  const model = createProcurementModel();
  model.stories.push(createPaymentStory());
  const session = createModelSession({ document: model });
  session.dispatch({
    operator: 'record_breach_outcome',
    input: {
      requestRef: 'request.payment',
      condition: '未按期支付',
      forkSource: { storyId: 'payment', stepId: 'request' },
      outcome: {
        kind: 'terminal_escalation',
        remedyKind: 'arbitration',
        handoff: {
          id: 'evidence.handoff',
          name: 'Arbitration Referral',
          label: '仲裁移交',
        },
      },
    },
  });
  expect(session.getDocument().stories[1]).toMatchObject({
    kind: 'breach_branch',
    forkedFrom: { storyId: 'payment', stepId: 'request' },
    steps: [
      { workObjectRef: 'evidence.handoff', basedOn: ['payment#request'] },
    ],
  });
  expect(session.undo()).toBe(true);
  expect(session.getDocument()).toEqual(model);
});
