import { expect, it } from 'vitest';
import { workspaceConfigSchema } from '@evidence/delivery-contracts';
import { createFulfillmentRuntime } from '@evidence/fulfillment';
import {
  catalogIds,
  createCatalogModel,
  createCapabilityModel,
  createProcurementModel,
  createPaymentStory,
  fixtureRuleOfKind,
} from '@evidence/model-core/testing';
import {
  identities,
  model,
  named,
  promotion,
} from '../../../tests/support/domainRoutesFixtures.js';
import { loadModelFromDocument } from '../../model/modelIndex.js';
import { buildDeliveryRoutes } from '../../projection/routes.js';
import { generateDeliveryContract } from '../../openapi/contractBuilder.js';
import { fixtureProjection } from '../../testing/contract.js';
import { weaveHypermedia } from '../weaver.js';
import { createHttpDispatcher } from './dispatcher.js';

const paymentInputs = {
  requested_minor_units: 200,
  expired_at: createPaymentStory().steps[1]!.values.expired_at,
};

it.each([
  [403, 'role.forbidden'],
  [404, 'resource.missing'],
] as const)(
  'publishes the configured ownership rejection %i %s',
  (status, code) => {
    const document = createCatalogModel();
    const routes = buildDeliveryRoutes(document);
    const { handle } = createHttpDispatcher({
      document,
      routes,
      hypermedia: weaveHypermedia(document, routes),
      runtime: createFulfillmentRuntime(document, {
        clock: () => '2026-02-01T00:00:00Z',
        idGenerator: () => 'id',
      }),
      ownershipRejectionStatus: status,
    });
    const create = routes.find(
      ({ entityRef, purpose }) =>
        entityRef === catalogIds.publisher && purpose === 'create',
    )!;
    const root = handle({
      method: 'POST',
      path: create.path,
      headers: {
        'x-evidence-role': catalogIds.ops,
        'x-evidence-actor': 'owner',
      },
      body: { status: 'draft' },
    });
    expect(root.status).toBe(201);
    expect(
      handle({
        method: 'PATCH',
        path: root.headers.Location!,
        headers: {
          'x-evidence-role': catalogIds.admin,
          'x-evidence-actor': 'foreign',
          'if-match': root.headers.etag,
        },
        body: { status: 'draft' },
      }),
    ).toMatchObject({
      status,
      headers: { 'content-type': 'application/problem+json' },
      body: { status, code },
    });
  },
);

it('discovers authorized entries, paged empty collections and supported methods', () => {
  const document = createProcurementModel();
  const { delivery } = workspaceConfigSchema.parse({
    delivery: {
      hypermedia: {
        curieHrefTemplate: 'https://docs.example/{rel}',
        serviceDocUrl: 'https://docs.example/',
        statusUrl: 'https://status.example/',
        deprecation: '2026-01-01T00:00:00Z',
        sunset: '2027-01-01T00:00:00Z',
      },
    },
  });
  const candidates = buildDeliveryRoutes(document);
  const hypermedia = weaveHypermedia(document, candidates);
  const { routes, openapi } = generateDeliveryContract(
    document,
    candidates,
    hypermedia,
    delivery,
  );
  const runtime = createFulfillmentRuntime(document, {
    clock: () => '2026-02-01T00:00:00Z',
    idGenerator: () => 'id',
  });
  const { handle } = createHttpDispatcher({
    document,
    routes,
    runtime,
    hypermedia,
  });
  const sign = routes.find((route) => route.purpose === 'sign')!;
  const headers = { 'x-evidence-role': sign.allowedPartyRoleRefs[0] };
  const call = (method: string, path: string) =>
    handle({ method, path, headers });
  expect(openapi.paths['/']?.get?.security).toEqual([{ BearerAuth: [] }]);
  expect(call('GET', '/')).toMatchObject({
    status: 200,
    body: {
      _links: {
        'service-desc': { href: '/openapi.json', type: 'application/json' },
        'service-doc': { href: 'https://docs.example/' },
        status: { href: 'https://status.example/' },
        'ev:procurements': {
          href: sign.path,
          title: expect.stringMatching(/.+列表$/),
        },
        'ev:sign-procurement': { href: sign.path, title: sign.summary },
        curies: [{ href: 'https://docs.example/{rel}' }],
      },
    },
  });
  expect(handle({ method: 'GET', path: '/' }).body._links).not.toHaveProperty(
    'ev:sign-procurement',
  );
  expect(call('GET', sign.path)).toMatchObject({
    status: 200,
    headers: {
      Deprecation: '@1767225600',
      Sunset: 'Fri, 01 Jan 2027 00:00:00 GMT',
    },
    body: {
      total: 0,
      limit: 20,
      offset: 0,
      _embedded: { 'ev:procurements': [] },
      _links: {
        start: { href: '/' },
        first: { href: `${sign.path}?offset=0&limit=20` },
        last: { href: `${sign.path}?offset=0&limit=20` },
        search: { href: `${sign.path}{?offset,limit}`, templated: true },
      },
    },
  });
  expect(call('PATCH', sign.path)).toMatchObject({
    status: 405,
    headers: { allow: 'GET, HEAD, POST, OPTIONS' },
  });
  expect(call('OPTIONS', sign.path)).toMatchObject({
    status: 204,
    headers: {
      allow: 'GET, HEAD, POST, OPTIONS',
      link: expect.stringContaining('service-desc'),
    },
    body: {},
  });
  expect(call('HEAD', sign.path)).toMatchObject({ status: 200, body: {} });
  expect(call('PATCH', '/missing').status).toBe(404);
  expect(
    handle({
      method: 'GET',
      path: '/',
      headers: { Accept: 'application/hal+json;q=0, */*' },
    }).status,
  ).toBe(406);
});

