import { resolve } from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import {
  buildAcceptancePlan,
  projectAcceptanceTests,
  projectCompiledExample,
  openApiResponseDigests,
  readCompiledAcceptancePlan,
  type AcceptancePlan,
} from '@evidence/acceptance-compiler';
import {
  buildDeliveryWithExamples,
  synthesizeReadStories,
  type DeliveryContract,
} from '@evidence/api';
import { digestOf } from '@evidence/model-core';
import {
  readModelRoot,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
} from '@evidence/model-io';
import {
  projectDevelopmentScenarios,
  type DevelopmentScenarios,
} from './developmentScenarios.js';
import { projectDeliverables } from './renderDeliverables.js';

async function inputs(fixture: 'commodity-rfp' | 'multi-channel-retail') {
  const root = resolve(
    import.meta.dirname,
    '../../evidence-model-core/tests/fixtures/regression',
    fixture,
  );
  const { document, issues } = await readModelRoot(
    resolve(root, '.evidence/model'),
  );
  expect(issues).toEqual([]);
  document.readStories = synthesizeReadStories(document);
  const { contract, compiledAcceptance } = await projectDeliverables(document, {
    effectiveConfig: resolveWorkspaceConfig(readWorkspaceConfig(root)),
    openapi: true,
    tests: true,
  });
  const { plan } = readCompiledAcceptancePlan(compiledAcceptance!);
  // Projection must work across the published JSON boundary.
  return JSON.parse(JSON.stringify({ contract, plan })) as {
    contract: DeliveryContract;
    plan: AcceptancePlan;
  };
}

let plan: AcceptancePlan;
let contract: DeliveryContract;
let scenarios: DevelopmentScenarios;
beforeAll(async () => {
  ({ plan, contract } = await inputs('commodity-rfp'));
  scenarios = projectDevelopmentScenarios(contract, plan);
});

function flow(id: string) {
  const result = scenarios.data.flows.find(({ flowId }) => flowId === id);
  if (!result) {
    throw new Error(
      JSON.stringify(
        scenarios.data.unsupported.filter(({ flowId }) => flowId === id),
      ),
    );
  }
  return result;
}

it('publishes a complete buyer representation and binds seller discovery to the same order', () => {
  const [sign, discover, bill] = flow('direct-order').steps;
  const path = '/commodity-orders/direct-order-sign';
  expect(sign).toMatchObject({
    occurrenceId: 'direct-order#sign',
    operationId: 'signContractCommodityOrder',
    asOf: '2026-07-05T12:00:00Z',
    actorSlot: 'primary',
    origin: { storyId: 'direct-order', stepRef: 'sign' },
    ruleRefs: ['rule.order-total'],
    request: {
      method: 'POST',
      path: '/commodity-orders',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': expect.any(String),
      },
    },
    response: {
      status: 201,
      headers: { Location: path, 'Content-Type': 'application/hal+json' },
      body: {
        id: 'direct-order-sign',
        signed_at: '2026-07-05T12:00:00Z',
        sku: 'cotton-01',
        quantity: 3,
        unit_price_minor: 1500,
        total_amount_minor: 4500,
        _links: {
          self: { href: path },
          'ev:request-delivery': { href: `${path}/delivery` },
          'ev:request-invoice': { href: `${path}/invoice` },
        },
      },
    },
  });
  expect(sign.request.body).toEqual({
    sku: 'cotton-01',
    quantity: 3,
    unit_price_minor: 1500,
  });
  expect(sign.response.body).not.toHaveProperty([
    '_links',
    'ev:request-payment',
  ]);
  expect(sign.obligationRefs).toContain(
    'direct-order/direct-order%23sign/json-equal/%24%5B%22total_amount_minor%22%5D',
  );
  expect(Object.values(sign.captures)).toContain('direct-order-sign');
  expect(sign.readbacks).toMatchObject([
    {
      roleRef: sign.roleRef,
      request: { method: 'GET', path },
      response: {
        status: 200,
        headers: { ETag: expect.any(String) },
        body: sign.response.body,
      },
    },
  ]);
  expect(discover.roleRef).not.toBe(sign.roleRef);
  expect(discover.request).toMatchObject({ method: 'GET', path });
  expect(discover.response.body).toMatchObject({
    id: 'direct-order-sign',
    total_amount_minor: 4500,
    _links: { 'ev:request-payment': { href: bill.request.path } },
  });
  expect(discover.response.body).not.toHaveProperty([
    '_links',
    'ev:request-invoice',
  ]);
  expect(bill.request.path).toBe(`${path}/payment`);
});

