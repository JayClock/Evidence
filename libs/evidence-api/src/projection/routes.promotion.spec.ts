import { strictValidateDomainModel } from '@evidence/schema';
import { halLinksFor } from '../hypermedia/weaver.js';
import { buildSelectedDelivery } from '../testing/selectedRoutes.js';
import {
  byId as namesById,
  link,
  model,
  named,
  promotion,
} from '../../tests/support/domainRoutesFixtures.js';
import { buildDeliveryRoutes } from './routes.js';
import { resolveEffectiveRoutes } from './routeSelection.js';
import { buildDeliveryTopology } from './topology.js';

it('projects explicit roots, nested collections and singletons, and internal read-only exposure', () => {
  const document = model();
  promotion(document, '54446aa0-876a-51c1-ac08-0d31321876fc');
  document.entities.push({
    ...named('thing.license'),
    category: 'participant',
    kind: 'thing',
    contextRef: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
  });
  link(
    document,
    'b652d146-bc45-567b-a323-462717e6a9f8',
    '82aae343-c8ab-5187-a945-0ef6d01f597f',
    1,
  );
  document.rules.push({
    type: 'rule',
    id: 'rule.author-registered',
    kind: 'precondition',
    trigger: {
      event: 'before_emit',
      subjectRef: '677e6d80-e43f-5f90-a616-f7cd63ddb3cb',
    },
    label: 'Author registered',
    description: 'Check that the publication has an author account',
    contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
    bindings: { author: { ref: 'db942500-8b0d-588a-ab91-4faa999c3afe' } },
    expression: 'has(author.account_number)',
    resultType: 'bool',
  });
  const contentPath =
    '/authors/{authorId}/columns/{columnId}/contents/{contentId}';
  const fixtures = [
    {
      id: 'register-author',
      workObjectRef: 'db942500-8b0d-588a-ab91-4faa999c3afe',
    },
    {
      id: 'register-license',
      workObjectRef: 'b652d146-bc45-567b-a323-462717e6a9f8',
    },
  ];
  document.stories.push({
    type: 'story',
    id: 'registration',
    title: 'Registration',
    kind: 'primary',
    primaryContextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
    fixtures: fixtures.map((fixture) => ({ ...fixture, values: {} })),
    steps: [
      {
        id: 'publish',
        sequence: 1,
        actorRef: 'b87f1b7f-ae7f-5789-a4b3-86e318c4b72b',
        activity: 'Publish',
        workObjectRef: '677e6d80-e43f-5f90-a616-f7cd63ddb3cb',
        asOf: '2026-01-01T00:00:00Z',
        basedOn: [],
        values: { signed_at: '2026-01-01T00:00:00Z' },
      },
    ],
  });
  expect(strictValidateDomainModel(document).issues).toEqual([]);
  const routes = buildDeliveryRoutes(document);
  const byId = (id: string) => routes.find((route) => route.id === id);
  const domainRoutes = routes.filter(
    ({ contextRef }) => contextRef === 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
  );
  expect(domainRoutes.length).toBeGreaterThan(0);
  for (const route of domainRoutes) {
    expect(route).toMatchObject({
      method: 'GET',
      purpose: 'read',
      exposure: 'internal',
      allowedPartyRoleRefs: [],
    });
  }
  expect(byId('route.read.db942500-8b0d-588a-ab91-4faa999c3afe')?.path).toBe(
    '/authors/{authorId}',
  );
  expect(byId('route.read.b652d146-bc45-567b-a323-462717e6a9f8')?.path).toBe(
    '/authors/{authorId}/columns/{columnId}/license',
  );
  expect(byId('route.read.54446aa0-876a-51c1-ac08-0d31321876fc')).toMatchObject(
    {
      path: contentPath,
      parameterEntityRefs: {
        authorId: 'db942500-8b0d-588a-ab91-4faa999c3afe',
        columnId: '82aae343-c8ab-5187-a945-0ef6d01f597f',
        contentId: '54446aa0-876a-51c1-ac08-0d31321876fc',
      },
    },
  );
  expect(byId('route.read.f9f77edc-a057-52f9-a57e-f172bd0d7167')?.path).toBe(
    '/tags/{tagId}',
  );
  expect(byId('route.open.c05b959e-488e-5234-afa3-a2929dce1a40')?.path).toBe(
    `${contentPath}/promotion`,
  );
  expect(
    buildDeliveryRoutes(
      document,
      new Set(['b05b27ff-e9cb-514f-aa61-9c8cf3c542f7']),
    ).find(({ purpose }) => purpose === 'open')?.path,
  ).toBe(`${contentPath}/promotion`);
  const topology = buildDeliveryTopology(document, routes);
  expect(
    topology.contexts.find(
      ({ id }) => id === 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
    ),
  ).toMatchObject({
    rootRefs: [
      'db942500-8b0d-588a-ab91-4faa999c3afe',
      named('party.sponsor').id,
      'f9f77edc-a057-52f9-a57e-f172bd0d7167',
    ],
    kind: 'domain',
    routes: expect.arrayContaining([
      'route.read.db942500-8b0d-588a-ab91-4faa999c3afe',
      'route.read.54446aa0-876a-51c1-ac08-0d31321876fc',
    ]),
  });
  expect(topology.links).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: 'subject',
        viaRef: 'db942500-8b0d-588a-ab91-4faa999c3afe',
        from: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
        to: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
      }),
      expect.objectContaining({
        kind: 'reads',
        viaRef: 'db942500-8b0d-588a-ab91-4faa999c3afe',
        from: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
        to: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
      }),
      expect.objectContaining({
        kind: 'subject',
        viaRef: '54446aa0-876a-51c1-ac08-0d31321876fc',
        from: 'b05b27ff-e9cb-514f-aa61-9c8cf3c542f7',
        to: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
      }),
    ]),
  );
  const snapshot = buildSelectedDelivery(document);
  expect(
    snapshot.diagnostics.filter(({ severity }) => severity === 'error'),
  ).toEqual([]);
  const links = (id: string) =>
    halLinksFor(snapshot.hypermedia, snapshot.affordances, `route.read.${id}`);
  expect(links('db942500-8b0d-588a-ab91-4faa999c3afe')).toMatchObject({
    'ev:child-columns': { href: '/authors/{authorId}/columns' },
  });
  expect(links('82aae343-c8ab-5187-a945-0ef6d01f597f')).toMatchObject({
    'ev:child-contents': {
      href: '/authors/{authorId}/columns/{columnId}/contents',
    },
    'ev:child-license': {
      href: '/authors/{authorId}/columns/{columnId}/license',
    },
  });
  expect(links('f9f77edc-a057-52f9-a57e-f172bd0d7167')).toMatchObject({
    'ev:related': [{ href: '/authors/{authorId}', name: 'party.author' }],
  });
  expect(links('54446aa0-876a-51c1-ac08-0d31321876fc')).toMatchObject({
    'ev:open-promotion': { href: `${contentPath}/promotion` },
  });
  expect(links('677e6d80-e43f-5f90-a616-f7cd63ddb3cb')).toMatchObject({
    'ev:party': [{ href: '/authors/{authorId}', name: 'party.author' }],
  });
  expect(snapshot.openapi.paths['/authors']?.post).toBeUndefined();
  expect(
    snapshot.openapi.paths['/authors/{authorId}']?.get?.responses?.['200'],
  ).toMatchObject({
    content: { 'application/hal+json': { schema: expect.any(Object) } },
  });
  expect((snapshot.openapi.tags ?? []).map(({ name }) => name)).not.toContain(
    'flow:registration',
  );
});