it('rejects caller identity and returns the generated ID through body, Location and detail', () => {
  const document = createProcurementModel();
  const contract = document.entities.find(
    ({ kind, category }) => category === 'evidence' && kind === 'contract',
  )!;
  contract.attributes!.push({
    name: 'id',
    valueType: 'id',
    required: false,
    label: '主键',
    meaning: '凭证标识',
  });
  const routes = buildDeliveryRoutes(document);
  const sign = routes.find(({ purpose }) => purpose === 'sign')!;
  const [step] = createPaymentStory().steps;
  const runtime = createFulfillmentRuntime(document, {
    clock: () => step!.asOf!,
    idGenerator: () => 'server-contract',
  });
  const { handle } = createHttpDispatcher({
    document,
    runtime,
    routes,
    hypermedia: weaveHypermedia(document, routes),
  });
  const headers = { 'x-evidence-role': step!.actorRef };
  const post = (body: object) =>
    handle({ method: 'POST', path: sign.path, headers, body });
  expect(post({ quantity: 2, id: 'hack' })).toMatchObject({
    status: 422,
    headers: { 'content-type': 'application/problem+json' },
    body: {
      status: 422,
      instance: sign.path,
      code: 'input.forbiddenField',
      errors: [{ pointer: '/id', code: 'input.forbiddenField' }],
    },
  });
  expect(post({ quantity: '2' }).body.errors).toMatchObject([
    { pointer: '/quantity', code: 'input.invalid' },
  ]);
  expect(post({ quantity: 2, 'a/b~c': 1 }).body.errors).toMatchObject([
    { pointer: '/a~1b~0c' },
  ]);
  expect(runtime.instances()).toEqual([]);
  const location = '/procurements/server-contract';
  expect(post({ quantity: 2 })).toMatchObject({
    status: 201,
    headers: { Location: location },
    body: { id: 'server-contract', _links: { self: { href: location } } },
  });
  expect(handle({ method: 'GET', path: location, headers })).toMatchObject({
    status: 200,
    body: { id: 'server-contract' },
  });
});

it.each([
  ['cursor', ['a', 'b']],
  ['cursor', ['b', 'a']],
  ['offset', ['a', 'b']],
  ['offset', ['b', 'a']],
] as const)(
  'pages a domain collection using %s after authorization (inserted %j)',
  (style, insertionOrder) => {
    const document = createProcurementModel();
    const { routes: candidates } = fixtureProjection({
      index: loadModelFromDocument(document).index!,
    }).projection;
    const { delivery } = workspaceConfigSchema.parse({
      delivery: { pagination: { style, defaultPageSize: 1, maxPageSize: 2 } },
    });
    const hypermedia = weaveHypermedia(document, candidates);
    const { routes } = generateDeliveryContract(
      document,
      candidates,
      hypermedia,
      delivery,
    );
    const collection = routes.find(
      (route) =>
        route.entityKey === 'thing.product' &&
        route.responseShape === 'collection',
    )!;
    const runtime = createFulfillmentRuntime(document, {
      clock: () => '2026-01-01T00:00:00Z',
      idGenerator: (key, n) => `${key}-${n}`,
    });
    for (const id of insertionOrder)
      runtime.seedDomainFact({
        entityRef: collection.entityRef,
        instanceId: id,
        parentRefs: [],
        values: { product_code: id },
      });
    const { handle } = createHttpDispatcher({
      document,
      routes,
      runtime,
      hypermedia,
    });
    const get = (query = '') =>
      handle({
        method: 'GET',
        path: collection.path + query,
        headers: { 'x-evidence-role': collection.allowedPartyRoleRefs[0] },
      });
    const page = get();
    expect(page.body._links).toMatchObject({
      next: { href: expect.stringContaining(`?${style}=`) },
      search: { templated: true },
    });
    if (style === 'offset') {
      expect(get('?offset=1&limit=1').body._links).toMatchObject({
        prev: { href: `${collection.path}?offset=0&limit=1` },
      });
      expect(get('?offset=1&limit=1').body._links).not.toHaveProperty('next');
    }
    const embedded = (code: string) => ({
      [collection.collectionRel!]: [
        expect.objectContaining({ product_code: code }),
      ],
    });
    expect(page).toMatchObject({
      status: 200,
      body: { _embedded: embedded('a') },
    });
    const next =
      style === 'cursor' ? `?cursor=${page.body.nextCursor}` : '?offset=1';
    expect(get(next)).toMatchObject({
      status: 200,
      body: {
        _embedded: embedded('b'),
        ...(style === 'cursor'
          ? { nextCursor: null }
          : { limit: 1, offset: 1, total: 2 }),
      },
    });
    expect(get('?limit=3').status).toBe(400);
  },
);

