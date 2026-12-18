import { randomUUID } from 'node:crypto';
import {
  createProcurementModel,
  createPaymentStory,
  fixtureRuleOfKind,
} from '@evidence/model-core/testing';
import {
  isFulfillmentRequest,
  isFulfillmentConfirmation,
  isRoleEntity,
  type EvidenceEntityAST,
} from '@evidence/schema';
import { expect, it } from 'vitest';
import {
  escrowDeadlineIssues,
  escrowReceiptFindings,
} from './escrowDeadline.js';

function required<T>(item: T | undefined) {
  if (item === undefined) throw new Error('incomplete test fixture');
  return item;
}

function sample() {
  const document = createProcurementModel();
  const story = createPaymentStory();
  const [, release, shipment] = story.steps;
  if (!release || !shipment) throw new Error('incomplete payment fixture');
  const request = required(document.entities.find(isFulfillmentRequest));
  const confirmation = required(
    document.entities.find(isFulfillmentConfirmation),
  );
  const contextRef = story.primaryContextRef;
  const gateway = randomUUID(),
    refund = randomUUID(),
    signature = randomUUID(),
    signing = randomUUID();
  const completion = fixtureRuleOfKind(document.rules[0], 'completion');
  const delivery = {
    ...request,
    id: signing,
    key: 'receive',
    name: 'Accept',
    label: '签收请求',
    responsibleRoleRef: shipment.actorRef,
  };
  document.entities.push(
    delivery,
    {
      ...request,
      id: refund,
      key: 'reverse',
      name: 'Refund',
      label: '原路退款',
    },
    {
      ...confirmation,
      id: signature,
      key: 'signature',
      name: 'Signature',
      label: '签收',
      responsibleRoleRef: release.actorRef,
    },
    {
      type: 'entity',
      category: 'role',
      kind: 'third_party',
      id: gateway,
      key: 'provider',
      contextRef,
      name: 'Provider',
      label: '托管方',
      capabilities: [
        {
          name: 'lookup',
          label: '查询',
          description: '查询交易',
          inputs: [],
          outputs: [
            {
              name: 'proof',
              label: '回执号',
              meaning: '平台回执编号',
              required: true,
              valueType: 'string',
            },
          ],
          errors: [],
          idempotency: 'natural-key',
        },
      ],
    },
  );
  request.label = '出库';
  request.attributes = [
    ...required(request.attributes),
    {
      name: 'token',
      label: '托管回执号',
      meaning: '凭证',
      required: true,
      valueType: 'string',
      source: {
        kind: 'capability-output',
        roleRef: gateway,
        operation: 'lookup',
        output: 'proof',
      },
    },
    {
      name: 'arrival',
      label: '平台接收时间',
      meaning: '回执时刻',
      required: true,
      valueType: 'timestamp',
    },
  ];
  const edge = required(document.relationships[0]);
  document.relationships.push(
    {
      ...edge,
      id: 'chargeback',
      sourceRef: refund,
      targetRef: request.id,
      flowKind: 'breach_compensation',
      breachRuleRef: 'late',
    },
    { ...edge, id: 'basis', sourceRef: refund },
    { ...edge, id: 'observe', sourceRef: request.id, targetRef: gateway },
    { ...edge, id: 'signing', sourceRef: signing },
    { ...edge, id: 'signed', sourceRef: signature, targetRef: signing },
  );
  document.rules.push(
    {
      ...completion,
      id: 'finish',
      bindings: {},
      trigger: { event: 'on_emit', subjectRef: signature, requestRef: signing },
      expression: 'true',
    },
    {
      ...completion,
      id: 'late',
      kind: 'breach',
      bindings: { task: { ref: request.id }, asOf: { type: 'timestamp' } },
      trigger: { event: 'on_deadline', subjectRef: request.id },
      expression: 'asOf >= task.expired_at',
    },
    {
      ...fixtureRuleOfKind(document.rules[1], 'derivation'),
      id: 'due',
      target: { entityRef: request.id, attribute: 'expired_at' },
      bindings: { task: { ref: request.id } },
      resultType: 'timestamp',
      expression: "task.arrival + duration('48h')",
    },
  );
  release.asOf = '2026-01-01T09:00:00+08:00';
  release.values = {
    token: 'ref',
    arrival: release.asOf,
    requested_minor_units: 200,
  };
  shipment.asOf = '2026-01-01T11:00:00+08:00';
  const later = '2026-01-05T18:00:00+08:00';
  const after = '2026-01-03T09:00:01+08:00';
  story.steps.push(
    {
      ...shipment,
      workObjectRef: signing,
      id: 'accept',
      sequence: 4,
      basedOn: ['sign', 'confirm'],
      values: { expired_at: later, requested_minor_units: 200 },
    },
    {
      ...release,
      workObjectRef: signature,
      id: 'signed',
      sequence: 5,
      basedOn: ['accept'],
      asOf: after,
      values: shipment.values,
    },
  );
  document.stories.push(story, {
    ...story,
    id: 'timeout',
    kind: 'breach_branch',
    forkedFrom: {
      storyId: story.id,
      stepId: release.id,
      triggerRuleRef: 'late',
      asOf: after,
      reason: '超期',
    },
    steps: [
      {
        ...release,
        id: 'reverse',
        workObjectRef: refund,
        sequence: 1,
        basedOn: ['payment#request', 'payment#sign'],
        asOf: after,
        values: { expired_at: later, requested_minor_units: 200 },
      },
    ],
  });
  return document;
}

