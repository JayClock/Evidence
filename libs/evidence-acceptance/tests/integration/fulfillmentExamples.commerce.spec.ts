import { expect, it } from 'vitest';
import path from 'node:path';
import { operationFor } from '@evidence/api/testing';
import { evaluateScenario } from '@evidence/fulfillment';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import { loadStubContracts } from '../../src/runner/stubs/loadStubContracts.js';
import { startContractStubs } from '../../src/runner/stubs/stubServer.js';
import { readAcceptanceSuite } from '../../src/suite/io.js';
import { runScopedStubFixture } from '../support/scopedStubFixture.js';

import {
  exampleRoot,
  loadExample,
  step,
} from '../support/fulfillmentExamples.js';

const renovation = exampleRoot('home-renovation');

it('signs the same renovation contract from a revised design, a standalone package or a direct agreement', async () => {
  const { document, snapshot, flow } = await loadExample('home-renovation');
  const custom = flow('custom-design');
  const [house] = custom.domainSeeds;
  const brief = step(custom, 'custom-design-custom-design-bidding#brief');
  expect(house).toMatchObject({
    ref: 'custom-design-custom-design-bidding#register-house',
    path: '/houses/house-18',
    values: { id: 'house-18' },
  });
  expect(custom.steps[0]).toMatchObject({
    stepKind: 'domain_read',
    ref: house!.ref,
  });
  expect(custom.steps[1]).toBe(brief);
  expect(brief.route).toMatchObject({
    path: '/houses/{houseId}/design-briefs',
    itemPath: '/design-briefs/{briefId}',
  });
  expect(custom.steps[0]!.captures[brief.parameters.houseId!]).toBe('$.id');
  expect(
    snapshot.routes.find(({ path }) => path === '/houses/{houseId}'),
  ).toMatchObject({
    method: 'GET',
    exposure: 'internal',
    allowedPartyRoleRefs: [],
  });
  expect(snapshot.openapi.paths['/houses']?.post).toBeUndefined();
  const parent = document.stories.find(
    ({ id }) => id === 'custom-design-custom-design-bidding',
  )!;
  const authoredBrief = parent.steps[0]!;
  const alternative = projectAcceptanceTests(
    {
      ...document,
      stories: [
        ...document.stories,
        {
          type: 'story',
          id: 'alternative-design',
          title: '另一版设计',
          kind: 'primary',
          primaryContextRef: parent.primaryContextRef,
          prerequisites: [{ storyId: parent.id, stepId: authoredBrief.id }],
          steps: [
            {
              ...parent.steps[1]!,
              sequence: 1,
              basedOn: ['custom-design-custom-design-bidding#brief'],
            },
          ],
        },
      ],
    },
    undefined,
    'alternative-design',
  ).flows[0]!;
  expect(alternative.domainSeeds).toEqual(custom.domainSeeds);
  expect(alternative.steps[1]!.ref).toBe(brief.ref);
  const proposals = custom.steps.filter(
    ({ route }) =>
      route.purpose === 'propose' &&
      route.entityRef === '60761307-7ffd-5309-b368-86b574eaf818',
  );
  expect(proposals.map(({ inputs }) => inputs.revision)).toEqual([1, 2]);
  expect(proposals[0]!.route.path).toBe('/design-briefs/{briefId}/designs');
  expect(proposals[0]!.parameters).not.toHaveProperty('houseId');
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
    design_brief_id: step(custom, 'custom-design-custom-design-bidding#brief')
      .generatedId,
    selected_offer_id: proposals[1]!.generatedId,
  });
  expect(document.relationships).toContainEqual(
    expect.objectContaining({
      sourceRef: '60761307-7ffd-5309-b368-86b574eaf818',
      targetRef: 'cac2a808-316a-5b13-a943-8b414b06b0f9',
    }),
  );
  for (const [id, path] of [
    ['custom-design', '/designs/{designId}/renovations'],
    ['standard-package', '/packages/{packageId}/renovations'],
    ['direct-signing', '/renovations'],
  ] as const) {
    const journey = flow(id);
    const sign = step(journey, `${id}#sign`);
    expect(sign.route).toMatchObject({
      path,
      itemPath: '/renovations/{contractId}',
    });
    expect(step(journey, `${id}#started`).assertions['$["crew_code"]']).toBe(
      'crew-07',
    );
    expect(
      journey.steps.findLast(({ route }) => route.method === 'POST')
        ?.assertions['$["accepted_scope"]'],
    ).toBe(sign.inputs.work_scope);
  }
  expect(
    snapshot.contexts.find(({ id }) => id === selected.contextRef)
      ?.routePrefixes,
  ).toEqual(['/design-briefs', '/designs', '/houses']);
  expect(
    snapshot.contexts.find(
      ({ id }) =>
        id ===
        step(flow('standard-package'), 'standard-package#sign').contextRef,
    )?.routePrefixes,
  ).toEqual(['/packages']);
  expect(
    snapshot.contexts.find(
      ({ id }) =>
        id === step(flow('direct-signing'), 'direct-signing#sign').contextRef,
    )?.routePrefixes,
  ).toEqual([
    '/handover-confirmations',
    '/handover-requests',
    '/renovations',
    '/start-work-confirmations',
    '/start-work-requests',
  ]);
});

