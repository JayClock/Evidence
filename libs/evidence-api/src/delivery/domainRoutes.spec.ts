import {
  createEmptyDomainModel,
  strictValidateDomainModel,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import { buildDeliveryRoutes } from './routes.js';
import { buildDeliveryTopology } from './topology.js';
import { buildDelivery } from '../projector.js';
import { halLinksFor } from '../http/hateoasWeaver.js';
import { renderOutputs } from '../renderer/outputRenderer.js';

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
      responsibleRoleRef: 'role.promoter',
    },
    {
      ...named('proposal.proposal'),
      category: 'evidence',
      kind: 'proposal',
      contextRef: 'a-channel',
      responsibleRoleRef: 'role.campaign-bidder',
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
      ...named('role.promoter'),
      category: 'role',
      kind: 'party',
      contextRef: 'a-channel',
    },
    {
      ...named('role.campaign-bidder'),
      category: 'role',
      kind: 'party',
      contextRef: 'a-channel',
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
  link(document, 'party.author', 'role.promoter', 1, 'plays_role');
  link(document, 'party.anonymous', 'role.campaign-bidder', 1, 'plays_role');
  link(document, 'rfp.promotion', anchorRef, 1);
  link(document, 'proposal.proposal', 'rfp.promotion', 1);
  link(document, 'contract.order', 'proposal.proposal', 1);
  link(document, 'contract.order', 'party.author', 1);
  link(document, 'request.payment', 'contract.order', 1);
  link(document, 'confirmation.payment', 'request.payment', 1);
}

const proposalRef = 'proposal.adaptation-proposal';