it('anchors promotion but switches signing and all fulfillment operations to the order root', () => {
  const document = model();
  const domain = document.entities.find(
    ({ id }) => id === 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
  );
  if (domain?.category !== 'context') throw new Error('missing domain');
  domain.rootRefs = [
    ...(domain.rootRefs ?? []),
    '7e327288-26b4-52a4-a2aa-ff308fa05e2c',
  ];
  document.entities.push({
    ...named('thing.ad'),
    category: 'participant',
    kind: 'thing',
    contextRef: domain.id,
  });
  promotion(document, '7e327288-26b4-52a4-a2aa-ff308fa05e2c');
  expect(strictValidateDomainModel(document).issues).toEqual([]);
  const routes = buildDeliveryRoutes(document);
  const operations = routes.filter(({ method }) => method === 'POST');
  expect(operations).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        purpose: 'open',
        path: '/ads/{adId}/promotion',
        allowedPartyRoleRefs: ['c3f9e7d5-2cab-50ff-a21c-1a809933b49c'],
      }),
      expect.objectContaining({
        purpose: 'propose',
        path: '/ads/{adId}/promotion/proposal',
        allowedPartyRoleRefs: ['ca870648-c502-5b1e-acb9-2b0ddc2eea0f'],
      }),
      expect.objectContaining({
        purpose: 'sign',
        path: '/ads/{adId}/promotion/proposal/order',
        itemPath: '/orders/{contractId}',
        contextRef: 'b05b27ff-e9cb-514f-aa61-9c8cf3c542f7',
        allowedPartyRoleRefs: ['c3f9e7d5-2cab-50ff-a21c-1a809933b49c'],
      }),
    ]),
  );
  const fulfillment = routes.filter(({ entityRef }) =>
    [
      '186b3e07-8be8-5cea-ad93-f899c416d066',
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    ].includes(entityRef),
  );
  expect(fulfillment.length).toBeGreaterThan(1);
  for (const route of fulfillment.filter(({ method }) => method === 'POST'))
    expect(route.path).toMatch(/^\/orders\/\{contractId\}\//);
  expect(
    fulfillment
      .filter(({ method }) => method === 'GET')
      .map(({ path }) => path),
  ).toEqual([
    '/orders/{contractId}/payment',
    '/orders/{contractId}/payment/confirmation',
    '/payment-confirmations/{paymentConfirmationId}',
    '/payment-requests/{paymentRequestId}',
  ]);
  const snapshot = buildSelectedDelivery(document);
  const promotionPath = '/ads/{adId}/promotion';
  const ownership = Object.fromEntries(
    snapshot.routes
      .filter(
        (route) =>
          route.path === promotionPath ||
          route.path === '/promotions/{promotionId}',
      )
      .map((route) => [route.method.toLowerCase(), route]),
  );
  expect(ownership).toMatchObject({
    get: {
      path: '/promotions/{promotionId}',
      allowedPartyRoleRefs: [
        'ca870648-c502-5b1e-acb9-2b0ddc2eea0f',
        'c3f9e7d5-2cab-50ff-a21c-1a809933b49c',
      ],
    },
    post: {
      path: promotionPath,
      itemPath: '/promotions/{promotionId}',
      shape: 'singleton',
      allowedPartyRoleRefs: ['c3f9e7d5-2cab-50ff-a21c-1a809933b49c'],
    },
  });
  expect(
    snapshot.openapi.paths['/ads/{adId}/promotion/proposal/order']?.post
      ?.responses?.['201'],
  ).toMatchObject({
    headers: { Location: { schema: { format: 'uri-reference' } } },
    content: {
      'application/hal+json': {
        schema: expect.any(Object),
      },
    },
  });
  expect(
    routes.filter(({ entityRef }) =>
      namesById.get(entityRef)?.startsWith('role.'),
    ),
  ).toEqual([]);
  expect(
    routes.filter(({ entityRef }) => entityRef === named('party.sponsor').id),
  ).toEqual([
    expect.objectContaining({ method: 'GET', path: '/sponsors' }),
    expect.objectContaining({ method: 'GET', path: '/sponsors/{sponsorId}' }),
  ]);
  const selection = resolveEffectiveRoutes(document, routes);
  expect(
    selection.candidateRoutes.filter(
      ({ route }) => route.entityRef === named('party.sponsor').id,
    ),
  ).toEqual([
    expect.objectContaining({ locked: false, selected: false }),
    expect.objectContaining({ locked: false, selected: false }),
  ]);
  expect(
    new Set(
      routes
        .filter(({ entityRef }) =>
          ['rfp.', 'proposal.', 'contract.', 'request.', 'confirmation.'].some(
            (prefix) => namesById.get(entityRef)?.startsWith(prefix),
          ),
        )
        .map(({ method }) => method),
    ),
  ).toEqual(new Set(['GET', 'POST']));
});