it('signs commodity orders directly and from a quotation while keeping the total server-derived', async () => {
  const { document, snapshot, flow, flows } =
    await loadExample('commodity-rfp');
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
    const forbidden = flows.find(
      ({ derivation, steps }) =>
        derivation?.rule === 'input.forbidden_field' &&
        steps.at(-1)?.route.id === sign.route.id &&
        Object.hasOwn(steps.at(-1)?.inputs ?? {}, 'total_amount_minor'),
    );
    expect(forbidden?.steps.at(-1)).toMatchObject({
      status: 422,
      inputs: { total_amount_minor: expect.anything() },
    });
    if (id === 'order-from-quotation') {
      expect(sign.inputs).toEqual({});
      expect(
        flows.some(
          ({ derivation, steps }) =>
            derivation?.rule === 'input.forbidden_field' &&
            steps.at(-1)?.route.id === sign.route.id &&
            steps.at(-1)?.inputs.unit_price_minor === 1,
        ),
      ).toBe(true);
    } else
      expect(sign.inputs).toMatchObject({
        sku: expect.any(String),
        quantity: expect.any(Number),
        unit_price_minor: expect.any(Number),
      });
    expect(step(order, `${id}#pay`).assertions['$["payment_proof_id"]']).toBe(
      `${id}-payment-trace`,
    );
    expect(step(order, `${id}#deliver`).assertions).toMatchObject({
      '$["delivered_quantity"]': sign.assertions['$["quantity"]'],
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
    step(quoted, 'order-from-quotation-procurement-negotiation#quote')
      .assertions['$["quoted_total_minor"]'],
  ).toBe(15000);
  expect(
    step(quoted, 'order-from-quotation-procurement-negotiation#inquire')
      .assertions['$["expired_at"]'],
  ).toBe('2026-07-05T09:00:00Z');
  expect(
    step(quoted, 'order-from-quotation-procurement-negotiation#quote')
      .assertions['$["expired_at"]'],
  ).toBe('2026-07-04T11:00:00Z');
});

it('carries actual unloading time through signoff, settlement and invoicing in both freight stories', async () => {
  const { document, flow, flows, evaluate } =
    await loadExample('freight-dispatch');
  expect(
    document.entities.filter((entity) => entity.category === 'participant'),
  ).toHaveLength(3);
  expect(
    document.stories.find(({ id }) => id === 'late-waybill-fulfillment')
      ?.forkedFrom,
  ).toMatchObject({
    storyId: 'waybill-fulfillment',
    stepId: 'unload',
    triggerRuleRef: 'rule.late-arrival',
  });
  for (const [id, upstream, days, net] of [
    ['on-time-settlement', 'waybill-fulfillment', 0, 85000],
    ['late-settlement', 'late-waybill-fulfillment', 2, 80000],
  ] as const) {
    const journey = flow(id);
    expect(step(journey, 'waybill-fulfillment#matched').actingRoleRef).toBe(
      'aef1158a-db1d-5eee-baea-614152695b54',
    );
    expect(
      step(journey, `${upstream}#arrived`).assertions['$["late_days"]'],
    ).toBe(days);
    const settle = step(journey, `${id}#settle`);
    expect(settle.inputs.signoff_id).toBe(
      step(journey, `${upstream}#signed`).generatedId,
    );
    expect(settle.assertions).toMatchObject({
      '$["penalty_minor"]': 85000 - net,
      '$["payable_minor"]': net,
    });
    expect(step(journey, `${id}#paid`).assertions['$["paid_minor"]']).toBe(net);
    expect(
      step(journey, `${id}#issued`).assertions['$["invoiced_minor"]'],
    ).toBe(net);
    expect(journey.steps.every(({ status }) => status < 400)).toBe(true);
  }
  for (const [rule, target, status] of [
    ['input.forbidden_field', 'paid', 422],
    ['state.duplicate_singleton', 'issued', 409],
  ] as const) {
    const routeId = step(
      flow('on-time-settlement'),
      `on-time-settlement#${target}`,
    ).route.id;
    expect(
      flows
        .find(
          ({ derivation, steps }) =>
            derivation?.rule === rule && steps.at(-1)?.route.id === routeId,
        )
        ?.steps.at(-1)?.status,
    ).toBe(status);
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

it('executes the first anchored business request with a preflight response capture', async () => {
  const { document, snapshot, flow } = await loadExample('home-renovation');
  const custom = flow('custom-design');
  const [house] = custom.domainSeeds;
  const domainRead = snapshot.routes.find(
    ({ id }) => id === `route.read.${house!.entityRef}`,
  )!;
  const [preflight, brief] = custom.steps;
  const contracts = await loadStubContracts(
    renovation,
    [...new Set([domainRead.contextRef, brief!.contextRef])],
    document.manifest.id,
  );
  const stubs = await startContractStubs(contracts, custom);
  try {
    const response = await fetch(
      stubs.address(domainRead.contextRef, house!.path!, ''),
      { headers: { 'x-evidence-role': preflight!.actingRoleRef } },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: 'house-18',
      _links: { self: { href: '/houses/house-18' } },
    });
    const created = await fetch(
      stubs.address(brief!.contextRef, '/houses/house-18/design-briefs', ''),
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-evidence-role': brief!.actingRoleRef,
          'x-evidence-step': brief!.ref,
        },
        body: JSON.stringify(brief!.inputs),
      },
    );
    expect(created.headers.get('location')).toBe(
      '/design-briefs/custom-design-brief',
    );
  } finally {
    await stubs.close();
  }
});

it('runs all renovation stories against the published HTTP contracts', async () => {
  const { document, flows, snapshot } = await loadExample('home-renovation');
  const suitePath = path.join(renovation, '.evidence/acceptance');
  const suite = await readAcceptanceSuite(suitePath);
  const contextIds = [
    ...new Set(snapshot.routes.map(({ contextRef }) => contextRef)),
  ];
  for (const flow of flows.filter(({ origin }) => origin === 'authored')) {
    const scenario = evaluateScenario(document, flow.id);
    for (const [stepId, ruleRef] of [
      ['started', 'rule.start-work-completed'],
      ['accepted', 'rule.handover-completed'],
    ]) {
      const result = scenario.find(({ ref }) => ref === `${flow.id}#${stepId}`);
      if (
        !document.stories
          .find(({ id }) => id === flow.id)
          ?.steps.some(({ id }) => id === stepId)
      )
        continue;
      expect(result?.rules).toContainEqual(
        expect.objectContaining({ ruleRef, value: true }),
      );
    }
    const { steps: results } = await runScopedStubFixture(
      { workspaceRoot: renovation, suitePath },
      suite,
      flow,
      contextIds,
    );
    expect(results.filter(({ passed }) => !passed)).toEqual([]);
  }
}, 60_000);