function adaptation(anchorRef: string, max?: 1 | 'many') {
  const document = createEmptyDomainModel();
  document.entities.push(
    { ...named('context.catalog'), category: 'context', kind: 'domain' },
    {
      ...named(anchorRef),
      category: 'participant',
      kind: anchorRef === 'party.author' ? 'party' : 'thing',
      contextRef: 'context.catalog',
    },
    {
      ...named('context.offers'),
      category: 'context',
      kind: 'pre_contract',
      parentContextRef: 'context.adaptation',
    },
    {
      ...named(proposalRef),
      category: 'evidence',
      kind: 'proposal',
      contextRef: 'context.offers',
      anchorRef,
      responsibleRoleRef: 'role.adaptation-offerer',
    },
    {
      ...named('role.adaptation-offerer'),
      category: 'role',
      kind: 'party',
      contextRef: 'context.offers',
    },
    {
      ...named('party.producer'),
      category: 'participant',
      kind: 'party',
    },
    {
      ...named('context.adaptation'),
      category: 'context',
      kind: 'contract',
      rootRefs: ['contract.contract'],
    },
    {
      ...named('contract.contract'),
      category: 'evidence',
      kind: 'contract',
      contextRef: 'context.adaptation',
    },
    {
      ...named('request.payment'),
      category: 'evidence',
      kind: 'fulfillment_request',
      contextRef: 'context.adaptation',
    },
    {
      ...named('confirmation.payment'),
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      contextRef: 'context.adaptation',
    },
  );
  link(document, 'party.producer', 'role.adaptation-offerer', 1, 'plays_role');
  if (max !== undefined) link(document, proposalRef, anchorRef, max);
  link(document, 'contract.contract', proposalRef, max);
  link(document, 'request.payment', 'contract.contract', 1);
  link(document, 'confirmation.payment', 'request.payment', 1);
  return document;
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
    halLinksFor(snapshot.hypermedia, snapshot.affordances, `route.read.${id}`);
  expect(links('party.author')).toMatchObject({
    'ev:child-columns': { href: '/authors/{authorId}/columns' },
  });
  expect(links('thing.column')).toMatchObject({
    'ev:child-contents': {
      href: '/authors/{authorId}/columns/{columnId}/contents',
    },
    'ev:child-license': {
      href: '/authors/{authorId}/columns/{columnId}/license',
    },
  });
  expect(links('thing.tag')).toMatchObject({
    'ev:related': [{ href: '/authors/{authorId}', name: 'party.author' }],
  });
  expect(links('thing.content')).toMatchObject({
    'ev:open-promotion': { href: `${contentPath}/promotion` },
  });
  expect(links('contract.order')).toMatchObject({
    'ev:party': [{ href: '/authors/{authorId}', name: 'party.author' }],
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
        allowedPartyRoleRefs: ['role.promoter'],
      }),
      expect.objectContaining({
        purpose: 'propose',
        path: '/ads/{adId}/promotion/proposal',
        allowedPartyRoleRefs: ['role.campaign-bidder'],
      }),
      expect.objectContaining({
        purpose: 'sign',
        path: '/ads/{adId}/promotion/proposal/order',
        itemPath: '/orders/{orderId}',
        contextRef: 'contract-context',
        allowedPartyRoleRefs: ['role.advertiser', 'role.agent'],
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
  const promotionPath = '/ads/{adId}/promotion';
  expect(snapshot.openapi.paths[promotionPath]).toMatchObject({
    get: {
      'x-evidence-allowed-party-roles': [
        'role.campaign-bidder',
        'role.promoter',
      ],
    },
    post: { 'x-evidence-allowed-party-roles': ['role.promoter'] },
  });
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

it.each([
  {
    shape: 'singleton',
    max: 1,
    anchorRef: 'thing.novel',
    anchorPath: '/novels/{novelId}',
    reverseRel: 'ev:subject',
    proposalSuffix: '/adaptation-proposal',
    detailSuffix: '',
    signingSuffix: '/contract',
  },
  {
    shape: 'collection',
    max: 'many',
    anchorRef: 'thing.novel',
    anchorPath: '/novels/{novelId}',
    reverseRel: 'ev:subject',
    proposalSuffix: '/adaptation-proposals',
    detailSuffix: '/{proposalId}',
    signingSuffix: '/contracts',
  },
  {
    shape: 'collection',
    max: undefined,
    anchorRef: 'party.author',
    anchorPath: '/authors/{authorId}',
    reverseRel: 'ev:party',
    proposalSuffix: '/adaptation-proposals',
    detailSuffix: '/{proposalId}',
    signingSuffix: '/contracts',
  },
] as const)('projects a $shape Proposal anchored to $anchorRef', (example) => {
  const { shape, max, anchorRef, anchorPath, reverseRel } = example;
  const snapshot = buildDelivery(adaptation(anchorRef, max));
  expect(snapshot.diagnostics).toEqual([]);

  const path = anchorPath + example.proposalSuffix;
  const itemPath = path + example.detailSuffix;
  const signPath = itemPath + example.signingSuffix;
  const post = snapshot.openapi.paths[path]?.post;
  expect(post).toMatchObject({
    'x-evidence-purpose': 'propose',
    'x-evidence-service': 'service.offers',
    'x-evidence-allowed-party-roles': ['role.adaptation-offerer'],
  });
  expect(snapshot.openapi.paths[itemPath]?.get).toMatchObject({
    'x-evidence-allowed-party-roles': ['role.adaptation-offerer'],
  });
  expect(
    snapshot.routes.find(({ id }) => id === `route.list.${proposalRef}`)?.path,
  ).toBe(shape === 'collection' ? path : undefined);
  const links = (id: string) =>
    halLinksFor(snapshot.hypermedia, snapshot.affordances, `route.read.${id}`);
  expect(links(anchorRef)).toMatchObject({
    'ev:propose-adaptation-proposal': { href: path },
  });
  expect(links(proposalRef)).toMatchObject({
    [reverseRel]: [{ href: anchorPath, name: anchorRef }],
    'ev:sign-contract': { href: signPath },
  });

  const contractPath = '/contracts/{contractId}';
  const sign = snapshot.openapi.paths[signPath]?.post;
  expect(sign).toMatchObject({
    'x-evidence-purpose': 'sign',
    'x-evidence-service': 'service.adaptation',
    responses: {
      '201': {
        headers: { Location: { 'x-evidence-uri-template': contractPath } },
        content: {
          'application/hal+json': {
            'x-evidence-link-templates': { self: { href: contractPath } },
          },
        },
      },
    },
  });
  expect(snapshot.openapi.paths[contractPath]?.get).toBeDefined();
  const fulfillment = snapshot.routes.filter(({ entityRef }) =>
    ['request.payment', 'confirmation.payment'].includes(entityRef),
  );
  expect(fulfillment.length).toBeGreaterThan(1);
  for (const route of fulfillment) {
    expect(route.path.startsWith(`${contractPath}/`)).toBe(true);
  }

  const outputs = renderOutputs(snapshot);
  expect(JSON.parse(outputs['topology.json'])).toMatchObject({
    links: expect.arrayContaining([
      expect.objectContaining({
        kind: 'subject',
        viaRef: anchorRef,
        from: 'service.offers',
        to: 'service.catalog',
      }),
    ]),
  });
  const contractService = JSON.parse(
    outputs['services/service.adaptation/openapi.json'],
  );
  expect(contractService.paths[signPath]?.post).toEqual(sign);
});

it('allocates declared anchored Proposals outside the top-level namespace', () => {
  const document = adaptation('thing.novel');
  const channel = document.entities.find(({ id }) => id === 'context.offers');
  if (channel?.category !== 'context') throw new Error('missing channel');
  const topLevelRef = 'proposal.standard.adaptation-proposal';
  document.entities.push({
    ...named(topLevelRef),
    category: 'evidence',
    kind: 'proposal',
    contextRef: channel.id,
  });
  channel.rootRefs = [proposalRef, topLevelRef];
  const proposals = () =>
    buildDeliveryRoutes(document, new Set([channel.id]))
      .filter(({ purpose }) => purpose === 'propose')
      .map(({ entityRef, path }) => [entityRef, path]);
  expect(proposals()).toEqual([
    [proposalRef, '/novels/{novelId}/adaptation-proposals'],
    [topLevelRef, '/adaptation-proposals'],
  ]);

  channel.rootRefs = [topLevelRef];
  expect(proposals()).toEqual([[topLevelRef, '/adaptation-proposals']]);
});
