import type { EvidenceEntityAST } from '@evidence-poc/evidence-schema';

import {
  completionExpressionFor,
  timeoutExpressionFor,
} from './fulfillmentTemplates.js';

const fullRequest: Pick<EvidenceEntityAST, 'attributes'> = {
  attributes: [
    {
      name: 'requested_at',
      timeRole: 'start',
      label: 'Requested At',
      meaning: 'Window start',
      valueType: 'timestamp',
    },
    {
      name: 'due_at',
      timeRole: 'deadline',
      label: 'Due At',
      meaning: 'Window deadline',
      valueType: 'timestamp',
    },
  ],
};

const fullConfirmation: Pick<EvidenceEntityAST, 'attributes'> = {
  attributes: [
    {
      name: 'confirmed_at',
      timeRole: 'occurrence',
      label: 'Confirmed At',
      meaning: 'Confirmation instant',
      valueType: 'timestamp',
    },
  ],
};

describe('fulfillment templates', () => {
  it('generates completion and timeout CEL expressions when required time roles exist', () => {
    expect(completionExpressionFor(fullRequest, fullConfirmation)).toBe(
      'confirmations.exists(c, c.confirmed_at >= request.requested_at && c.confirmed_at <= request.due_at)',
    );
    expect(timeoutExpressionFor(fullRequest, fullConfirmation)).toBe(
      'now > request.due_at && !confirmations.exists(c, c.confirmed_at >= request.requested_at && c.confirmed_at <= request.due_at)',
    );
  });

  it('returns undefined when any required time role is missing', () => {
    const requestWithoutDeadline: Pick<EvidenceEntityAST, 'attributes'> = {
      attributes: [fullRequest.attributes![0]!],
    };
    const emptyConfirmation: Pick<EvidenceEntityAST, 'attributes'> = {
      attributes: [],
    };

    expect(
      completionExpressionFor(requestWithoutDeadline, fullConfirmation),
    ).toBeUndefined();
    expect(
      timeoutExpressionFor(requestWithoutDeadline, fullConfirmation),
    ).toBeUndefined();
    expect(
      completionExpressionFor(fullRequest, emptyConfirmation),
    ).toBeUndefined();
    expect(
      timeoutExpressionFor(fullRequest, emptyConfirmation),
    ).toBeUndefined();
  });
});
