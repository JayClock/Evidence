import { strictValidateDomainModel } from '@evidence-poc/evidence-schema';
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
import { buildDeliveryTopology } from './topology.js';

it('projects explicit roots, nested collections and singletons, and registration exposure', () => {
  const document = model();
  promotion(document, '54446aa0-876a-51c1-ac08-0d31321876fc');
  document.entities.push({
    ...named('thing.license'),
    category: 'participant',
    kind: 'thing',
    contextRef: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
    lifecycle: 'creatable',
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
      actorRef: 'c6ae2ccd-a2e5-5341-af93-fbe1e4d272c6',
      workObjectRef: 'b652d146-bc45-567b-a323-462717e6a9f8',
    },
  ];
  document.stories.push({
    type: 'story',
    id: 'registration',
    title: 'Registration',
    kind: 'primary',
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
        values: {},
      },
    ],
  });
  expect(strictValidateDomainModel(document).issues).toEqual([]);
  const routes = buildDeliveryRoutes(document);
  const byId = (id: string) => routes.find((route) => route.id === id);
  expect(
    byId('route.register.db942500-8b0d-588a-ab91-4faa999c3afe'),
  ).toMatchObject({
    method: 'POST',
    path: '/authors',
    itemPath: '/authors/{authorId}',
    allowedPartyRoleRefs: ['b87f1b7f-ae7f-5789-a4b3-86e318c4b72b'],
    exposure: 'external',
  });
  expect(
    byId('route.register.82aae343-c8ab-5187-a945-0ef6d01f597f'),
  ).toMatchObject({
    path: '/authors/{authorId}/columns',
    exposure: 'internal',
  });
  expect(
    byId('route.register.b652d146-bc45-567b-a323-462717e6a9f8'),
  ).toMatchObject({
    path: '/authors/{authorId}/columns/{columnId}/license',
    exposure: 'internal',
    allowedPartyRoleRefs: [],
  });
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
  expect(
    byId('route.register.54446aa0-876a-51c1-ac08-0d31321876fc'),
  ).toBeUndefined();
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
      'f9f77edc-a057-52f9-a57e-f172bd0d7167',
    ],
    kind: 'domain',
    routes: expect.arrayContaining([
      'route.register.db942500-8b0d-588a-ab91-4faa999c3afe',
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
  expect(snapshot.diagnostics).toEqual([]);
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
  expect(
    snapshot.openapi.paths['/authors']?.post?.responses?.['201'],
  ).toMatchObject({
    headers: { Location: { schema: { format: 'uri-reference' } } },
    content: {
      'application/hal+json': {
        schema: expect.any(Object),
      },
    },
  });
  const registration = snapshot.openapi.paths['/authors']?.post;
  expect(registration?.requestBody).toMatchObject({
    content: {
      'application/json': {
        schema: {
          additionalProperties: false,
          properties: { display_name: { type: 'string' } },
        },
      },
    },
  });
  expect(registration?.requestBody).not.toHaveProperty([
    'content',
    'application/json',
    'schema',
    'properties',
    'account_number',
  ]);
});

it('anchors promotion but switches signing and all fulfillment operations to the order root', () => {
  const document = model();
  const domain = document.entities.find(
    ({ id }) => id === 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
  );
  if (domain?.category !== 'context') throw new Error('missing domain');
  delete domain.rootRefs;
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
        itemPath: '/orders/{orderId}',
        contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
        allowedPartyRoleRefs: [
          'b87f1b7f-ae7f-5789-a4b3-86e318c4b72b',
          'a1eb48fa-2bed-52e0-a783-8b8d7775a30b',
        ],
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
  for (const route of fulfillment)
    expect(route.path).toMatch(/^\/orders\/\{orderId\}\//);
  const snapshot = buildSelectedDelivery(document);
  const promotionPath = '/ads/{adId}/promotion';
  const ownership = Object.fromEntries(
    snapshot.routes
      .filter((route) => route.path === promotionPath)
      .map((route) => [route.method.toLowerCase(), route]),
  );
  expect(ownership).toMatchObject({
    get: {
      allowedPartyRoleRefs: [
        'ca870648-c502-5b1e-acb9-2b0ddc2eea0f',
        'c3f9e7d5-2cab-50ff-a21c-1a809933b49c',
      ],
    },
    post: {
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
    routes.filter(
      ({ entityRef }) =>
        namesById.get(entityRef)?.startsWith('role.') ||
        entityRef === 'f43514dc-53f7-55c4-a176-d4ebe3320458',
    ),
  ).toEqual([]);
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