it('projects and serves private conditional reads without validating dynamic hypermedia', () => {
  const document = createProcurementModel();
  const { routes: candidates } = fixtureProjection({
    index: loadModelFromDocument(document).index!,
  }).projection;
  const hypermedia = weaveHypermedia(document, candidates);
  const { routes, openapi } = generateDeliveryContract(
    document,
    candidates,
    hypermedia,
  );
  const domain = routes.find(
    (route) =>
      route.entityKey === 'thing.product' && route.responseShape === 'item',
  )!;
  const dynamic = routes.find(
    (route) =>
      route.entityKey === 'contract.procurement' &&
      route.method === 'GET' &&
      route.responseShape === 'item',
  )!;
  const vary = ['Accept', 'Authorization'];
  const cacheControl = 'private, no-cache';
  const headers = {
    'Cache-Control': { schema: { const: cacheControl } },
    Vary: { schema: { example: vary.join(', ') } },
  };
  expect(domain.cacheContract).toEqual({
    cacheControl,
    vary,
    supportsEtag: true,
  });
  expect(openapi.paths[domain.path]?.get).toMatchObject({
    parameters: expect.arrayContaining([
      expect.objectContaining({ name: 'If-None-Match', in: 'header' }),
    ]),
    responses: {
      200: { headers: { ...headers, ETag: { required: true } } },
      304: { headers: { ...headers, ETag: { required: true } } },
    },
  });
  expect(
    openapi.paths[domain.path]?.get?.responses?.['304'],
  ).not.toHaveProperty('content');
  expect(dynamic.cacheContract).toEqual({
    cacheControl,
    vary,
    supportsEtag: false,
  });
  expect(openapi.paths[dynamic.path]?.get?.responses).not.toHaveProperty('304');

  const runtime = createFulfillmentRuntime(document, {
    clock: () => '2026-01-01T10:00:00Z',
    idGenerator: () => 'contract',
  });
  runtime.seedDomainFact({
    instanceId: 'one',
    entityRef: domain.entityRef,
    parentRefs: [],
    values: { product_code: 'P' },
  });
  const { handle } = createHttpDispatcher({
    document,
    routes,
    runtime,
    hypermedia,
  });
  const path = domain.path.replace(/\{[^{}]+\}/, 'one');
  const get = (tag?: string, target = path) =>
    handle({ method: 'GET', path: target, headers: { 'If-None-Match': tag } });
  const response = get();
  expect(response).toMatchObject({
    status: 200,
    headers: {
      'cache-control': cacheControl,
      vary: vary.join(', '),
      etag: expect.stringMatching(/^W\/"[a-f0-9]+"$/),
    },
  });
  expect(get(`"other,tag", ${response.headers.etag!.slice(2)}`)).toEqual({
    status: 304,
    headers: {
      allow: 'GET, HEAD, OPTIONS',
      link: expect.stringContaining('rel="service-desc"'),
      'cache-control': cacheControl,
      vary: vary.join(', '),
      etag: response.headers.etag,
    },
    body: {},
  });
  expect(get('"stale"').status).toBe(200);
  expect(get(`not-a-tag${response.headers.etag}`).status).toBe(200);
  expect(get('*', `${path}?view=summary`).status).toBe(304);
  expect(
    handle({
      method: 'GET',
      path,
      headers: {
        'Cache-Control': 'max-age=0, no-cache',
        'If-None-Match': response.headers.etag,
      },
    }).status,
  ).toBe(200);
  expect(get('*', path.replace('/one', '/missing')).status).toBe(404);
  expect(get('*', dynamic.path.replace(/\{[^{}]+\}/, 'one')).status).toBe(403);
});

// Regression for 4b588c565.
it.each([[[]], [['ev:result']], [['ev:child-proof', 'ev:result']]] as const)(
  'keeps receipt conditional reads when its navigation changes to %j',
  (relations) => {
    const document = createProcurementModel();
    const candidates = buildDeliveryRoutes(document);
    const receipt = candidates.find(
      ({ entityKey, method, responseShape }) =>
        entityKey === 'confirmation.payment' &&
        method === 'GET' &&
        responseShape === 'item',
    )!;
    const target = candidates.find(
      ({ entityKey, method, responseShape }) =>
        entityKey === 'contract.procurement' &&
        method === 'GET' &&
        responseShape === 'item',
    )!;
    const base = weaveHypermedia(document, candidates);
    const { routes, openapi } = generateDeliveryContract(document, candidates, {
      ...base,
      links: [
        ...base.links,
        ...relations.map((rel) => ({
          sourceRouteId: receipt.id,
          targetRouteId: target.id,
          href: target.path,
          rel,
          templated: true,
          cardinality: 'single' as const,
        })),
      ],
    });
    expect(
      routes.find(({ id }) => id === receipt.id)?.cacheContract?.supportsEtag,
    ).toBe(true);
    expect(openapi.paths[receipt.path]?.get?.responses).toMatchObject({
      200: { headers: { ETag: { required: true } } },
      304: { headers: { ETag: { required: true } } },
    });
  },
);

