import { expect, it } from 'vitest';
import { evaluateScenario } from '@evidence/fulfillment';
import { buildDeliveryRoutes } from '@evidence/api';
import { consumeSuitePlan } from '../../src/suite/schema.js';
import { loadStubFixture } from '../support/loadStubFixture.js';

import { startContractStubs } from '../../src/runner/stubs/stubServer.js';
import {
  loadExample,
  loadExamplePlan,
  step,
} from '../support/fulfillmentExamples.js';
import { runScopedStubFixture } from '../support/scopedStubFixture.js';

it('seeds the publishing aggregate before crediting the originating transfer receipt', async () => {
  const { document, flow, flows, evaluate } = await loadExample(
    'column-subscription',
  );

  const paid = flow('journey-subscribe-third-party');
  const [publisher, column, chapter] = paid.domainSeeds;
  expect(paid.domainSeeds.map(({ path }) => path)).toEqual([
    '/publishers/publisher-main',
    '/publishers/publisher-main/columns/column-system-design',
    '/publishers/publisher-main/columns/column-system-design/chapters/chapter-sd-01',
  ]);
  expect(column!.dependsOn).toEqual([publisher!.ref]);
  expect(chapter!.dependsOn).toEqual([column!.ref]);
  const authoredRoutes = buildDeliveryRoutes(document);
  for (const seed of paid.domainSeeds) {
    const read = authoredRoutes.find(
      ({ id }) => id === `route.read.${seed.entityRef}`,
    );
    expect(read).toMatchObject({ method: 'GET', exposure: 'internal' });
    expect(read?.examples).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: seed.ref, value: seed.values }),
      ]),
    );
  }
  const publisherRead = step(paid, publisher!.ref);
  const prerequisite = paid.steps.slice(0, paid.steps.indexOf(publisherRead));
  expect(prerequisite.map(({ route }) => route.method)).toEqual([
    'GET',
    'POST',
    'GET',
    'POST',
    'GET',
    'POST',
    'GET',
    'POST',
    'GET',
    'PATCH',
    'GET',
    'PUT',
    'GET',
    'DELETE',
    'GET',
    'PATCH',
    'GET',
    'GET',
  ]);
  expect(step(paid, 'column-lifecycle#verify').dependencies).toContain(
    'column-lifecycle#publish',
  );
  expect(publisherRead.seedFallbackPath).toBe(publisher!.path);
  expect(
    paid.steps.find((step) => !step.stepKind && step.route.method === 'POST')!
      .ref,
  ).toBe('subscribe-core#subscribe-1');
  const transfer = step(
    paid,
    'subscribe-core/@payment-proof-slot/third-party-pay#transfer',
  );
  const posting = step(paid, 'subscribe-core#paid-1');
  expect(transfer.route.contextRef).not.toBe(posting.route.contextRef);
  expect(posting.assertions).toMatchObject({
    '$["receipt_id"]': transfer.generatedId,
  });
  expect(posting.inputs).not.toHaveProperty('paid_minor');

  const royalty = flow('journey-monthly-royalty');
  const receipts = ['sub1#paid-1', 'sub2#paid-1'].map((ref) =>
    step(royalty, ref),
  );
  expect(new Set(receipts.map(({ generatedId }) => generatedId)).size).toBe(2);
  expect(
    new Set(receipts.flatMap(({ captures }) => Object.keys(captures))).size,
  ).toBe(receipts.flatMap(({ captures }) => Object.keys(captures)).length);
  expect(step(royalty, 'monthly-author-royalty#request-royalty')).toMatchObject(
    {
      ref: 'monthly-author-royalty#request-royalty',
      dependencies: expect.arrayContaining(receipts.map(({ ref }) => ref)),
    },
  );
  const overdue = flows.find(
    ({ derivation, steps }) =>
      derivation?.rule === 'state.deadline_expired' &&
      steps.at(-1)?.route.path ===
        '/subscriptions/{contractId}/subscription-payment/confirmation',
  )!;
  const rejection = overdue.steps.at(-1)!;
  expect(rejection).toMatchObject({
    status: 409,
    assertions: { '$.code': 'state.conflict' },
  });
  const billStep = overdue.steps.find(
    ({ ref, route }) =>
      rejection.dependencies.includes(ref) &&
      route.entityRef === overdue.derivation?.distinguishingKey,
  );
  const deadline = billStep?.assertions['$["expired_at"]'];
  if (!billStep || typeof deadline !== 'string')
    throw new Error('Missing bill deadline in the derived flow');
  const bill = {
    amount_due_minor: billStep.assertions['$["amount_due_minor"]'],
    started_at: billStep.assertions['$["started_at"]'],
    expired_at: deadline,
  };
  expect(
    evaluate('rule.payment-expired', { bill, postings: [] }, deadline),
  ).toBe(false);
  expect(
    evaluate('rule.payment-expired', { bill, postings: [] }, rejection.asOf),
  ).toBe(true);
});

