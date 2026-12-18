import { expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readModelDirectory } from '@evidence/model-io';
import { evaluateScenario } from '@evidence/fulfillment';
import { buildDeliveryRoutes } from '@evidence/api';
import { readAcceptanceSuite } from '../../src/suite/io.js';
import { loadStubContracts } from '../../src/runner/stubs/loadStubContracts.js';
import { operationFor } from '@evidence/api/testing';
import { startContractStubs } from '../../src/runner/stubs/stubServer.js';
import { loadExample, step } from '../support/fulfillmentExamples.js';
import { runScopedStubFixture } from '../support/scopedStubFixture.js';

it('records multiple distinct user stories under one backlog and publishes the contextual collection', async () => {
  const { flow, snapshot, evaluate } = await loadExample('sprint-delivery');
  const journey = flow('complete-sprint-stories');
  const request = step(journey, `${journey.id}#backlog`);
  const backlog = step(journey, `${journey.id}#committed`);
  const items = journey.steps.filter(
    ({ route }) => route.entityRef === '4bd11717-b411-5def-9ecf-edaeb99ebafe',
  );
  expect(items.map(({ inputs }) => inputs.story_key)).toEqual([
    'SEARCH-12',
    'SAVE-08',
  ]);
  const path = '/sprint-plans/{contractId}/user-stories';
  expect(
    snapshot.openapi.paths[path]?.get?.responses?.['200']?.content,
  ).toHaveProperty(['application/hal+json']);
  for (const item of items) {
    expect(item.route).toMatchObject({
      method: 'POST',
      path,
      requestRef: '87334273-f3cc-5d16-98ea-a9010014d457',
    });
    expect(item.inputs).not.toHaveProperty('backlog_id');
    expect(item.assertions['$["backlog_id"]']).toBe(backlog.generatedId);
  }
  const stories = items.map(({ inputs, asOf }) => ({
    ...inputs,
    backlog_id: backlog.generatedId,
    confirmed_at: asOf,
  }));
  const completed = (receipts: typeof stories) =>
    evaluate(
      'rule.backlog-completed',
      {
        request: {
          ...request.inputs,
          id: request.generatedId,
          started_at: request.asOf,
          expired_at: request.assertions['$["expired_at"]'],
        },
        backlog: {
          ...backlog.inputs,
          id: backlog.generatedId,
          request_id: request.generatedId,
          confirmed_at: backlog.asOf,
        },
        stories: receipts,
      },
      items[1]!.asOf,
    );
  expect(completed(stories)).toBe(true);
  expect(completed([stories[0]!, stories[0]!])).toBe(false);
  expect(
    completed([stories[0]!, { ...stories[1]!, backlog_id: 'other-backlog' }]),
  ).toBe(false);
});

it('seeds the publishing aggregate before crediting the originating transfer receipt', async () => {
  const { document, flow, flows, evaluate } = await loadExample(
    'column-subscription',
  );
  expect(document.relationships).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: 'plays_role',
        sourceRef: 'a610bd19-2d1f-5054-8911-8edd4572337f',
        targetRef: '797a9303-c00e-5ed3-a409-40b147f9393f',
      }),
      expect.objectContaining({
        kind: 'references',
        sourceRef: '7b1dff83-be05-5a2d-a2a7-732b34b52992',
        targetRef: '797a9303-c00e-5ed3-a409-40b147f9393f',
      }),
    ]),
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
  expect(transfer.route.contextRef).toBe(
    '85fe38d7-592d-58c1-b742-015d970fd273',
  );
  expect(posting.route.contextRef).toBe('3cfa87d0-ea5c-5e09-8f99-f72ccd3f5bc6');
  expect(posting.assertions).toMatchObject({
    '$["receipt_id"]': transfer.generatedId,
    '$["paid_minor"]': 3900,
  });
  expect(posting.inputs).not.toHaveProperty('paid_minor');
  expect(paid.steps.at(-1)?.route.entityRef).toBe(
    'afbb9745-6e02-5c5f-aeee-9dde7d8063e9',
  );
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
      assertions: {
        '$["gross_royalty_minor"]': 2340,
        '$["advance_offset_minor"]': 1500,
        '$["net_payout_minor"]': 840,
      },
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

