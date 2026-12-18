import { randomUUID } from 'node:crypto';
import {
  createProcurementModel,
  createPaymentStory,
  fixtureRuleOfKind,
} from '@evidence/model-core/testing';
import {
  isFulfillmentRequest,
  isFulfillmentConfirmation,
} from '@evidence/schema';
import { expect, it } from 'vitest';
import { activationReceiptFindings } from './activationReceipt.js';

function sample() {
  const document = createProcurementModel();
  const story = createPaymentStory();
  const [sign, payment, receipt] = story.steps;
  const request = document.entities.find(isFulfillmentRequest);
  const confirmation = document.entities.find(isFulfillmentConfirmation);
  const edge = document.relationships[0];
  if (!sign || !payment || !receipt || !request || !confirmation || !edge)
    throw new Error('incomplete fixture');
  confirmation.label = '首款到账确认';
  const activation = {
    ...request,
    id: randomUUID(),
    key: 'enable',
    label: '企业账号开通申请',
    name: 'Provision account',
  };
  const opened = {
    ...confirmation,
    id: randomUUID(),
    key: 'enabled',
    label: '已开通',
    name: 'Enabled',
  };
  document.entities.push(activation, opened);
  document.relationships.push(
    { ...edge, id: 'basis', sourceRef: activation.id },
    {
      ...edge,
      id: 'evidence',
      sourceRef: activation.id,
      targetRef: confirmation.id,
    },
    { ...edge, id: 'result', sourceRef: opened.id, targetRef: activation.id },
  );
  const completion = fixtureRuleOfKind(document.rules[0], 'completion');
  const guard = {
    ...completion,
    id: 'gate',
    kind: 'precondition' as const,
    trigger: { event: 'before_emit' as const, subjectRef: activation.id },
    bindings: { proof: { ref: confirmation.id } },
    expression: 'proof.paid_minor_units > 0',
  };
  document.rules.push(guard, {
    ...completion,
    id: 'finish',
    bindings: {},
    trigger: {
      event: 'on_emit',
      subjectRef: opened.id,
      requestRef: activation.id,
    },
    expression: 'true',
  });
  const step = {
    ...payment,
    id: 'activate',
    workObjectRef: activation.id,
    sequence: 4,
    basedOn: [sign.id, receipt.id],
    asOf: '2026-01-01T00:45:00Z',
  };
  story.steps.push(step, {
    ...receipt,
    id: 'enabled',
    workObjectRef: opened.id,
    sequence: 5,
    basedOn: [step.id],
    asOf: '2026-01-01T00:50:00Z',
  });
  document.stories = [story];
  return { document, step, guard, sign, confirmation, story, receipt };
}

it('accepts a replayable activation guarded by the matching receipt', () => {
  const { document } = sample();
  expect(activationReceiptFindings(document)).toEqual([]);
});

it.each(['转账截图', '退款到账确认', '交付确认'])(
  'rejects unrelated proof %s',
  (label) => {
    const { document, confirmation } = sample();
    confirmation.label = label;
    confirmation.name = 'Proof';
    expect(activationReceiptFindings(document)[0]?.reason).toContain(
      'no payment receipt',
    );
  },
);

it('requires the activation to cite the receipt even when it appears earlier', () => {
  const { document, step, sign } = sample();
  step.basedOn = [sign.id];
  expect(activationReceiptFindings(document)[0]?.reason).toContain(
    'no payment receipt',
  );
});

it.each(['true', '"proof" == "proof"'])(
  'rejects an unused binding in %s',
  (expression) => {
    const { document, guard } = sample();
    guard.expression = expression;
    expect(activationReceiptFindings(document)[0]?.reason).toContain(
      'no receipt precondition',
    );
  },
);

it('checks signed instances rather than just the contract type', () => {
  const { document, step, sign, story, receipt } = sample();
  story.steps.unshift({ ...sign, id: 'second', sequence: 0 });
  step.basedOn = ['second', receipt.id];
  expect(activationReceiptFindings(document)[0]?.reason).toContain(
    'one signed contract',
  );
});

it('rejects a receipt dated after activation', () => {
  const { document, step } = sample();
  step.asOf = '2026-01-01T00:10:00Z';
  expect(activationReceiptFindings(document)[0]?.reason).toContain(
    'precede activation',
  );
});
