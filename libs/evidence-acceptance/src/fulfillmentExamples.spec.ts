import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { expect, it } from 'vitest';
import {
  buildDeterministicWhatIfTriggers,
  createDomainGraph,
  createModelSession,
  createWhatIfScenario,
  evaluateScenario,
  evaluateWhatIfTrigger,
  resolveStoryTraces,
} from '@evidence-poc/evidence-model-core';
import { buildDelivery } from '@evidence-poc/evidence-api';
import { operationFor } from '@evidence-poc/evidence-api/testing';
import { evaluateRuleOnExample } from '@evidence-poc/evidence-cel';
import {
  readModelDirectory,
  readDeliverySelection,
} from '@evidence-poc/evidence-model-io';
import { projectAcceptanceTests } from './compiler/projectSuite.js';
import type { AcceptanceFlow } from './compiler/types.js';
import {
  brunoRequestPath,
  renderBruno,
} from './renderers/bruno/brunoRenderer.js';
import { readAcceptanceSuite } from './suite/io.js';

it.each([
  'column-subscription',
  'commodity-rfp',
  'freight-dispatch',
  'home-renovation',
  'performance-agreement',
  'sprint-delivery',
  'video-vip-membership',
])(
  'projects immutable evidence and ships a deployment-independent v11 suite for %s',
  async (name) => {
    const { document, snapshot, flows } = await loadExample(name);
    const graph = createDomainGraph(document);
    for (const story of document.stories) {
      const gaps = evaluateScenario(document, story.id).flatMap((step) =>
        step.gaps.map((gap) => `${step.ref}: ${gap}`),
      );
      expect(gaps).toEqual([]);
    }
    for (const flow of resolveStoryTraces(document, undefined, 'business')) {
      for (const step of flow.steps.filter(
        (s) => s.entityKind === 'fulfillment_request',
      )) {
        expect(
          createWhatIfScenario(graph, flow, step).apply().requestState,
        ).toBe('open');
        for (const trigger of buildDeterministicWhatIfTriggers(
          graph,
          flow,
          step,
        ))
          expect(
            evaluateWhatIfTrigger(graph, flow, step, trigger).breached,
          ).toBe(true);
      }
    }
    const published = await readAcceptanceSuite(
      fileURLToPath(
        new URL(
          `../../../examples/${name}/.evidence/acceptance`,
          import.meta.url,
        ),
      ),
    );
    expect(published.hypermediaFormat).toBe('hal');
    expect(published.flows).toEqual(
      flows.map((flow) => ({
        ...flow,
        steps: flow.steps.map(({ route, ...step }) => ({
          ...step,
          route: { method: route.method, path: route.path },
        })),
      })),
    );
    for (const { steps } of published.flows) {
      for (const step of steps) {
        expect(
          snapshot.contexts.find(({ id }) => id === step.contextRef)?.id,
        ).toBe(step.contextRef);
        if (step.navigation.kind === 'entry')
          expect(path.isAbsolute(step.navigation.path)).toBe(true);
      }
    }
    const entities = new Map(
      document.entities.map((entity) => [entity.id, entity]),
    );
    for (const route of snapshot.routes)
      expect(entities.get(route.entityRef)?.category).not.toBe('role');
    const publishedIds = new Set(snapshot.routes.map((route) => route.id));
    for (const flow of flows)
      for (const step of flow.steps)
        expect(publishedIds.has(step.route.id)).toBe(true);
  },
);

async function loadExample(name: string) {
  const { document, issues } = await readModelDirectory(
    fileURLToPath(
      new URL(`../../../examples/${name}/.evidence/model`, import.meta.url),
    ),
  );
  expect(issues).toEqual([]);
  const selection = readDeliverySelection(
    fileURLToPath(new URL(`../../../examples/${name}`, import.meta.url)),
  );
  const snapshot = buildDelivery(document, undefined, selection);
  expect(snapshot.diagnostics).toEqual([]);
  expect(snapshot.openapi.openapi).toBe('3.1.0');
  const { flows } = projectAcceptanceTests(
    document,
    snapshot.routes,
    undefined,
    snapshot.openapi,
  );
  const flow = (id: string) => flows.find((item) => item.id === id)!;
  const evaluate = (
    id: string,
    bindings: Record<string, unknown>,
    asOf: string,
  ) =>
    evaluateRuleOnExample(
      document,
      document.rules.find((rule) => rule.id === id)!,
      { bindings, asOf },
    );
  return { document, snapshot, flows, flow, evaluate };
}