it('allows chapter delivery through August 14 at 09:00 UTC and finds a breach only after that instant', async () => {
  const { document, flow, evaluate } = await loadExample('column-subscription');
  const journey = flow('journey-discontinued-refund');
  const request = step(journey, 'author-contract-onboarding#request-ch1');
  const deadline = '2026-08-14T09:00:00Z';
  expect(request.assertions['$["expired_at"]']).toBe(deadline);
  const penalty = step(journey, 'author-breach-penalty#breach-penalty');
  expect(penalty.dependencies).toContain(request.ref);
  expect(
    document.stories
      .find((s) => s.id === 'author-breach-penalty')
      ?.steps.find((s) => s.id === 'breach-penalty')?.narration,
  ).toContain('8月14日09:00 UTC');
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

it('closes renewal after membership activation and refunds only the original payment during the cooling period', async () => {
  const { document, snapshot, flow, flows, evaluate } = await loadExample(
    'video-vip-membership',
  );
  const purchase = flow('purchase-and-activate');
  const renewal = flow('renew-membership');
  const refundFlow = flow('cooling-off-refund');
  expect(refundFlow.storyKind).toBe('primary');
  expect(refundFlow.parentFlowId).toBeUndefined();
  const activation = step(purchase, 'activation-core#activated');
  const prefix = purchase.steps.slice(
    0,
    purchase.steps.indexOf(activation) + 1,
  );
  expect(
    refundFlow.steps.slice(0, prefix.length).map(({ ref }) => ref),
  ).toEqual(prefix.map(({ ref }) => ref));
  expect(document.relationships).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: 'references',
        sourceRef: '9e14a0e1-fc58-5680-839b-bee1cb5ef3f8',
        targetRef: '5a519521-61de-5f6d-8198-97ac3ef6ab99',
      }),
      expect.objectContaining({
        kind: 'plays_role',
        sourceRef: '89f27bf7-47a6-595b-b50a-8ece8b1cc9ed',
        targetRef: '5a519521-61de-5f6d-8198-97ac3ef6ab99',
      }),
      expect.objectContaining({
        kind: 'references',
        sourceRef: '58ebb49b-dda6-5595-a446-ed3aeea11b78',
        targetRef: '4652a63a-89c6-5332-a361-c951013bf257',
      }),
      ...[
        'f753be58-567e-55d6-b7de-2596b50e712b',
        '685bbe02-6128-5e1d-bf7a-1ac562607671',
      ].map((sourceRef) =>
        expect.objectContaining({
          kind: 'references',
          sourceRef,
          targetRef: 'e86428e5-8084-5692-a860-5032b2d808a2',
        }),
      ),
    ]),
  );
  expect(
    snapshot.contexts.find(
      ({ id }) => id === '42eeb3c9-671f-57ec-8d84-75873a4801bb',
    )?.supplies,
  ).toContain('5a519521-61de-5f6d-8198-97ac3ef6ab99');
  expect(
    snapshot.routes.filter(
      ({ purpose, requestRef }) =>
        purpose === 'confirm' &&
        requestRef === '9e14a0e1-fc58-5680-839b-bee1cb5ef3f8',
    ),
  ).toEqual([]);
  expect(
    snapshot.limitations.some((message) =>
      message.startsWith('request.recharge '),
    ),
  ).toBe(false);
  const join = step(purchase, 'membership-agreement#join');
  expect(step(purchase, 'auto-renewal-enrollment#terms').inputs).toMatchObject({
    membership_id: join.generatedId,
    plan_code: join.inputs.plan_code,
  });
  const payment = step(
    refundFlow,
    'activation-core/@debit-proof/first-auto-debit#paid',
  );
  const nextPayment = step(
    renewal,
    'renewal-core/@debit-proof/next-auto-debit#next-paid',
  );
  const firstBill = step(purchase, 'activation-core#charge');
  for (const [bill, receipt] of [
    [firstBill, payment],
    [step(renewal, 'renewal-core#next-charge'), nextPayment],
  ] as const) {
    expect(bill.route.contextRef).toBe('4bedbc80-0c2a-5cdd-83ba-79a773c95fbb');
    expect(receipt.route.contextRef).toBe(
      '42eeb3c9-671f-57ec-8d84-75873a4801bb',
    );
    expect(receipt.actingRoleRef).toBe('acd5f879-abfa-5b3e-a716-fd82f0f42158');
    expect(receipt.assertions['$["recharge_id"]']).toBe(bill.generatedId);
    const posted = (recharge_id: unknown) =>
      evaluate(
        'rule.fee-completed',
        {
          payment: {
            ...receipt.inputs,
            paid_minor: receipt.assertions['$["paid_minor"]'],
            recharge_id,
            confirmed_at: receipt.asOf,
          },
          bill: {
            ...bill.inputs,
            id: bill.generatedId,
            started_at: bill.asOf,
            expired_at: bill.assertions['$["expired_at"]'],
          },
          agreement: join.inputs,
        },
        receipt.asOf,
      );
    expect(posted(bill.generatedId)).toBe(true);
    expect(posted('another-bill')).toBe(false);
  }
  expect(activation.assertions['$["active_until"]']).toBe(
    '2026-07-01T10:00:00Z',
  );
  expect(
    renewal.steps.findLast(({ route }) => route.method === 'POST')?.assertions,
  ).toMatchObject({
    '$["active_until"]': '2026-07-31T10:00:00Z',
    '$["transaction_id"]': nextPayment.assertions['$["transaction_id"]'],
    '$["paid_minor"]': nextPayment.assertions['$["paid_minor"]'],
  });
  const authorization = step(purchase, 'auto-renewal-enrollment#enabled');
  const closure = step(refundFlow, 'stop-auto-renewal#stopped');
  expect(closure.assertions['$["authorization_id"]']).toBe(
    authorization.generatedId,
  );
  const authorized = (closures: unknown[]) =>
    evaluate(
      'rule.debit-authorized',
      {
        debit: {
          authorization_id: authorization.generatedId,
          started_at: nextPayment.asOf,
        },
        authorization: {
          id: authorization.generatedId,
          confirmed_at: authorization.asOf,
        },
        closures,
      },
      nextPayment.asOf,
    );
  expect(authorized([])).toBe(true);
  expect(
    authorized([
      {
        authorization_id: authorization.generatedId,
        confirmed_at: closure.asOf,
      },
    ]),
  ).toBe(false);
  expect(
    flow('rule__rule.refund-eligible__excess-refund').steps.at(-1),
  ).toMatchObject({
    status: 422,
    inputs: { requested_minor: 3500 },
    assertions: { '$.failedRuleRef': 'rule.refund-eligible' },
  });
  expect(
    flows
      .find(
        ({ derivation }) =>
          derivation?.rule === 'capability.error' &&
          derivation.distinguishingKey.endsWith('.CHANNEL_TIMEOUT'),
      )
      ?.steps.at(-1),
  ).toMatchObject({
    status: 503,
    assertions: { '$.capabilityRef.errorCode': 'CHANNEL_TIMEOUT' },
  });
  expect(
    refundFlow.steps.findLast(({ route }) => route.method === 'POST')
      ?.assertions,
  ).toMatchObject({
    '$["original_transaction_id"]': payment.assertions['$["transaction_id"]'],
    '$["refunded_minor"]': 3000,
  });
  const eligible = (
    amount: number,
    started_at: string,
    rechargeId = firstBill.generatedId,
  ) =>
    evaluate(
      'rule.refund-eligible',
      {
        request: {
          requested_minor: amount,
          recharge_id: rechargeId,
          started_at,
          expired_at: '2026-06-08T09:00:00Z',
        },
        payment: {
          paid_minor: 3000,
          confirmed_at: payment.asOf,
          recharge_id: firstBill.generatedId,
        },
      },
      started_at,
    );
  expect(eligible(3000, '2026-06-08T09:00:00Z')).toBe(true);
  expect(eligible(3001, payment.asOf)).toBe(false);
  expect(eligible(3000, payment.asOf, 'other-charge')).toBe(false);
  expect(eligible(3000, '2026-06-08T09:00:01Z')).toBe(false);
});