it('keeps quotation provenance, prerequisites, links and calculated amounts separate', () => {
  const quoted = flow('order-from-quotation');
  const [inquire, discovery, quote, offer, sign] = quoted.steps;
  expect(quoted.dependsOnFlows).toContain(
    'order-from-quotation-procurement-negotiation',
  );
  expect(discovery.request.path).toEqual(inquire.response.headers.Location);
  expect(quote.request.path).toBe(
    '/inquiries/order-from-quotation-inquire/quotation',
  );
  expect(offer.request.path).toEqual(quote.response.headers.Location);
  expect(offer.response.body).toMatchObject({
    quoted_total_minor: 15000,
    _links: { 'ev:sign-commodity-order': { href: sign.request.path } },
  });
  expect(sign.request.path).toBe(`${quote.request.path}/commodity-orders`);
  expect(sign.response.body).toMatchObject({
    id: 'order-from-quotation-sign',
    quantity: 12,
    unit_price_minor: 1250,
    total_amount_minor: 15000,
    _links: { 'ev:proposal': { href: offer.request.path } },
  });
  expect(sign.response.headers.Location).toBe(
    '/commodity-orders/order-from-quotation-sign',
  );
  const source = flow(quoted.dependsOnFlows[0]).steps[0];
  expect(source.occurrenceId).toBe(inquire.occurrenceId);
  expect(source.obligationRefs).not.toEqual(inquire.obligationRefs);
  expect(
    inquire.obligationRefs.every((id) => id.startsWith(`${quoted.flowId}/`)),
  ).toBe(true);
});

it('keeps declared malformed input and duplicate singleton probes without side effects', () => {
  const forbidden = flow(
    'direct-order__neg__sign__input-forbidden-field-total_amount_minor',
  );
  expect(forbidden.steps).toHaveLength(1);
  const [reject] = forbidden.steps;
  expect(reject.request.body).toHaveProperty(
    'total_amount_minor',
    'forged-value',
  );
  expect(reject.response).toMatchObject({
    status: 422,
    headers: { 'Content-Type': 'application/problem+json' },
    body: {
      code: 'input.forbiddenField',
      status: 422,
      instance: '/commodity-orders',
      errors: [
        { code: 'input.forbiddenField', pointer: '/total_amount_minor' },
      ],
    },
  });
  expect(reject.response.headers).not.toHaveProperty('Location');
  expect(reject.readbacks).toBeUndefined();
  const duplicate = flow('direct-order__neg__bill__state-duplicate-singleton');
  const [bill, conflict] = duplicate.steps.slice(-2);
  expect(bill.response.status).toBe(201);
  expect(conflict.request).toEqual(bill.request);
  expect(conflict.response).toMatchObject({
    status: 409,
    body: { code: 'state.conflict' },
  });
  expect(conflict.readbacks).toBeUndefined();
  expect(bill.readbacks?.[0].response.body).toMatchObject({
    id: 'direct-order-bill',
  });
});

it('projects a collection and later detail from the executed prefix, including changed state', () => {
  const reader = scenarios.data.flows.find(({ flowId }) =>
    flowId.startsWith('read.context-commodity-order-'),
  )!;
  const list = reader.steps.find(
    ({ request }) =>
      request.method === 'GET' && request.path === '/commodity-orders',
  )!;
  expect(list.response.body).toMatchObject({
    nextCursor: null,
    _embedded: {
      'ev:commodity-orders': [
        { id: 'direct-order-sign', total_amount_minor: 4500 },
      ],
    },
    _links: { first: { href: '/commodity-orders?limit=20' } },
  });
  const completed = reader.steps.findLast(
    ({ request }) => request.path === '/delivery-requests/direct-order-ship',
  )!;
  expect(completed.response.body).toMatchObject({
    id: 'direct-order-ship',
    requestState: 'completed',
  });
});

