import {
  createEmptyDomainModel,
  strictValidateDomainModel,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import { buildDeliveryRoutes } from './routes.js';
import { buildDeliveryTopology } from './topology.js';
import { buildDelivery } from '../projector.js';
import { halLinksFor } from '../http/hateoasWeaver.js';

const named = (id: string) => ({
  type: 'entity' as const,
  id,
  name: id,
  label: id,
});

function model(): DomainModelDocument {
  const document = createEmptyDomainModel();
  document.entities.push(
    {
      ...named('domain'),
      category: 'context',
      kind: 'domain',
      rootRefs: ['party.author', 'thing.tag'],
    },
    {
      ...named('party.author'),
      category: 'participant',
      kind: 'party',
      contextRef: 'domain',
      lifecycle: 'creatable',
      attributes: [
        {
          name: 'display_name',
          label: 'Name',
          meaning: 'Name',
          valueType: 'string',
        },
        {
          name: 'account_number',
          label: 'Account number',
          meaning: 'Assigned by the service',
          valueType: 'id',
          source: { kind: 'result-fact' },
        },
      ],
    },
    { ...named('party.anonymous'), category: 'participant', kind: 'party' },
    {
      ...named('thing.column'),
      category: 'participant',
      kind: 'thing',
      contextRef: 'domain',
      lifecycle: 'creatable',
    },
    {
      ...named('thing.content'),
      category: 'participant',
      kind: 'thing',
      contextRef: 'domain',
    },
    {
      ...named('thing.tag'),
      category: 'participant',
      kind: 'thing',
      contextRef: 'domain',
    },
  );
  link(document, 'thing.column', 'party.author');
  link(document, 'thing.content', 'thing.column');
  link(document, 'thing.tag', 'party.author');
  return document;
}

function link(
  document: DomainModelDocument,
  sourceRef: string,
  targetRef: string,
  max: 1 | 'many' = 'many',
  kind: 'references' | 'plays_role' = 'references',
) {
  document.relationships.push({
    type: 'relationship',
    id: `relation.${sourceRef}-${targetRef}`,
    label: `${sourceRef} to ${targetRef}`,
    sourceRef,
    targetRef,
    kind,
    ...(kind === 'references' && { sourceCardinality: { min: 0, max } }),
  });
}

function promotion(document: DomainModelDocument, anchorRef: string) {
  document.entities.push(
    {
      ...named('a-channel'),
      category: 'context',
      kind: 'pre_contract',
      parentContextRef: 'contract-context',
      rootRefs: ['rfp.promotion'],
    },
    {
      ...named('contract-context'),
      category: 'context',
      kind: 'contract',
      rootRefs: ['contract.order'],
    },
    {
      ...named('rfp.promotion'),
      category: 'evidence',
      kind: 'rfp',
      contextRef: 'a-channel',
      anchorRef,
      responsibleRoleRef: 'role.advertiser',
    },
    {
      ...named('proposal.proposal'),
      category: 'evidence',
      kind: 'proposal',
      contextRef: 'a-channel',
      responsibleRoleRef: 'role.agent',
    },
    {
      ...named('contract.order'),
      category: 'evidence',
      kind: 'contract',
      contextRef: 'contract-context',
      roleRefs: ['role.advertiser', 'role.agent'],
    },
    {
      ...named('request.payment'),
      category: 'evidence',
      kind: 'fulfillment_request',
      contextRef: 'contract-context',
      responsibleRoleRef: 'role.advertiser',
    },
    {
      ...named('confirmation.payment'),
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      contextRef: 'contract-context',
      responsibleRoleRef: 'role.agent',
    },
    {
      ...named('role.advertiser'),
      category: 'role',
      kind: 'party',
      contextRef: 'contract-context',
    },
    {
      ...named('role.agent'),
      category: 'role',
      kind: 'party',
      contextRef: 'contract-context',
    },
    {
      ...named('role.pricing'),
      category: 'role',
      kind: 'domain',
      contextRef: 'a-channel',
    },
    {
      ...named('role.callback'),
      category: 'role',
      kind: 'third_party',
      contextRef: 'contract-context',
    },
    {
      ...named('role.receipt'),
      category: 'role',
      kind: 'evidence',
      contextRef: 'contract-context',
    },
    {
      ...named('role.provider'),
      category: 'role',
      kind: 'context',
      contextRef: 'contract-context',
    },
  );
  link(document, 'party.author', 'role.advertiser', 1, 'plays_role');
  link(document, 'party.anonymous', 'role.agent', 1, 'plays_role');
  link(document, 'rfp.promotion', anchorRef, 1);
  link(document, 'proposal.proposal', 'rfp.promotion', 1);
  link(document, 'contract.order', 'proposal.proposal', 1);
  link(document, 'contract.order', 'party.author', 1);
  link(document, 'request.payment', 'contract.order', 1);
  link(document, 'confirmation.payment', 'request.payment', 1);
}

it('projects explicit roots, nested collections and singletons, and registration exposure', () => {
  const document = model();
  promotion(document, 'thing.content');
  document.entities.push({
    ...named('thing.license'),
    category: 'participant',
    kind: 'thing',
    contextRef: 'domain',
    lifecycle: 'creatable',
  });
  link(document, 'thing.license', 'thing.column', 1);
  document.rules.push({
    type: 'rule',
    id: 'rule.author-registered',
    kind: 'precondition',
    label: 'Author registered',
    description: 'Check that the publication has an author account',
    contextRef: 'contract-context',
    bindings: { author: { ref: 'party.author' } },
    expression: 'has(author.account_number)',
    resultType: 'bool',
  });
  const contentPath =
    '/authors/{authorId}/columns/{columnId}/contents/{contentId}';
  const steps = [
    {
      id: 'register-author',
      actorRef: 'role.advertiser',
      workObjectRef: 'party.author',
    },
    {
      id: 'register-license',
      actorRef: 'role.provider',
      workObjectRef: 'thing.license',
    },
  ];
  document.stories.push({
    type: 'story',
    id: 'registration',
    title: 'Registration',
    kind: 'primary',
    steps: steps.map((step, index) => ({
      ...step,
      sequence: index + 1,
      activity: 'Register',
      asOf: '2026-01-01T00:00:00Z',
      basedOn: [],
      values: {},
    })),
  });
  expect(strictValidateDomainModel(document).issues).toEqual([]);
  const routes = buildDeliveryRoutes(document);
  const byId = (id: string) => routes.find((route) => route.id === id);
  expect(byId('route.register.party.author')).toMatchObject({
    method: 'POST',
    path: '/authors',
    itemPath: '/authors/{authorId}',
    allowedPartyRoleRefs: ['role.advertiser'],
    exposure: 'external',
  });
  expect(byId('route.register.thing.column')).toMatchObject({
    path: '/authors/{authorId}/columns',
    exposure: 'internal',
  });
  expect(byId('route.register.thing.license')).toMatchObject({
    path: '/authors/{authorId}/columns/{columnId}/license',
    exposure: 'internal',
    allowedPartyRoleRefs: [],
  });
  expect(byId('route.read.thing.content')).toMatchObject({
    path: contentPath,
    parameterEntityRefs: {
      authorId: 'party.author',
      columnId: 'thing.column',
      contentId: 'thing.content',
    },
  });
  expect(byId('route.read.thing.tag')?.path).toBe('/tags/{tagId}');
  expect(byId('route.register.thing.content')).toBeUndefined();
  expect(byId('route.open.rfp.promotion')?.path).toBe(
    `${contentPath}/promotion`,
  );
  expect(
    buildDeliveryRoutes(document, new Set(['a-channel'])).find(
      ({ purpose }) => purpose === 'open',
    )?.path,
  ).toBe(`${contentPath}/promotion`);
  const topology = buildDeliveryTopology(document, routes);
  expect(
    topology.services.find(({ id }) => id === 'service.domain'),
  ).toMatchObject({
    rootRefs: ['party.author', 'thing.tag'],
    kind: 'domain',
    routes: expect.arrayContaining([
      'route.register.party.author',
      'route.read.thing.content',
    ]),
  });
  expect(topology.links).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: 'subject',
        viaRef: 'party.author',
        from: 'service.contract-context',
        to: 'service.domain',
      }),
      expect.objectContaining({
        kind: 'reads',
        viaRef: 'party.author',
        from: 'service.contract-context',
        to: 'service.domain',
      }),
      expect.objectContaining({
        kind: 'subject',
        viaRef: 'thing.content',
        from: 'service.a-channel',
        to: 'service.domain',
      }),
    ]),
  );
  const snapshot = buildDelivery(document);
  expect(snapshot.diagnostics).toEqual([]);
  const links = (id: string) =>
    halLinksFor(snapshot.hypermedia, `route.read.${id}`);
  expect(links('party.author')).toMatchObject({
    columns: { href: '/authors/{authorId}/columns', method: 'GET' },
  });
  expect(links('thing.column')).toMatchObject({
    contents: {
      href: '/authors/{authorId}/columns/{columnId}/contents',
      method: 'GET',
    },
    license: {
      href: '/authors/{authorId}/columns/{columnId}/license',
      method: 'GET',
    },
  });
  expect(links('thing.tag')).toMatchObject({
    'related:party.author': { href: '/authors/{authorId}', method: 'GET' },
  });
  expect(links('thing.content')).toMatchObject({
    'next:rfp.promotion': { href: `${contentPath}/promotion`, method: 'POST' },
  });
  expect(links('contract.order')).toMatchObject({
    'party:party.author': { href: '/authors/{authorId}', method: 'GET' },
  });
  expect(
    snapshot.openapi.paths['/authors']?.post?.responses?.['201'],
  ).toMatchObject({
    headers: { Location: { 'x-evidence-uri-template': '/authors/{authorId}' } },
    content: {
      'application/hal+json': {
        'x-evidence-link-templates': { self: { href: '/authors/{authorId}' } },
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
  const domain = document.entities.find(({ id }) => id === 'domain');
  if (domain?.category !== 'context') throw new Error('missing domain');
  delete domain.rootRefs;
  document.entities.push({
    ...named('thing.ad'),
    category: 'participant',
    kind: 'thing',
    contextRef: domain.id,
  });
  promotion(document, 'thing.ad');
  expect(strictValidateDomainModel(document).issues).toEqual([]);
  const routes = buildDeliveryRoutes(document);
  const operations = routes.filter(({ method }) => method === 'POST');
  expect(operations).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        purpose: 'open',
        path: '/ads/{adId}/promotion',
        allowedPartyRoleRefs: ['role.advertiser'],
      }),
      expect.objectContaining({
        purpose: 'propose',
        path: '/ads/{adId}/promotion/proposal',
        allowedPartyRoleRefs: ['role.agent'],
      }),
      expect.objectContaining({
        purpose: 'sign',
        path: '/ads/{adId}/promotion/proposal/order',
        itemPath: '/orders/{orderId}',
        contextRef: 'contract-context',
      }),
    ]),
  );
  const fulfillment = routes.filter(({ entityRef }) =>
    ['request.payment', 'confirmation.payment'].includes(entityRef),
  );
  expect(fulfillment.length).toBeGreaterThan(1);
  for (const route of fulfillment)
    expect(route.path).toMatch(/^\/orders\/\{orderId\}\//);
  const snapshot = buildDelivery(document);
  expect(
    snapshot.openapi.paths['/ads/{adId}/promotion/proposal/order']?.post
      ?.responses?.['201'],
  ).toMatchObject({
    headers: { Location: { 'x-evidence-uri-template': '/orders/{orderId}' } },
    content: {
      'application/hal+json': {
        'x-evidence-link-templates': { self: { href: '/orders/{orderId}' } },
      },
    },
  });
  expect(
    routes.filter(
      ({ entityRef }) =>
        entityRef.startsWith('role.') || entityRef === 'party.anonymous',
    ),
  ).toEqual([]);
  expect(
    new Set(
      routes
        .filter(({ entityRef }) =>
          ['rfp.', 'proposal.', 'contract.', 'request.', 'confirmation.'].some(
            (prefix) => entityRef.startsWith(prefix),
          ),
        )
        .map(({ method }) => method),
    ),
  ).toEqual(new Set(['GET', 'POST']));
});