const step = (flow: AcceptanceFlow, ref: string) =>
  flow.steps.find((item) => item.ref === ref)!;

it('signs the same renovation contract from a revised design, a standalone package or a direct agreement', async () => {
  const { document, flow } = await loadExample('home-renovation');
  const custom = flow('custom-design');
  const house = step(custom, 'custom-design#register-house');
  const brief = step(custom, 'custom-design#brief');
  expect(house.route).toMatchObject({ purpose: 'register', path: '/houses' });
  expect(house.captures[brief.parameters.houseId!]).toBe('$.id');
  const parent = document.stories.find(({ id }) => id === 'custom-design')!;
  const authoredBrief = parent.steps[0]!;
  const branch = projectAcceptanceTests(
    {
      ...document,
      stories: [
        ...document.stories,
        {
          type: 'story',
          id: 'alternative-design',
          title: '另一版设计',
          kind: 'breach_branch',
          forkedFrom: { storyId: parent.id, stepId: authoredBrief.id },
          steps: [
            {
              ...parent.steps[1]!,
              sequence: 1,
              basedOn: ['custom-design#brief'],
            },
          ],
        },
      ],
    },
    undefined,
    'alternative-design',
  ).flows[0]!;
  expect(branch.steps[0]).toMatchObject({
    ref: house.ref,
    inputs: house.inputs,
  });
  expect(branch.steps[0]!.captures[branch.steps[1]!.parameters.houseId!]).toBe(
    '$.id',
  );
  const proposals = custom.steps.filter(
    ({ route }) => route.entityRef === '60761307-7ffd-5309-b368-86b574eaf818',
  );
  expect(proposals.map(({ inputs }) => inputs.revision)).toEqual([1, 2]);
  expect(proposals[0]!.parameters.briefId).toBe(
    proposals[1]!.parameters.briefId,
  );
  const selected = step(custom, 'custom-design#sign');
  expect(selected.parameters.designId).toBe(
    Object.entries(proposals[1]!.captures).find(
      ([, path]) => path === '$.id',
    )?.[0],
  );
  expect(selected.inputs).toMatchObject({
    design_brief_id: step(custom, 'custom-design#brief').inputs.id,
    selected_offer_id: proposals[1]!.inputs.id,
  });
  expect(document.relationships).toContainEqual(
    expect.objectContaining({
      sourceRef: 'e6be410d-cc32-5ea6-9173-bde42eec7935',
      targetRef: 'cac2a808-316a-5b13-a943-8b414b06b0f9',
    }),
  );
  for (const [id, path] of [
    [
      'custom-design',
      '/houses/{houseId}/design-briefs/{briefId}/designs/{designId}/renovations',
    ],
    ['standard-package', '/packages/{packageId}/renovations'],
    ['direct-signing', '/renovations'],
  ] as const) {
    const journey = flow(id);
    const sign = step(journey, `${id}#sign`);
    expect(sign.route).toMatchObject({
      path,
      itemPath: '/renovations/{renovationId}',
    });
    expect(step(journey, `${id}#started`).assertions['$["crew_code"]']).toBe(
      'crew-07',
    );
    expect(journey.steps.at(-1)?.assertions['$["accepted_scope"]']).toBe(
      sign.inputs.work_scope,
    );
  }
});