function retainedReceipt() {
  const model = sample();
  const request = required(model.entities.find(isFulfillmentRequest));
  const gateway = required(
    model.entities.filter(isRoleEntity).find((r) => r.kind === 'third_party'),
  );
  required(gateway.capabilities?.[0]).outputs.push({
    name: 'paid_amount',
    label: '实付金额',
    valueType: 'money',
    required: true,
    meaning: '本单实付金额',
  });
  required(request.attributes).push({
    name: 'paid_amount',
    label: '实付金额',
    valueType: 'money',
    required: true,
    meaning: '网关实付金额',
    source: {
      kind: 'capability-output',
      roleRef: gateway.id,
      operation: 'lookup',
      output: 'paid_amount',
    },
  });
  const copy: EvidenceEntityAST = {
    ...request,
    id: randomUUID(),
    key: 'receipt',
    name: 'Escrow receipt',
    label: '托管到账回执',
    kind: 'other_evidence',
    attributes: [],
  };
  model.entities.push(copy);
  model.relationships.push({
    type: 'relationship',
    id: 'original',
    kind: 'references',
    label: '核验本单原回执',
    sourceRef: request.id,
    targetRef: copy.id,
  });
  return { model, request, copy };
}

it('distinguishes a local custodian from a local issuer and ignores later shipping references', () => {
  const { model } = retainedReceipt();
  const signing = required(
    model.entities
      .filter(isFulfillmentRequest)
      .find((e) => e.key === 'receive'),
  );
  signing.fulfillmentAction = '发货后请求买家签收';
  expect(escrowReceiptFindings(model)).toEqual([]);
  model.entities.push({
    ...required(model.entities.find(isFulfillmentConfirmation)),
    id: randomUUID(),
    key: 'local-confirmation',
    label: '本方到账确认',
    name: 'Payment confirmation',
  });
  expect(escrowReceiptFindings(model)).toEqual([
    { verdict: 'fail', reason: expect.stringContaining('local-confirmation') },
  ]);
});

it('flags local payment facts and sends an unlinked original to review', () => {
  const { model, request } = retainedReceipt();
  const field = required(
    request.attributes?.find((a) => a.name === 'paid_amount'),
  );
  const original = field.source;
  field.source = { kind: 'fact' };
  expect(escrowReceiptFindings(model)).toEqual([
    { verdict: 'fail', reason: expect.stringContaining('gateway provenance') },
  ]);
  field.source = original;
  model.relationships = model.relationships.filter((e) => e.id !== 'original');
  expect(escrowReceiptFindings(model)).toEqual([
    {
      verdict: 'uncertain',
      reason: expect.stringContaining('retained original'),
    },
  ]);
});