it('keeps the same contract and fulfillment details when a second channel signs the order', () => {
  const document = model();
  promotion(document, named('thing.content').id);
  const owner = 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1';
  const details = (routes: ReturnType<typeof buildDeliveryRoutes>) =>
    routes
      .filter(
        (route) =>
          route.contextRef === owner &&
          route.method === 'GET' &&
          route.responseShape === 'item',
      )
      .map(({ id, path, parameterEntityRefs }) => ({
        id,
        path,
        parameterEntityRefs,
      }));
  const before = details(buildDeliveryRoutes(document));
  const channel = named('context.offers');
  const proposal = named('proposal.second');
  document.entities.push(
    {
      ...channel,
      category: 'context',
      kind: 'pre_contract',
      rootRefs: [proposal.id],
    },
    {
      ...proposal,
      category: 'evidence',
      kind: 'proposal',
      contextRef: channel.id,
    },
  );
  link(
    document,
    proposal.id,
    '677e6d80-e43f-5f90-a616-f7cd63ddb3cb',
    1,
    'signs',
  );
  expect(details(buildDeliveryRoutes(document, new Set([owner])))).toEqual(
    before,
  );
  const snapshot = buildSelectedDelivery(document);
  expect(details([...snapshot.routes])).toEqual(before);
  expect(
    snapshot.hypermedia.filter(
      ({ rel, sourceRouteId }) =>
        rel === 'ev:proposal' && sourceRouteId.startsWith('route.read.'),
    ),
  ).toHaveLength(2);
});