it('records multiple distinct user stories under one backlog without publishing its collection read', async () => {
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
  expect(snapshot.openapi.paths[path]?.get).toBeUndefined();
  for (const item of items) {
    expect(item.route).toMatchObject({
      method: 'POST',
      path,
      requestRef: '87334273-f3cc-5d16-98ea-a9010014d457',
    });
    expect(item.inputs).not.toHaveProperty('backlog_id');
    expect(item.assertions['$["backlog_id"]']).toBe(backlog.inputs.id);
  }
  const stories = items.map(({ inputs, asOf }) => ({
    ...inputs,
    backlog_id: backlog.inputs.id,
    confirmed_at: asOf,
  }));
  const completed = (receipts: typeof stories) =>
    evaluate(
      'rule.backlog-completed',
      {
        request: {
          ...request.inputs,
          started_at: request.asOf,
          expired_at: request.assertions['$["expired_at"]'],
        },
        backlog: {
          ...backlog.inputs,
          request_id: request.inputs.id,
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

it('registers the publishing aggregate before crediting the originating transfer receipt', async () => {
  const { document, snapshot, flow, evaluate } = await loadExample(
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
  const paid = flow('subscribe-and-open');
  const [publisher, column, chapter] = paid.steps;
  for (const fixture of [publisher!, column!, chapter!]) {
    expect(fixture.route.purpose).toBe('register');
    expect(
      snapshot.routes.find(({ id }) => id === fixture.route.id)?.examples,
    ).toEqual([
      expect.objectContaining({ label: fixture.ref, value: fixture.inputs }),
    ]);
  }
  expect(chapter?.route.path).toBe(
    '/publishers/{publisherId}/columns/{columnId}/chapters',
  );
  expect(publisher?.captures[column!.parameters.publisherId!]).toBe('$.id');
  expect(publisher?.captures[chapter!.parameters.publisherId!]).toBe('$.id');
  expect(column?.captures[chapter!.parameters.columnId!]).toBe('$.id');
  const bruno = renderBruno({
    modelId: 'column-subscription',
    hypermediaFormat: 'hal',
    flows: [paid],
  });
  expect(bruno[brunoRequestPath(0, 2, chapter!.ref)]).toContain(
    '/publishers/{{capture_1_1_1}}/columns/{{capture_1_2_1}}/chapters',
  );
  expect(bruno[brunoRequestPath(0, 2, chapter!.ref)]).toContain(
    '201 requires a non-empty Location header',
  );
  const transfer = step(paid, 'subscribe-and-open#transfer');
  const posting = step(paid, 'subscribe-and-open#post');
  expect(transfer.route.contextRef).toBe(
    '85fe38d7-592d-58c1-b742-015d970fd273',
  );
  expect(posting.route.contextRef).toBe('3cfa87d0-ea5c-5e09-8f99-f72ccd3f5bc6');
  expect(posting.assertions).toMatchObject({
    '$["receipt_id"]': transfer.inputs.id,
    '$["paid_minor"]': 3900,
  });
  expect(posting.inputs).not.toHaveProperty('paid_minor');
  expect(paid.steps.at(-1)?.route.entityRef).toBe(
    'afbb9745-6e02-5c5f-aeee-9dde7d8063e9',
  );
  const overdue = flow('unpaid-at-deadline');
  expect(overdue.steps.at(-1)).toMatchObject({
    status: 409,
    assertions: { '$.code': 'state.conflict' },
  });
  const bill = {
    amount_due_minor: 3900,
    started_at: '2026-07-06T09:00:00Z',
    expired_at: '2026-07-07T09:00:00Z',
  };
  expect(
    evaluate('rule.payment-expired', { bill, postings: [] }, bill.expired_at),
  ).toBe(false);
  expect(
    evaluate(
      'rule.payment-expired',
      { bill, postings: [] },
      overdue.steps.at(-1)!.asOf,
    ),
  ).toBe(true);
});

it('signs commodity orders directly and from a quotation while keeping the total server-derived', async () => {
  const { document, snapshot, flow } = await loadExample('commodity-rfp');
  for (const [kind, sourceRef, targetRef] of [
    [
      'references',
      '96dffcf3-4679-57fa-b68e-fb7b80619f3d',
      '01627e19-0787-5fac-bfa8-13a251d8c045',
    ],
    [
      'references',
      'bbe6000e-09f7-5523-bd9c-5882059d572f',
      'a9bf96aa-e093-5739-9b85-a667a2946092',
    ],
    [
      'plays_role',
      '36e49d3e-6388-5e75-81b7-79a716a9d589',
      'a9bf96aa-e093-5739-9b85-a667a2946092',
    ],
    [
      'references',
      '097a0739-31bf-554a-8d62-8b3013fdd667',
      '281dcc88-8da1-5e5d-a4e1-ab5145229dd1',
    ],
    [
      'references',
      '571aa01c-46b4-5710-8171-3fc0b9dce2c3',
      '942e3e12-91ff-5c99-8a5d-9e7ca9e33d77',
    ],
  ]) {
    expect(document.relationships).toContainEqual(
      expect.objectContaining({ kind, sourceRef, targetRef }),
    );
  }
  expect(
    snapshot.openapi.paths['/dispatch-notes/{noteId}']?.get,
  ).toBeUndefined();
  expect(
    snapshot.openapi.paths['/electronic-invoices/{invoiceId}']?.get,
  ).toBeUndefined();
  expect(
    snapshot.openapi.paths['/commodity-orders/{contractId}']?.get,
  ).toBeDefined();
  for (const [id, path, total] of [
    ['direct-order', '/commodity-orders', 4500],
    [
      'order-from-quotation',
      '/inquiries/{inquiryId}/quotation/commodity-orders',
      15000,
    ],
  ] as const) {
    const order = flow(id);
    const sign = step(order, `${id}#sign`);
    expect(sign.route.path).toBe(path);
    expect(sign.route.itemPath).toBe('/commodity-orders/{contractId}');
    expect(sign.assertions['$["total_amount_minor"]']).toBe(total);
    const input = operationFor(snapshot, sign.route.id).requestBody!.content[
      'application/json'
    ]!.schema;
    expect(input.properties).not.toHaveProperty('total_amount_minor');
    expect(step(order, `${id}#reject-price-override`)).toMatchObject({
      status: 422,
      inputs: { total_amount_minor: 1 },
    });
    expect(step(order, `${id}#pay`).assertions['$["payment_proof_id"]']).toBe(
      `${id}-payment-trace`,
    );
    expect(step(order, `${id}#deliver`).assertions).toMatchObject({
      '$["delivered_quantity"]': sign.inputs.quantity,
      '$["dispatch_note_id"]': `${id}-dispatch-note`,
    });
    const issued = step(order, `${id}#issued`);
    expect(issued.actingRoleRef).toBe('942e3e12-91ff-5c99-8a5d-9e7ca9e33d77');
    expect(issued.inputs).not.toHaveProperty('invoiced_minor');
    expect(issued.assertions).toMatchObject({
      '$["invoice_number"]': `${id}-invoice`,
      '$["invoiced_minor"]': total,
    });
  }
  const quoted = flow('order-from-quotation');
  expect(
    step(quoted, 'order-from-quotation#quote').assertions[
      '$["quoted_total_minor"]'
    ],
  ).toBe(15000);
  expect(
    step(quoted, 'order-from-quotation#inquire').assertions['$["expired_at"]'],
  ).toBe('2026-07-05T09:00:00Z');
  expect(
    step(quoted, 'order-from-quotation#quote').assertions['$["expired_at"]'],
  ).toBe('2026-07-04T11:00:00Z');
});

it('branches after membership activation and refunds only the original payment during the cooling period', async () => {
  const { document, snapshot, flow, evaluate } = await loadExample(
    'video-vip-membership',
  );
  const purchase = flow('purchase-and-activate');
  const fork = flow('cooling-off-refund');
  const activation = step(purchase, `${purchase.id}#activated`);
  const prefix = purchase.steps.slice(
    0,
    purchase.steps.indexOf(activation) + 1,
  );
  expect(
    fork.steps
      .filter(({ ref }) => ref.startsWith(purchase.id + '#'))
      .map(({ ref }) => ref),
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
  const join = step(purchase, `${purchase.id}#join`);
  expect(step(purchase, `${purchase.id}#terms`).inputs).toMatchObject({
    membership_id: join.inputs.id,
    plan_code: join.inputs.plan_code,
  });
  const payment = step(fork, 'purchase-and-activate#paid');
  const nextPayment = step(purchase, `${purchase.id}#next-paid`);
  const firstBill = step(purchase, `${purchase.id}#charge`);
  for (const [bill, receipt] of [
    [firstBill, payment],
    [step(purchase, `${purchase.id}#next-charge`), nextPayment],
  ] as const) {
    expect(bill.route.contextRef).toBe('4bedbc80-0c2a-5cdd-83ba-79a773c95fbb');
    expect(receipt.route.contextRef).toBe(
      '42eeb3c9-671f-57ec-8d84-75873a4801bb',
    );
    expect(receipt.actingRoleRef).toBe('acd5f879-abfa-5b3e-a716-fd82f0f42158');
    expect(receipt.assertions['$["recharge_id"]']).toBe(bill.inputs.id);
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
            started_at: bill.asOf,
            expired_at: bill.assertions['$["expired_at"]'],
          },
          agreement: join.inputs,
        },
        receipt.asOf,
      );
    expect(posted(bill.inputs.id)).toBe(true);
    expect(posted('another-bill')).toBe(false);
  }
  expect(activation.assertions['$["active_until"]']).toBe(
    '2026-07-01T10:00:00Z',
  );
  expect(purchase.steps.at(-1)?.assertions).toMatchObject({
    '$["active_until"]': '2026-07-31T10:00:00Z',
    '$["transaction_id"]': nextPayment.assertions['$["transaction_id"]'],
    '$["paid_minor"]': nextPayment.assertions['$["paid_minor"]'],
  });
  const authorization = step(purchase, `${purchase.id}#enabled`);
  const closure = step(fork, `${fork.id}#stopped`);
  expect(closure.assertions['$["authorization_id"]']).toBe(
    authorization.inputs.id,
  );
  const authorized = (closures: unknown[]) =>
    evaluate(
      'rule.debit-authorized',
      {
        debit: {
          authorization_id: authorization.inputs.id,
          started_at: nextPayment.asOf,
        },
        authorization: {
          id: authorization.inputs.id,
          confirmed_at: authorization.asOf,
        },
        closures,
      },
      nextPayment.asOf,
    );
  expect(authorized([])).toBe(true);
  expect(
    authorized([
      { authorization_id: authorization.inputs.id, confirmed_at: closure.asOf },
    ]),
  ).toBe(false);
  expect(step(fork, 'cooling-off-refund#excess-refund')).toMatchObject({
    status: 422,
    inputs: { requested_minor: 3500 },
  });
  expect(fork.steps.at(-1)?.assertions).toMatchObject({
    '$["original_transaction_id"]': payment.assertions['$["transaction_id"]'],
    '$["refunded_minor"]': 3000,
  });
  const eligible = (
    amount: number,
    started_at: string,
    rechargeId = firstBill.inputs.id,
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
          recharge_id: firstBill.inputs.id,
        },
      },
      started_at,
    );
  expect(eligible(3000, '2026-06-08T09:00:00Z')).toBe(true);
  expect(eligible(3001, payment.asOf)).toBe(false);
  expect(eligible(3000, payment.asOf, 'other-charge')).toBe(false);
  expect(eligible(3000, '2026-06-08T09:00:01Z')).toBe(false);
});

it('carries actual unloading time through signoff, settlement and invoicing in both freight stories', async () => {
  const { document, flow, evaluate } = await loadExample('freight-dispatch');
  expect(
    document.entities.filter((entity) => entity.category === 'participant'),
  ).toHaveLength(3);
  expect(
    document.stories.find(({ id }) => id === 'late-settlement')?.forkedFrom,
  ).toMatchObject({
    storyId: 'on-time-settlement',
    stepId: 'unload',
    triggerRuleRef: 'rule.late-arrival',
  });
  for (const [id, days, net] of [
    ['on-time-settlement', 0, 85000],
    ['late-settlement', 2, 80000],
  ] as const) {
    const journey = flow(id);
    expect(step(journey, 'on-time-settlement#matched').actingRoleRef).toBe(
      'aef1158a-db1d-5eee-baea-614152695b54',
    );
    expect(step(journey, `${id}#arrived`).assertions['$["late_days"]']).toBe(
      days,
    );
    const settle = step(journey, `${id}#settle`);
    expect(settle.inputs.signoff_id).toBe(
      step(journey, `${id}#signed`).inputs.id,
    );
    expect(settle.assertions).toMatchObject({
      '$["penalty_minor"]': 85000 - net,
      '$["payable_minor"]': net,
    });
    expect(step(journey, `${id}#paid`).assertions['$["paid_minor"]']).toBe(net);
    expect(
      step(journey, `${id}#issued`).assertions['$["invoiced_minor"]'],
    ).toBe(net);
    expect(
      journey.steps
        .filter(({ status }) => status >= 400)
        .map(({ status }) => status),
    ).toEqual([422, 409]);
  }
  expect(
    evaluate(
      'rule.late-deduction',
      {
        arrival: { late_days: 40 },
        bill: { daily_penalty_minor: 2500, freight_minor: 85000 },
      },
      '2026-09-15T09:00:00Z',
    ),
  ).toBe(85000);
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
    quarter.inputs.id,
    annual.inputs.id,
  ]);
  const routes = snapshot.routes.filter(
    ({ entityRef }) => entityRef === receipt.route.entityRef,
  );
  expect(
    routes.filter(({ method }) => method === 'POST').map(({ path }) => path),
  ).toEqual([
    '/performance-agreements/{contractId}/confirmations/achievements',
  ]);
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
    quarter_confirmation_id: confirmedQuarter.inputs.id,
    annual_confirmation_id: confirmedYear.inputs.id,
  };
  for (const [target, ack, field] of [
    [quarter, confirmedQuarter, 'quarter_confirmation_id'],
    [annual, confirmedYear, 'annual_confirmation_id'],
  ] as const) {
    expect(ack.route.requestRef).toBe(target.route.entityRef);
    expect(ack.assertions['$["request_id"]']).toBe(target.inputs.id);
    expect(receipt.assertions[`$["${field}"]`]).toBe(ack.inputs.id);
    expect(receipt.inputs).not.toHaveProperty(field);
    expect(routes).not.toContainEqual(
      expect.objectContaining({
        method: 'GET',
        path: target.route.itemPath + '/achievements',
      }),
    );
    const goal = {
      ...target.inputs,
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
            id: ack.inputs.id,
            request_id: target.inputs.id,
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
    step(journey, 'credit-quarter-and-year#unreviewed-lock'),
  ).toMatchObject({
    status: 409,
    assertions: {
      '$.code': 'guard.rejected',
      '$.failedRuleRef': 'rule.review-before-lock',
    },
  });
  expect(journey.steps.at(-1)?.assertions['$["review_id"]']).toBe(
    step(journey, 'credit-quarter-and-year#reviewed').inputs.id,
  );
});