it('matches literal routes before parameters and decodes captured IDs once', () => {
  const document = createProcurementModel();
  const { routes } = fixtureProjection({
    index: loadModelFromDocument(document).index!,
  }).projection;
  const detail = routes.find(
    (route) =>
      route.entityKey === 'thing.product' && route.responseShape === 'item',
  )!;
  const list = routes.find(
    (route) =>
      route.entityKey === detail.entityKey &&
      route.responseShape === 'collection',
  )!;
  const literal = {
    ...list,
    path: detail.path.replace(/\{[^{}]+\}/, 'latest'),
  };
  const runtime = createFulfillmentRuntime(document, {
    clock: () => '2026-01-01T10:00:00Z',
    idGenerator: () => 'unused',
  });
  runtime.seedDomainFact({
    instanceId: 'part%2Fone',
    entityRef: detail.entityRef,
    parentRefs: [],
    values: { product_code: 'P' },
  });
  const { handle } = createHttpDispatcher({
    document,
    routes: [detail, literal],
    hypermedia: weaveHypermedia(document, [detail, literal]),
    runtime,
  });
  const get = (path: string) => handle({ method: 'GET', path });
  expect(get(literal.path)).toMatchObject({ status: 200, body: { total: 1 } });
  expect(get(detail.path.replace(/\{[^{}]+\}/, 'part%252Fone'))).toMatchObject({
    status: 200,
    body: { product_code: 'P' },
  });
  expect(get(detail.path.replace(/\{[^{}]+\}/, '%ZZ'))).toMatchObject({
    status: 422,
    body: { code: 'input.invalid' },
  });
});

it.each([false, true])(
  'binds canonical locations and serves state-specific actions after creation (async: %s)',
  (asynchronous) => {
    const document = createProcurementModel();
    const [sign, request, confirm] = createPaymentStory().steps;
    const payment = document.entities.find(
      ({ id }) => id === request!.workObjectRef,
    );
    if (payment?.kind !== 'fulfillment_request')
      throw new Error('Missing request');
    if (asynchronous) payment.asyncAcceptance = true;
    const { projection, diagnostics } = fixtureProjection({
      index: loadModelFromDocument(document).index!,
    });
    expect(diagnostics.filter(({ severity }) => severity === 'error')).toEqual(
      [],
    );
    const { routes, hypermedia, affordances } = projection;
    const runtime = createFulfillmentRuntime(document, {
      clock: () => sign!.asOf!,
      idGenerator: (key, n) => `${key}-${n}`,
    });
    const dispatcher = createHttpDispatcher({
      document,
      routes,
      hypermedia: { links: hypermedia, affordances },
      runtime,
    });
    const post = (path: string, body: unknown, role: string, id: string) =>
      dispatcher.handle({
        method: 'POST',
        path,
        body,
        headers: { 'x-evidence-role': role },
        injectedInstanceId: id,
      });
    const byPurpose = (purpose: string) =>
      routes.find((r) => r.purpose === purpose)!;
    const path = (template: string) =>
      template.replace(/\{[^{}]+\}/gu, 'contract%20id');
    const signed = post(
      byPurpose('sign').path,
      { quantity: 2 },
      sign!.actorRef,
      'contract id',
    );
    expect(signed.status).toBe(201);
    expect(signed.headers.Location).toContain('contract%20id');
    const get = (path: string, role = confirm!.actorRef) =>
      dispatcher.handle({
        method: 'GET',
        path,
        headers: { 'x-evidence-role': role },
      });
    const contractPath = signed.headers.Location!;
    const requestPath = path(byPurpose('request').path);
    expect(get(contractPath).body._links).not.toHaveProperty(
      'ev:child-payment',
    );
    expect(get(requestPath)).toMatchObject({
      status: 404,
      body: { code: 'resource.missing' },
    });
    const requested = post(
      path(byPurpose('request').path),
      paymentInputs,
      request!.actorRef,
      'req',
    );
    expect(requested).toMatchObject({
      status: asynchronous ? 202 : 201,
      headers: { Location: '/payment-requests/req' },
      body: {
        requestState: 'open',
        _links: { self: { href: '/payment-requests/req' } },
      },
    });
    if (asynchronous)
      expect(requested.body._links).toMatchObject({
        status: { href: requested.headers.Location },
      });
    expect(
      post(
        path(byPurpose('request').path),
        paymentInputs,
        request!.actorRef,
        'duplicate',
      ),
    ).toMatchObject({ status: 409, body: { code: 'state.conflict' } });
    const links = (body: Record<string, unknown>) =>
      body._links as Record<string, { href: string }>;
    const child = links(get(contractPath).body)['ev:child-payment']!.href;
    expect(child).toBe(requestPath);
    expect(get(contractPath).body._links).not.toHaveProperty(
      'ev:confirm-payment',
    );
    const read = (role: string) => get(child, role);
    expect(read(confirm!.actorRef)).toMatchObject({
      status: 200,
      body: { requestState: 'open' },
    });
    const rel = 'ev:confirm-payment';
    const action = (
      read(confirm!.actorRef).body._links as Record<string, { href: string }>
    )[rel]!;
    expect(action.href).not.toContain('{');
    expect(get(action.href)).toMatchObject({
      status: 404,
      body: { code: 'resource.missing' },
    });
    expect(requested.headers['content-type']).toBe('application/hal+json');
    expect(requested.body._links).not.toHaveProperty([rel]);
    expect(
      post(action.href, { paid_minor_units: 200 }, 'unknown', 'receipt').status,
    ).toBe(403);
    const receiptPath = '/payment-confirmations/receipt';
    expect(
      post(
        action.href,
        { paid_minor_units: 200 },
        confirm!.actorRef,
        'receipt',
      ),
    ).toMatchObject({
      status: 201,
      headers: { Location: receiptPath },
      body: { _links: { self: { href: receiptPath } } },
    });
    expect(
      dispatcher.handle({
        method: 'GET',
        path: receiptPath,
        headers: { 'x-evidence-role': confirm!.actorRef },
      }),
    ).toMatchObject({
      status: 200,
      body: {
        _links: { 'ev:contract': { href: '/procurements/contract%20id' } },
      },
    });
    expect(get(action.href)).toMatchObject({
      status: 200,
      body: { _links: { self: { href: receiptPath } } },
    });
    expect(read(confirm!.actorRef)).toMatchObject({
      body: {
        requestState: 'completed',
        _links: { 'ev:result': { href: receiptPath } },
      },
    });
    expect(read(confirm!.actorRef).body._links).not.toHaveProperty([rel]);
    expect(
      post(action.href, { paid_minor_units: 200 }, confirm!.actorRef, 'another')
        .status,
    ).toBe(409);
  },
);