it('binds two-request obligations to the specific signed order and representation', () => {
  function probe(rule: string) {
    const source = plan.data.flows.find(
      ({ derivation }) =>
        derivation?.sourceFlowId === 'direct-order' &&
        derivation.sourceStepRef === 'direct-order#sign' &&
        derivation.rule === rule,
    )!;
    return flow(source.id).steps.at(-1)!;
  }
  const retry = probe('idempotency.replay');
  expect(retry.initial?.response).toEqual(retry.response);
  expect(retry.response.body).toMatchObject({
    id: 'direct-order-sign',
    total_amount_minor: 4500,
  });
  const conflict = probe('idempotency.conflict');
  expect(conflict.initial?.response.status).toBe(201);
  expect(conflict.request.body).not.toEqual(conflict.initial?.request.body);
  expect(conflict.request.headers['Idempotency-Key']).toBe(
    conflict.initial?.request.headers['Idempotency-Key'],
  );
  expect(conflict.response).toMatchObject({
    status: 422,
    body: { code: 'idempotency.conflict' },
  });
  const conditional = probe('cache.conditional_get');
  const tag = conditional.initial!.response.headers.ETag;
  expect(tag).toBeTruthy();
  expect(conditional.initial?.response.body).toMatchObject({
    id: 'direct-order-sign',
    total_amount_minor: 4500,
  });
  expect(conditional.request.headers['If-None-Match']).toBe(tag);
  expect(conditional.response).toMatchObject({
    status: 304,
    headers: { ETag: tag },
  });
  expect(conditional.response).not.toHaveProperty('body');
});

it('reports the exact non-replayable occurrence and never publishes a partial sequence', () => {
  const race = scenarios.data.unsupported.find(({ flowId }) =>
    flowId.includes('concurrency-singleton-race'),
  )!;
  expect(race).toMatchObject({
    reason: expect.stringMatching(/concurrent/i),
    origin: { storyId: expect.any(String) },
  });
  expect(
    scenarios.data.flows.some(({ flowId }) => flowId === race.flowId),
  ).toBe(false);
  expect(JSON.stringify(projectDevelopmentScenarios(contract, plan))).toBe(
    JSON.stringify(scenarios),
  );
});

it('rejects contradictory totals, positive request schema mismatches and cross-release response bindings', () => {
  const sign = plan.data.flows.find(({ id }) => id === 'direct-order')!
    .steps[0];
  const fact = plan.data.examples[sign.exampleRef!];
  const damaged = structuredClone(plan);
  const wrong = { ...fact, value: { ...fact.value, total_amount_minor: 4499 } };
  const replacement = digestOf(wrong);
  damaged.data.examples[replacement] = wrong;
  delete damaged.data.examples[sign.exampleRef!];
  for (const { steps } of damaged.data.flows)
    for (const step of steps)
      if (step.exampleRef === sign.exampleRef) step.exampleRef = replacement;
  expect(() => projectDevelopmentScenarios(contract, damaged)).toThrow(
    /assertion|contradicts/i,
  );
  const invalid = structuredClone(contract);
  const post = invalid.paths['/commodity-orders'].post!;
  post.requestBody = {
    required: true,
    content: {
      'application/json': {
        schema: { type: 'object', required: ['forbidden'] },
      },
    },
  };
  expect(() => projectDevelopmentScenarios(invalid, plan)).toThrow(
    /request body/,
  );
  const mismatch = structuredClone(contract);
  delete mismatch.paths['/commodity-orders'].post!.responses!['201'];
  expect(() => projectDevelopmentScenarios(mismatch, plan)).toThrow(/binding/i);
});

it('validates each response against its operation even when the release bindings agree', () => {
  const invalid = structuredClone(contract);
  const response = invalid.paths['/commodity-orders'].post!.responses!['201'];
  if ('$ref' in response)
    throw new Error('Expected an inline creation response');
  response.content!['application/hal+json'].schema = {
    type: 'object',
    properties: { total_amount_minor: { const: 4499 } },
  };
  const rebound = {
    ...plan,
    data: {
      ...plan.data,
      openApiResponses: openApiResponseDigests(invalid, plan.data.flows),
    },
  };
  expect(() => projectDevelopmentScenarios(invalid, rebound)).toThrow(
    /response 201 violates OpenAPI/,
  );
});

it('does not recover missing role-specific HAL templates from unrelated operations', () => {
  const missing = structuredClone(contract);
  const response = missing.paths['/commodity-orders'].post!.responses!['201'];
  if ('$ref' in response)
    throw new Error('Expected an inline creation response');
  delete response.content!['application/hal+json'].examples;
  const { data } = projectDevelopmentScenarios(missing, plan);
  expect(data.unsupported).toContainEqual(
    expect.objectContaining({
      flowId: 'direct-order',
      occurrenceId: 'direct-order#sign',
      reason: expect.stringMatching(/template/),
    }),
  );
  expect(
    data.flows.some(({ flowId }) => flowId === 'order-from-quotation'),
  ).toBe(true);
});