it('accepts confirmation at the request deadline and treats a late confirmation as breached', async () => {
  const { flow, evaluate } = await loadExample('column-subscription');
  const journey = flow('journey-discontinued-refund');
  const request = step(journey, 'author-contract-onboarding#request-ch1');
  const deadline = request.assertions['$["expired_at"]'];
  if (typeof deadline !== 'string') throw Error('Missing request deadline');
  const penalty = step(journey, 'author-breach-penalty#breach-penalty');
  expect(penalty.dependencies).toContain(request.ref);
  const req = {
    ...request.inputs,
    started_at: request.asOf,
    expired_at: deadline,
  };
  for (const delta of [-1, 0, 1]) {
    const time = new Date(Date.parse(deadline) + delta).toISOString();
    const confirmation = { ...request.inputs, confirmed_at: time };
    expect(
      evaluate(
        'rule.manuscript-delivery-completed',
        { req, confirmation },
        time,
      ),
    ).toBe(delta <= 0);
    expect(
      evaluate(
        'rule.manuscript-delivery-breach',
        { req, deliveries: [] },
        time,
      ),
    ).toBe(delta > 0);
    expect(
      evaluate(
        'rule.manuscript-delivery-breach',
        { req, deliveries: [confirmation] },
        penalty.asOf,
      ),
    ).toBe(delta > 0);
  }
});

it.each([
  ['journey-subscribe-third-party', 'third-party-pay', 'amount_minor'],
  ['journey-subscribe-prepaid', 'prepaid-deduct', 'deduct_minor'],
])(
  'rejects a different bill or short payment before granting access in %s',
  async (id, provider, amount) => {
    const { document } = await loadExample('column-subscription');
    expect(evaluateScenario(document, id).at(-1)).toMatchObject({
      ref: 'subscribe-core#grant',
      status: 201,
    });
    for (const change of [{ bill_id: 'wrong-bill' }, { [amount]: 3899 }]) {
      const sample = structuredClone(document);
      const payment = sample.stories.find((story) => story.id === provider)!;
      Object.assign(payment.steps[0]!.values, change);
      expect(evaluateScenario(sample, id).slice(-3)).toMatchObject([
        {
          ref: 'subscribe-core#paid-1',
          status: 409,
          rejectedByRuleRef: 'rule.payment-receipt-precondition',
        },
        { ref: 'subscribe-core#open', status: 422 },
        { ref: 'subscribe-core#grant', status: 422 },
      ]);
    }
  },
);

it.each(['journey-subscribe-third-party', 'journey-subscribe-prepaid'])(
  'runs %s with its delegated contract as an HTTP stub',
  async (id) => {
    const { workspaceRoot, plan, suitePath } = await loadExamplePlan(
      'column-subscription',
    );
    const flow = plan.data.flows.find((candidate) => candidate.id === id)!;
    const contexts = [
      ...new Set(flow.steps.map(({ contextRef }) => contextRef)),
    ];
    const result = await runScopedStubFixture(
      { workspaceRoot, suitePath, concurrency: 1 },
      plan,
      id,
      contexts,
    );
    expect(
      result.steps.filter(({ passed, skipped }) => !passed && !skipped),
    ).toEqual([]);
    expect(
      result.steps.some(({ passed, method }) => passed && method === 'POST'),
    ).toBe(true);
  },
  20_000,
);

it('preloads nested domain details into each local HTTP stub', async () => {
  const {
    workspaceRoot: workspace,
    plan,
    document,
  } = await loadExamplePlan('column-subscription');
  const { suite } = consumeSuitePlan(plan);
  const paid = suite.flows.find(
    ({ id }) => id === 'journey-subscribe-third-party',
  )!;
  const chapter = paid.domainSeeds.at(-1)!;
  const publishing = document.entities.find(
    ({ key }) => key === 'context.publishing',
  )!;
  const contracts = await loadStubFixture(
    workspace,
    [publishing.id],
    suite.modelId,
  );
  const stubs = await startContractStubs(contracts, paid);
  try {
    const address = (path: string) => stubs.address(publishing.id, path, '');
    const headers = {
      'x-evidence-role': paid.steps.find((step) => step.ref === chapter.ref)!
        .actingRoleRef,
    };
    expect((await fetch(address(chapter.path!))).status).toBe(401);
    const response = await fetch(address(chapter.path!), { headers });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: chapter.values.id,
      _links: { self: { href: chapter.path } },
    });
    expect(
      (
        await fetch(address(chapter.path!.replace('publisher-main', 'other')), {
          headers,
        })
      ).status,
    ).toBe(404);
  } finally {
    await stubs.close();
  }
}, 15_000);