it('does not accept a refund receipt or a copy from a different gateway', () => {
  const { model, request, copy } = retainedReceipt();
  copy.label = '退款回执';
  expect(escrowReceiptFindings(model)).toMatchObject([
    { verdict: 'uncertain' },
  ]);
  copy.label = '托管到账回执';
  copy.attributes = structuredClone(request.attributes);
  expect(escrowReceiptFindings(model)).toEqual([]);
  const source = copy.attributes?.find((a) => a.name === 'token')?.source;
  if (source?.kind !== 'capability-output') throw new Error('expected gateway');
  source.roleRef = randomUUID();
  expect(escrowReceiptFindings(model)).toMatchObject([
    { verdict: 'uncertain' },
  ]);
});

it('matches legacy retained fields to gateway-backed request fields by name and type', () => {
  const { model, request, copy } = retainedReceipt();
  const amount = required(
    request.attributes?.find((a) => a.name === 'paid_amount'),
  );
  const legacy = { ...amount, source: undefined };
  copy.attributes = [legacy];
  expect(escrowReceiptFindings(model)).toEqual([]);
  legacy.name = 'another_paid_amount';
  expect(escrowReceiptFindings(model)).toMatchObject([
    { verdict: 'uncertain' },
  ]);
});

it('forks the same receipt at both boundaries and distinguishes late acknowledgement from late shipment', () => {
  const model = sample();
  const before = structuredClone(model);
  expect(escrowDeadlineIssues(model, 48)).toEqual([]);
  expect(model).toEqual(before);
});
it('rejects a rule that waits until strictly after the 48-hour boundary', () => {
  const model = sample();
  required(model.rules.find((r) => r.id === 'late')).expression =
    'asOf > task.expired_at';
  expect(escrowDeadlineIssues(model, 48).join(' ')).toMatch(
    /storyId=payment stepId=request requestRef=.+ ruleRef=late asOf=2026-01-03T09:00:00.000\+08:00 expected=breached actual=open/,
  );
});
it.each([
  "task.started_at + duration('48h')",
  "task.arrival + duration('47h')",
  "task.arrival + duration('49h')",
])('rejects wrong deadline %s', (expression) => {
  const model = sample();
  required(model.rules.find((r) => r.id === 'due')).expression = expression;
  expect(escrowDeadlineIssues(model, 48).join(' ')).toContain('deadline');
});
it('rejects missing receipt evidence', () => {
  const model = sample();
  delete required(required(model.stories[0]).steps[1]).values.token;
  expect(escrowDeadlineIssues(model, 48).join(' ')).toContain(
    'missing valid receipt',
  );
});
it('does not let the signing request supply the breach', () => {
  const model = sample();
  required(
    fixtureRuleOfKind(
      model.rules.find((r) => r.id === 'late'),
      'breach',
    ).trigger,
  ).subjectRef = required(required(model.stories[0]).steps[3]).workObjectRef;
  expect(escrowDeadlineIssues(model, 48).join(' ')).toContain('on_deadline');
});
it('does not count role rejection as a time guard', () => {
  const model = sample();
  required(required(model.stories[1]).steps[0]).actorRef = randomUUID();
  expect(escrowDeadlineIssues(model, 48).join(' ')).toContain(
    'Role cannot emit',
  );
});

it('rejects a refund presented as a settlement', () => {
  const model = sample();
  required(model.entities.find((e) => e.key === 'reverse')).label =
    '原路退款已到账';
  expect(escrowDeadlineIssues(model, 48).join(' ')).toContain('initiation');
});
it('blocks ambiguous claims until a unique branch is available', () => {
  const model = sample();
  model.stories.push({ ...required(model.stories[1]), id: 'duplicate' });
  expect(escrowDeadlineIssues(model, 48).join(' ')).toContain('ambiguous');
});
it('requires a dispatch decision before signing', () => {
  const model = sample();
  required(model.rules[0]).expression = 'false';
  expect(escrowDeadlineIssues(model, 48).join(' ')).toContain(
    'dispatch did not complete',
  );
});

it('accepts a sample refunding at the deadline and rejects one millisecond early', () => {
  const model = sample();
  const branch = required(model.stories[1]);
  const refund = required(branch.steps[0]);
  const fork = required(branch.forkedFrom);
  fork.asOf = refund.asOf = '2026-01-03T09:00:00+08:00';
  expect(escrowDeadlineIssues(model, 48)).toEqual([]);
  fork.asOf = refund.asOf = '2026-01-03T08:59:59.999+08:00';
  expect(escrowDeadlineIssues(model, 48).join(' ')).toContain(
    'premature refund',
  );
});