it('rejects sensitive or machine-local seed data without echoing the value', () => {
  const samples: Record<string, string>[] = [
    { access_token: 'nonportable' },
    { file: '/Users/nonportable/data' },
  ];
  for (const values of samples) {
    const seed = {
      ref: 'independent',
      entityRef: 'fixture',
      path: null,
      values,
      dependsOn: [],
      captures: {},
    };
    const seeded = structuredClone(plan);
    seeded.data.flows[0].domainSeeds.push(seed);
    expect(() => projectDevelopmentScenarios(contract, seeded)).toThrow(
      /^Unsafe development data: (?:credential field|credential or local file path)$/,
    );
  }
});

it('binds preflight identities and reads to the flow’s own domain seeds', async () => {
  const retail = await inputs('multi-channel-retail');
  const projection = projectDevelopmentScenarios(retail.contract, retail.plan);
  const cart = projection.data.flows.find(
    ({ flowId }) => flowId === 'cart-checkout-online',
  );
  expect(
    cart,
    JSON.stringify(
      projection.data.unsupported.filter(
        ({ flowId }) => flowId === 'cart-checkout-online',
      ),
    ),
  ).toBeDefined();
  const tea = cart!.steps.find(
    ({ occurrenceId }) => occurrenceId === 'cart-checkout-online#tea',
  )!;
  expect(tea).toMatchObject({
    origin: { kind: 'fixture' },
    request: { method: 'GET', path: '/skus/tea' },
    response: { status: 200, body: { id: 'tea', price_minor: 1200 } },
  });
  expect(Object.values(tea.captures)).toContain('tea');
  expect(cart!.steps.at(-1)!.response.body).toMatchObject({
    _links: { 'ev:subject': [{ href: '/skus/tea' }, { href: '/skus/cup' }] },
  });
  expect(projection.data.unsupported).toContainEqual(
    expect.objectContaining({
      flowId: 'read.brand-merchants',
      occurrenceId: 'read.brand-merchants#get-1',
    }),
  );
});

it('uses the discovered aggregate version for a write and preserves bodyless deletes', async () => {
  const workspace = resolve(
    import.meta.dirname,
    '../../evidence-model-core/tests/fixtures/regression/column-subscription',
  );
  const { document, issues } = await readModelRoot(
    resolve(workspace, '.evidence/model'),
  );
  expect(issues).toEqual([]);
  const { acceptance, delivery: policy } = resolveWorkspaceConfig(
    readWorkspaceConfig(workspace),
  );
  const { delivery, value } = buildDeliveryWithExamples(
    document,
    { policy },
    (snapshot) => {
      const projection = projectAcceptanceTests(
        document,
        snapshot.routes,
        undefined,
        snapshot.openapi,
        {
          delivery: snapshot,
          includeDerivedNegative: false,
          execution: { auth: policy.auth, acceptance },
        },
      );
      return {
        value: projection,
        includeExample: projectCompiledExample(projection),
      };
    },
  );
  const authored = buildAcceptancePlan(document, value, undefined, policy);
  const { data } = projectDevelopmentScenarios(delivery.openapi, authored);
  const item = data.flows.find(({ flowId }) => flowId === 'column-lifecycle');
  expect(
    item,
    JSON.stringify(
      data.unsupported.filter(({ flowId }) => flowId === 'column-lifecycle'),
    ),
  ).toBeDefined();
  const [root, create, discover, draft] = item!.steps;
  expect(root.response.body).toMatchObject({
    _links: { 'ev:create-publisher': { href: '/publishers' } },
  });
  expect(discover.request.path).toBe(create.response.headers.Location);
  expect(draft.request.headers['If-Match']).toBe(
    discover.response.headers.ETag,
  );
  const deletion = item!.steps.find(
    ({ request }) => request.method === 'DELETE',
  )!;
  expect(deletion.response.status).toBe(204);
  expect(deletion.response).not.toHaveProperty('body');
  expect(item!.steps.at(-2)!.response.body).toMatchObject({
    status: 'published',
  });
  const delegated = data.flows.find(
    ({ flowId }) => flowId === 'journey-subscribe-prepaid',
  );
  expect(
    delegated,
    JSON.stringify(
      data.unsupported.filter(
        ({ flowId }) => flowId === 'journey-subscribe-prepaid',
      ),
    ),
  ).toBeDefined();
  const paid = delegated!.steps.find(
    ({ occurrenceId }) => occurrenceId === 'subscribe-core#paid-1',
  )!;
  const sign = delegated!.steps.find(
    ({ occurrenceId }) => occurrenceId === 'subscribe-core#subscribe-1',
  )!;
  expect(paid.request.path).toBe(
    `${sign.response.headers.Location}/subscription-payment/confirmation`,
  );
});