it.each([false, true])(
  'assigns signing to the channel counterparty (promoter authored proposal: %s)',
  (promoterAuthored) => {
    const document = model();
    const domain = document.entities.find(({ id }) => id === identities.domain);
    if (domain?.kind !== 'domain' || domain.category !== 'context')
      throw new Error('Missing domain');
    const ad = named('thing.ad');
    document.entities.push({
      ...ad,
      category: 'participant',
      kind: 'thing',
      contextRef: domain.id,
    });
    domain.rootRefs!.push(ad.id);
    promotion(document, ad.id);
    const promoter = identities['role.promoter']!;
    const bidder = identities['role.campaign-bidder']!;
    const advertiser = identities['role.advertiser']!;
    const [author, signer] = promoterAuthored
      ? [promoter, bidder]
      : [bidder, promoter];
    const proposal = document.entities.find(
      ({ id }) => id === identities['proposal.proposal'],
    );
    if (proposal?.kind !== 'proposal') throw new Error('Missing proposal');
    proposal.responsibleRoleRef = author;
    const routes = buildDeliveryRoutes(document);
    const runtime = createFulfillmentRuntime(document, {
      clock: () => '2026-01-01T00:00:00Z',
      idGenerator: (key, n) => `${key}-${n}`,
    });
    runtime.seedDomainFact({
      entityRef: ad.id,
      instanceId: 'ad',
      parentRefs: [],
      values: {},
    });
    runtime.seedDomainFact({
      entityRef: ad.id,
      instanceId: 'other-ad',
      parentRefs: [],
      values: {},
    });
    const { handle } = createHttpDispatcher({
      document,
      routes,
      hypermedia: weaveHypermedia(document, routes),
      runtime,
    });
    const get = (path: string, role: string) =>
      handle({ method: 'GET', path, headers: { 'x-evidence-role': role } });
    const post = (path: string, role: string, id: string, body?: object) =>
      handle({
        method: 'POST',
        path,
        headers: { 'x-evidence-role': role },
        injectedInstanceId: id,
        body,
      });
    const entrance = '/ads/ad/promotion';
    const deadline = { expired_at: '2026-01-02T00:00:00Z' };
    expect(
      post(entrance, promoter, 'promotion', deadline).headers.Location,
    ).toBe('/promotions/promotion');
    expect(post(entrance, promoter, 'duplicate', deadline)).toMatchObject({
      status: 409,
      body: { code: 'state.conflict' },
    });
    expect(
      post('/ads/other-ad/promotion', promoter, 'other-promotion', deadline)
        .status,
    ).toBe(201);
    expect(
      post(entrance + '/proposal', author, 'proposal', deadline).headers
        .Location,
    ).toBe('/proposals/proposal');
    const signPath = entrance + '/proposal/order';
    expect(get('/proposals/proposal', signer)).toMatchObject({
      status: 200,
      body: { _links: { 'ev:sign-order': { href: signPath } } },
    });
    const proposalForAuthor = get('/proposals/proposal', author);
    expect(proposalForAuthor).toMatchObject({
      status: 200,
      body: { _links: { 'ev:rfp': { href: '/promotions/promotion' } } },
    });
    expect(proposalForAuthor.body._links).not.toHaveProperty('ev:sign-order');
    for (const role of [advertiser, author])
      expect(post(signPath, role, 'order')).toMatchObject({
        status: 403,
        body: { code: 'role.forbidden' },
      });
    expect(post('/orders', signer, 'direct')).toMatchObject({
      status: 403,
      body: { code: 'role.forbidden' },
    });
    expect(post(signPath, signer, 'order').headers.Location).toBe(
      '/orders/order',
    );
    expect(get('/orders/order', signer).status).toBe(403);
    expect(get('/ads/ad', promoter).body._links).toMatchObject({
      'ev:child-promotion': { href: entrance },
    });
    expect(get(entrance, promoter).body._links).toMatchObject({
      'ev:proposals': { href: entrance + '/proposal' },
    });
    expect(get('/proposals/proposal', signer).body._links).toMatchObject({
      'ev:contracts': [{ href: signPath }],
    });
    expect(get(signPath, signer)).toMatchObject({ status: 200 });
    expect(get(signPath, signer).body).toEqual({
      id: 'order',
      _links: {
        self: { href: '/orders/order' },
        curies: expect.any(Array),
        start: { href: '/' },
      },
    });
    expect(get('/ads/other-ad/promotion/proposal/order', signer)).toMatchObject(
      { status: 404, body: { code: 'resource.missing' } },
    );
    expect(get('/orders/order', advertiser)).toMatchObject({
      status: 200,
      body: { _links: { 'ev:proposal': { href: '/proposals/proposal' } } },
    });
  },
);

