import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { dispatch } from '../router.js';

it('shows the selected signing instance across the four CLI audiences', async () => {
  const cwd = fileURLToPath(
    new URL('../../../../examples/commodity-rfp', import.meta.url),
  );
  const target = {
    flowId: 'order-from-quotation',
    occurrenceId: 'order-from-quotation#sign',
  };
  const views = new Map();
  for (const audience of ['full', 'frontend', 'backend', 'testing'] as const) {
    const stdout: string[] = [];
    const stderr: string[] = [];
    expect(
      await dispatch(
        [
          'context',
          target.occurrenceId,
          '--flow',
          target.flowId,
          '--audience',
          audience,
        ],
        {
          cwd,
          color: false,
          stdout: (value) => stdout.push(value),
          stderr: (value) => stderr.push(value),
        },
      ),
      stderr.join('\n'),
    ).toBe(0);
    expect(stdout).toHaveLength(1);
    const view = JSON.parse(stdout[0]!);
    expect(view).toMatchObject({
      status: 'available',
      audience,
      selection: target,
      interactions: [expect.objectContaining({ occurrences: [target] })],
      gaps: expect.any(Array),
    });
    if (audience !== 'full')
      expect(view.full).toEqual({ target, audience: 'full' });
    views.set(audience, view);
  }

  const full = views.get('full');
  expect(full.card.data.cases).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        flowId: 'direct-order',
        occurrenceId: 'direct-order#sign',
      }),
    ]),
  );
  expect(views.get('frontend')).toMatchObject({
    tasks: expect.arrayContaining([
      expect.objectContaining({ responsibility: 'client' }),
    ]),
    interactions: [
      {
        prerequisites: expect.arrayContaining([
          'order-from-quotation-procurement-negotiation#quote',
        ]),
        inputs: expect.arrayContaining([
          expect.objectContaining({
            fieldRef: 'total_amount_minor',
            writable: false,
            source: 'service',
          }),
        ]),
        outcomes: expect.arrayContaining([
          expect.objectContaining({
            kind: 'accepted',
            factRef: expect.stringMatching(/\.total_amount_minor$/),
          }),
        ]),
      },
    ],
    data: {
      operations: [
        {
          method: 'POST',
          path: '/inquiries/{inquiryId}/quotation/commodity-orders',
        },
      ],
      supportingReads: [
        { method: 'GET', path: '/commodity-orders/{contractId}' },
      ],
    },
  });
  expect(views.get('backend')).toMatchObject({
    tasks: expect.arrayContaining([
      expect.objectContaining({ responsibility: 'service' }),
    ]),
    data: { cases: [expect.objectContaining(target)] },
  });
  expect(views.get('testing')).toMatchObject({
    tasks: expect.arrayContaining([
      expect.objectContaining({ responsibility: 'verification' }),
    ]),
    data: {
      obligations: expect.arrayContaining([
        expect.objectContaining({
          ...target,
          assertion: {
            kind: 'json-equal',
            target: '$["total_amount_minor"]',
            expected: 15_000,
          },
        }),
      ]),
    },
  });
  for (const view of views.values()) {
    expect(view).toMatchObject({
      selection: full.selection,
      snapshot: full.snapshot,
      planDigest: full.planDigest,
      source: full.source,
      verificationDigest: full.verificationDigest,
    });
  }
});