it('aggregates distinct outcomes per target and locks the quarter with its own review receipt', async () => {
  const { document, snapshot, flow, evaluate } = await loadExample(
    'performance-agreement',
  );
  const journey = flow('credit-quarter-and-year');
  const receipts = journey.steps.filter(
    ({ route }) => route.entityRef === '9c9ffc88-9178-535c-8a57-455e218ad34b',
  );
  expect(receipts).toHaveLength(1);
  const receipt = receipts[0]!;
  const quarter = step(journey, 'credit-quarter-and-year#quarter');
  const annual = step(journey, 'credit-quarter-and-year#annual');
  expect(receipt.inputs.request_ids).toEqual([
    quarter.generatedId,
    annual.generatedId,
  ]);
  const routes = snapshot.routes.filter(
    ({ entityRef }) => entityRef === receipt.route.entityRef,
  );
  expect(
    routes.filter(({ method }) => method === 'POST').map(({ path }) => path),
  ).toEqual([
    '/performance-agreements/{contractId}/confirmations/achievements',
  ]);
  expect(receipt.route.itemPath).toBe('/achievements/{achievementId}');
  expect(routes).toContainEqual(
    expect.objectContaining({
      method: 'GET',
      path: receipt.route.itemPath,
      responseShape: 'item',
    }),
  );
  const schema = operationFor(snapshot, receipt.route.id).requestBody!.content[
    'application/json'
  ]!.schema;
  expect(schema.required).toContain('request_ids');
  expect(schema.properties!.request_ids).toMatchObject({
    type: 'array',
    uniqueItems: true,
  });
  const confirmedQuarter = step(journey, `${journey.id}#quarter-confirmed`);
  const confirmedYear = step(journey, `${journey.id}#annual-confirmed`);
  expect(
    document.relationships
      .filter(
        ({ sourceRef }) => sourceRef === '9c9ffc88-9178-535c-8a57-455e218ad34b',
      )
      .map(({ targetRef }) => targetRef)
      .sort(),
  ).toEqual([
    '60166131-ac92-54a2-a968-47d514c7fdd8',
    'fed64d3b-b48c-5e9c-8b95-7383e0981360',
  ]);
  const fact = {
    ...receipt.inputs,
    confirmed_at: receipt.asOf,
    quarter_confirmation_id: confirmedQuarter.generatedId,
    annual_confirmation_id: confirmedYear.generatedId,
  };
  for (const [target, ack, field] of [
    [quarter, confirmedQuarter, 'quarter_confirmation_id'],
    [annual, confirmedYear, 'annual_confirmation_id'],
  ] as const) {
    expect(ack.route.requestRef).toBe(target.route.entityRef);
    expect(ack.assertions['$["request_id"]']).toBe(target.generatedId);
    expect(receipt.assertions[`$["${field}"]`]).toBe(ack.generatedId);
    expect(receipt.inputs).not.toHaveProperty(field);
    expect(routes).not.toContainEqual(
      expect.objectContaining({
        method: 'GET',
        path: target.route.itemPath + '/achievements',
      }),
    );
    const goal = {
      ...target.inputs,
      id: target.generatedId,
      required_count: 2,
      started_at: target.asOf,
      expired_at: target.assertions['$["expired_at"]'],
    };
    const completed = (other: Record<string, unknown>) =>
      evaluate(
        `rule.${document.entities.find(({ id }) => id === target.route.entityRef)!.key}-completed`,
        {
          goal,
          confirmed: {
            id: ack.generatedId,
            request_id: target.generatedId,
            confirmed_at: ack.asOf,
          },
          receipts: [fact, { ...fact, ...other }],
        },
        receipt.asOf,
      );
    expect(completed({ outcome_id: 'second-handover' })).toBe(true);
    expect(completed({})).toBe(false);
    expect(
      completed({ outcome_id: 'wrong-confirmation', [field]: 'other' }),
    ).toBe(false);
    expect(
      completed({ outcome_id: 'different-goal', request_ids: ['other'] }),
    ).toBe(false);
  }
  expect(
    flow('rule__rule.review-before-lock__unreviewed-lock').steps.at(-1),
  ).toMatchObject({
    status: 409,
    assertions: {
      '$.code': 'guard.rejected',
      '$.failedRuleRef': 'rule.review-before-lock',
    },
  });
  expect(
    journey.steps.findLast(({ route }) => route.method === 'POST')?.assertions[
      '$["review_id"]'
    ],
  ).toBe(step(journey, 'credit-quarter-and-year#reviewed').generatedId);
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
    const workspaceRoot = fileURLToPath(
      new URL('../../../../examples/column-subscription', import.meta.url),
    );
    const suitePath = path.join(workspaceRoot, '.evidence/acceptance');
    const suite = await readAcceptanceSuite(suitePath);
    const flow = suite.flows.find((candidate) => candidate.id === id)!;
    const contexts = [
      ...new Set(flow.steps.map(({ contextRef }) => contextRef)),
    ];
    const result = await runScopedStubFixture(
      { workspaceRoot, suitePath, concurrency: 1 },
      suite,
      flow,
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
  const workspace = fileURLToPath(
    new URL('../../../../examples/column-subscription', import.meta.url),
  );
  const [suite, { document }] = await Promise.all([
    readAcceptanceSuite(path.join(workspace, '.evidence/acceptance')),
    readModelDirectory(path.join(workspace, '.evidence/model')),
  ]);
  const paid = suite.flows.find(
    ({ id }) => id === 'journey-subscribe-third-party',
  )!;
  const chapter = paid.domainSeeds.at(-1)!;
  const publishing = document.entities.find(
    ({ key }) => key === 'context.publishing',
  )!;
  const contracts = await loadStubContracts(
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