it('compiles the same authored captures through parent parameter collisions and anchored contract renames', async () => {
  const { document } = await loadExample('home-renovation');
  const custom = document.stories.find(({ id }) => id === 'custom-design')!;
  const [brief, proposal, , sign, start] = custom.steps;
  const house = brief!.pathParameters!.houseId!;
  const briefId = { stepRef: brief!.id, jsonpath: '$.id' };
  proposal!.pathParameters = { houseId: house, briefId };
  start!.pathParameters = {
    renovationId: { stepRef: sign!.id, jsonpath: '$.id' },
  };
  const session = createModelSession({ document });
  const rename = (entityId: string, key: string) =>
    session.dispatch({ operator: 'rename_entity', input: { entityId, key } })
      .document;
  const rootId = custom.fixtures![0]!.workObjectRef;
  for (const [key, parentParam, childParam] of [
    ['thing.brief', 'briefId', 'itemRfpDesignBriefId'],
    ['thing.household', 'householdId', 'briefId'],
  ] as const) {
    const renamed = rename(rootId, key);
    const story = renamed.stories.find(({ id }) => id === custom.id)!;
    expect(story.steps[1]!.pathParameters).toEqual({
      [parentParam]: house,
      [childParam]: briefId,
    });
    const projected = projectAcceptanceTests(renamed).flows.find(
      ({ id }) => id === custom.id,
    )!;
    const offer = step(projected, `${custom.id}#${proposal!.id}`);
    expect(offer.route.path).toContain(
      `{${parentParam}}/design-briefs/{${childParam}}`,
    );
    expect(
      step(projected, `${custom.id}#${brief!.id}`).captures[
        offer.parameters[childParam]!
      ],
    ).toBe('$.id');
  }
  const renamed = rename(sign!.workObjectRef, 'contract.remodel');
  expect(
    renamed.stories.find(({ id }) => id === custom.id)!.steps[4]!
      .pathParameters,
  ).toEqual({ remodelId: { stepRef: sign!.id, jsonpath: '$.id' } });
  const projected = projectAcceptanceTests(renamed).flows.find(
    ({ id }) => id === custom.id,
  )!;
  expect(step(projected, `${custom.id}#${start!.id}`).route.path).toContain(
    '/remodels/{remodelId}/',
  );
});