it.each([0, 2, 6])(
  'keeps the fulfillment ledger contextual across %i unrelated contracts',
  (others) => {
    const document = createProcurementModel();
    for (const edge of document.relationships) {
      if (
        edge.id === 'relation.request-references-contract' ||
        edge.id === 'relation.confirmation-references-request'
      )
        edge.sourceCardinality = { min: 1, max: 'many' };
    }
    const [sign, request, confirm] = createPaymentStory().steps;
    const routes = buildDeliveryRoutes(document);
    const runtime = createFulfillmentRuntime(document, {
      clock: () => sign!.asOf!,
      idGenerator: (key, n) => `${key}-${n}`,
    });
    const { handle } = createHttpDispatcher({
      document,
      routes,
      hypermedia: weaveHypermedia(document, routes),
      runtime,
    });
    const post = (path: string, role: string, id: string, body: object) =>
      handle({
        method: 'POST',
        path,
        headers: { 'x-evidence-role': role },
        body,
        injectedInstanceId: id,
      });
    expect(
      post('/procurements', sign!.actorRef, 'contract', { quantity: 2 }),
    ).toMatchObject({
      status: 201,
      body: {
        _links: {
          'ev:child-payments': { href: '/procurements/contract/payments' },
        },
      },
    });
    const follow = (path: string) =>
      handle({
        method: 'GET',
        path,
        headers: { 'x-evidence-role': confirm!.actorRef },
      });
    expect(follow('/procurements/contract/payments')).toMatchObject({
      status: 200,
      body: { total: 0 },
    });
    expect(
      post('/procurements/contract/payments', request!.actorRef, 'request', {
        ...paymentInputs,
      }).headers.Location,
    ).toBe('/payment-requests/request');
    const requests = follow('/procurements/contract/payments').body
      ._embedded as Record<
      string,
      { requestState: string; _links: { self: { href: string } } }[]
    >;
    const pending = Object.values(requests)[0]!.find(
      ({ requestState }) => requestState === 'open',
    )!;
    const item = follow(pending._links.self.href);
    const action = (item.body._links as Record<string, { href: string }>)[
      'ev:confirm-payment'
    ]!.href;
    expect(
      post(action, confirm!.actorRef, 'receipt', { paid_minor_units: 200 })
        .headers.Location,
    ).toBe('/payment-confirmations/receipt');

    const headers = { 'x-evidence-role': confirm!.actorRef };
    const ledger = action;
    expect(
      handle({ method: 'GET', path: '/payment-requests/request', headers }),
    ).toMatchObject({
      status: 200,
      body: { _links: { 'ev:confirmations': [{ href: ledger }] } },
    });
    expect(handle({ method: 'GET', path: ledger, headers })).toMatchObject({
      status: 200,
      body: {
        total: 1,
        _embedded: {
          'ev:payments': [
            { _links: { self: { href: '/payment-confirmations/receipt' } } },
          ],
        },
      },
    });
    const path = '/procurements/contract/payments';
    const before = handle({ method: 'GET', path, headers });
    for (let i = 0; i < others; i++) {
      expect(
        post('/procurements', sign!.actorRef, `other-${i}`, { quantity: 2 })
          .status,
      ).toBe(201);
      expect(
        post(
          `/procurements/other-${i}/payments`,
          request!.actorRef,
          `other-request-${i}`,
          paymentInputs,
        ).status,
      ).toBe(201);
    }
    expect(handle({ method: 'GET', path, headers })).toEqual(before);
    const fallback = createHttpDispatcher({
      document,
      routes,
      hypermedia: weaveHypermedia(document, routes),
      runtime: { ...runtime, descendants: undefined },
    });
    for (const address of [path, ledger, '/payment-requests/request']) {
      const call = { method: 'GET', path: address, headers };
      expect(handle(call)).toEqual(fallback.handle(call));
    }
  },
);

it('discovers breached-request remedies in both directions and keeps branch ledgers scoped', () => {
  const document = createProcurementModel();
  const [sign, request, confirm] = createPaymentStory().steps;
  const payment = document.entities.find(
    ({ id }) => id === request!.workObjectRef,
  )!;
  const handoff = document.entities.find(
    ({ key }) => key === 'evidence.bank-slip',
  )!;
  const refund = {
    ...payment,
    id: 'refund-type',
    key: 'request.refund',
    responsibleRoleRef: confirm!.actorRef,
  };
  const edge = document.relationships.find(
    ({ id }) => id === 'relation.request-references-contract',
  )!;
  document.entities.push(refund);
  document.relationships.push(
    {
      ...edge,
      id: 'relation.refund-contract',
      sourceRef: refund.id,
      sourceCardinality: { min: 0, max: 'many' },
    },
    {
      ...edge,
      id: 'relation.refund',
      sourceRef: refund.id,
      sourceCardinality: { min: 0, max: 'many' },
      targetRef: payment.id,
      flowKind: 'breach_compensation',
    },
    {
      ...edge,
      id: 'relation.escalation',
      sourceRef: handoff.id,
      targetRef: payment.id,
      sourceCardinality: { min: 0, max: 'many' },
      flowKind: 'escalation',
      terminalRemedyKind: 'arbitration',
    },
  );
  document.rules.push({
    ...fixtureRuleOfKind(document.rules[0], 'completion'),
    id: 'rule.payment-breach',
    kind: 'breach',
    expression: 'true',
    bindings: {},
    trigger: { event: 'on_deadline', subjectRef: payment.id },
  });
  const routes = buildDeliveryRoutes(document);
  const runtime = createFulfillmentRuntime(document, {
    clock: () => sign!.asOf!,
    idGenerator: (key, n) => `${key}-${n}`,
  });
  const { handle } = createHttpDispatcher({
    document,
    routes,
    hypermedia: weaveHypermedia(document, routes),
    runtime,
  });
  const post = (path: string, id: string, role: string, body: object = {}) =>
    handle({
      method: 'POST',
      path,
      headers: { 'x-evidence-role': role },
      injectedInstanceId: id,
      body,
    });
  const get = (path: string, role = confirm!.actorRef, asOf?: string) =>
    handle({ method: 'GET', path, asOf, headers: { 'x-evidence-role': role } });
  for (const name of ['first', 'second']) {
    expect(
      post('/procurements', name, sign!.actorRef, { quantity: 2 }).status,
    ).toBe(201);
    expect(
      post(
        `/procurements/${name}/payment`,
        `${name}-request`,
        request!.actorRef,
        paymentInputs,
      ).status,
    ).toBe(201);
  }
  const original = '/payment-requests/first-request';
  expect(get(original).body._links).not.toHaveProperty('ev:escalate-bank-slip');
  expect(
    get(original, confirm!.actorRef, '2026-01-08T00:00:00Z'),
  ).toMatchObject({ body: { requestState: 'breached' } });
  expect(get(original).body._links).not.toHaveProperty('ev:confirm-payment');
  for (const route of routes.filter(
    ({ method, breachBranch }) => method === 'POST' && breachBranch,
  )) {
    const role = route.allowedPartyRoleRefs[0]!;
    const links = get(original, role).body._links as Record<
      string,
      { href: string }
    >;
    const rel =
      route.purpose === 'escalate'
        ? 'ev:escalate-bank-slip'
        : 'ev:compensate-refund';
    expect(links, route.id).toHaveProperty(rel);
    const href = links[rel]!.href;
    const body =
      route.purpose === 'escalate'
        ? {}
        : { ...paymentInputs, expired_at: '2026-01-09T00:00:00Z' };
    const result = post(href, route.purpose, role, body);
    expect(result).toMatchObject({
      status: 201,
      body: { _links: { 'ev:breached-request': { href: original } } },
    });
    expect(get(original, role).body._links).toMatchObject({
      'ev:remedy': expect.arrayContaining([
        expect.objectContaining({ href: result.headers.Location }),
      ]),
    });
    expect(get(href, role)).toMatchObject({ status: 200, body: { total: 1 } });
    expect(get(href.replace('/first/', '/second/'), role)).toMatchObject({
      status: 200,
      body: { total: 0 },
    });
  }
});

it('binds chained confirmations to their own predecessor, not another receipt of the same type', () => {
  const document = createProcurementModel();
  // This request remains open for the follow-up receipt.
  document.rules = document.rules.filter(({ kind }) => kind !== 'completion');
  const [sign, request, confirm] = createPaymentStory().steps;
  const first = document.entities.find(
    ({ id }) => id === confirm!.workObjectRef,
  )!;
  document.entities.push({
    ...first,
    id: 'confirmation-review',
    key: 'confirmation.review',
  });
  const edge = document.relationships.find(
    ({ id }) => id === 'relation.confirmation-references-request',
  )!;
  document.relationships.push({
    ...edge,
    id: 'relation.review-payment',
    sourceRef: 'confirmation-review',
    targetRef: first.id,
  });
  const routes = buildDeliveryRoutes(document);
  const runtime = createFulfillmentRuntime(document, {
    clock: () => sign!.asOf!,
    idGenerator: (key, n) => `${key}-${n}`,
  });
  const { handle } = createHttpDispatcher({
    document,
    routes,
    hypermedia: weaveHypermedia(document, routes),
    runtime,
  });
  for (const id of ['one', 'two']) {
    expect(
      runtime.dispatch({
        entityRef: sign!.workObjectRef,
        actingRoleRef: sign!.actorRef,
        callerInputs: { quantity: 2 },
        parentInstanceIds: [],
        injectedInstanceId: `contract-${id}`,
      }).ok,
    ).toBe(true);
    expect(
      runtime.dispatch({
        entityRef: request!.workObjectRef,
        actingRoleRef: request!.actorRef,
        callerInputs: paymentInputs,
        parentInstanceIds: [`contract-${id}`],
        injectedInstanceId: `request-${id}`,
      }).ok,
    ).toBe(true);
    expect(
      runtime.dispatch({
        entityRef: first.id,
        actingRoleRef: confirm!.actorRef,
        callerInputs: { paid_minor_units: 200 },
        parentInstanceIds: [`request-${id}`],
        injectedInstanceId: `receipt-${id}`,
      }).ok,
    ).toBe(true);
  }
  expect(
    runtime.dispatch({
      entityRef: 'confirmation-review',
      actingRoleRef: confirm!.actorRef,
      callerInputs: { paid_minor_units: 200 },
      parentInstanceIds: ['receipt-one'],
      injectedInstanceId: 'review',
    }),
  ).toMatchObject({ ok: true });
  const get = (path: string) =>
    handle({
      method: 'GET',
      path,
      headers: { 'x-evidence-role': confirm!.actorRef },
    });
  const reviewPath = '/reviews/review';
  expect(get('/payment-confirmations/receipt-one').body._links).toMatchObject({
    'ev:downstream': [{ href: reviewPath }],
  });
  expect(
    get('/payment-confirmations/receipt-two').body._links,
  ).not.toHaveProperty('ev:downstream');
  expect(get(reviewPath).body._links).toMatchObject({
    'ev:upstream': [{ href: '/payment-confirmations/receipt-one' }],
  });
});

it('keeps capability metadata in memory and publishes upstream failures on the wire', () => {
  const document = createCapabilityModel();
  const routes = buildDeliveryRoutes(document);
  const route = routes.find((r) => r.purpose === 'sign')!;
  const { openapi } = generateDeliveryContract(document, routes);
  expect(route.capabilities).toMatchObject([
    {
      operation: 'assess',
      bindings: [
        { attribute: 'quantity', output: 'units' },
        { attribute: 'assessment', output: 'reference' },
      ],
    },
  ]);
  expect(openapi.paths[route.path]!.post).not.toHaveProperty(
    'x-evidence-capabilities',
  );
  expect(openapi.paths[route.path]!.post).toMatchObject({
    responses: { '502': {}, '503': {} },
  });
  const runtime = createFulfillmentRuntime(document, {
    clock: () => '2026-01-01T10:00:00Z',
    idGenerator: () => 'contract',
  });
  const dispatcher = createHttpDispatcher({
    document,
    routes,
    hypermedia: weaveHypermedia(document, routes),
    runtime,
  });
  const request = {
    method: 'POST',
    path: route.path,
    headers: { 'x-evidence-role': route.allowedPartyRoleRefs[0] },
  };
  expect(dispatcher.handle(request)).toMatchObject({
    status: 503,
    body: { code: 'capability.missingProvider' },
  });
  expect(
    dispatcher.handle({
      ...request,
      injectedCapabilityResults: {
        'role.pricing.assess': { ok: true, outputs: {} },
      },
    }),
  ).toMatchObject({
    status: 502,
    body: { code: 'capability.contractViolation' },
  });
  expect(
    dispatcher.handle({
      ...request,
      injectedCapabilityResults: {
        'role.pricing.assess': { ok: false, errorCode: 'UNSUPPORTED_QUANTITY' },
      },
    }),
  ).toMatchObject({
    status: 422,
    body: {
      code: 'capability.rejected',
      status: 422,
      capabilityRef: { errorCode: 'UNSUPPORTED_QUANTITY', retryable: false },
    },
  });
  expect(
    dispatcher.handle({
      ...request,
      injectedCapabilityResults: {
        'role.pricing.assess': { ok: false, errorCode: 'UNAVAILABLE' },
      },
    }),
  ).toMatchObject({
    status: 503,
    body: {
      code: 'capability.rejected',
      capabilityRef: {
        operation: 'assess',
        errorCode: 'UNAVAILABLE',
        retryable: true,
      },
    },
  });
  expect(runtime.instances()).toHaveLength(0);
});
