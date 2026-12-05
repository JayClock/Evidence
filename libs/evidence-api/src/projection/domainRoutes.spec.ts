import { createModelSession } from '@evidence-poc/evidence-model-core';
import { bindStoryFlowsToRoutes } from './storyBinding.js';
import { resolveEffectiveRoutes } from './routeSelection.js';
import {
  createEmptyDomainModel,
  strictValidateDomainModel,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import { buildDeliveryRoutes } from './routes.js';
import { buildDeliveryTopology } from './topology.js';
import { buildSelectedDelivery } from '../testing/selectedRoutes.js';
import { halLinksFor } from '../hypermedia/weaver.js';
import { renderOutputs } from '../publish/manifestRenderer.js';

const identities: Record<string, string> = {
  'thing.novel': '01000003-0000-5000-8000-000000000000',
  'proposal.standard.adaptation-proposal':
    '01000004-0000-5000-8000-000000000000',
  'a-channel': 'b05b27ff-e9cb-514f-aa61-9c8cf3c542f7',
  'confirmation.payment': '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
  'context.adaptation': '93604415-a0cd-5604-a482-ded24f02fd93',
  'context.catalog': 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
  'context.offers': '5b24463f-34c0-5091-ad93-85a003dff382',
  'contract-context': 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
  'contract.contract': '261518d9-9491-57f6-a3ca-768fea4efcc3',
  'contract.order': '677e6d80-e43f-5f90-a616-f7cd63ddb3cb',
  domain: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
  'party.anonymous': 'f43514dc-53f7-55c4-a176-d4ebe3320458',
  'party.author': 'db942500-8b0d-588a-ab91-4faa999c3afe',
  'party.producer': '7646390d-2331-5b17-a2b6-842d141a49ef',
  'proposal.adapt': '3330cb4e-0087-5830-ac95-946cdf73c4df',
  'proposal.adaptation': '5141f627-776d-52fa-acb5-614c224b389c',
  'proposal.adaptation-proposal': 'ce87f324-19f5-5cc3-a9a7-ecb41e8abfbe',
  'proposal.offer': '36d5d2fe-c64c-5695-abe3-d6dfa0cfa51f',
  'proposal.proposal': 'c659f0f5-9849-5e59-ab49-4084b808c102',
  'proposal.second': '3c4721b6-88ca-54f4-ad40-3b1dc5123df4',
  'proposal.top-level': '8f20cbd8-6c9a-5d23-ad54-577d420df541',
  'request.payment': '186b3e07-8be8-5cea-ad93-f899c416d066',
  'rfp.promotion': 'c05b959e-488e-5234-afa3-a2929dce1a40',
  'role.adaptation-offerer': 'ba7b2212-79a0-59bb-a1a2-a92c2c2d880b',
  'role.advertiser': 'b87f1b7f-ae7f-5789-a4b3-86e318c4b72b',
  'role.agent': 'a1eb48fa-2bed-52e0-a783-8b8d7775a30b',
  'role.callback': 'e3d4ff8a-30f9-53d2-a28f-03de43e28592',
  'role.campaign-bidder': 'ca870648-c502-5b1e-acb9-2b0ddc2eea0f',
  'role.pricing': 'ac90415c-97ba-5cad-a166-e371c4a0d3c4',
  'role.promoter': 'c3f9e7d5-2cab-50ff-a21c-1a809933b49c',
  'role.provider': 'c6ae2ccd-a2e5-5341-af93-fbe1e4d272c6',
  'role.receipt': '77c39b00-c635-5e6f-aa78-f8a9bedaa92d',
  'thing.ad': '7e327288-26b4-52a4-a2aa-ff308fa05e2c',
  'thing.column': '82aae343-c8ab-5187-a945-0ef6d01f597f',
  'thing.content': '54446aa0-876a-51c1-ac08-0d31321876fc',
  'thing.license': 'b652d146-bc45-567b-a323-462717e6a9f8',
  'thing.tag': 'f9f77edc-a057-52f9-a57e-f172bd0d7167',
};
const byId = new Map(Object.entries(identities).map(([key, id]) => [id, key]));
const named = (key: string) => ({
  type: 'entity' as const,
  id: identities[key]!,
  key,
  name: key,
  label: key,
});

function model(): DomainModelDocument {
  const document = createEmptyDomainModel();
  document.entities.push(
    {
      ...named('domain'),
      category: 'context',
      kind: 'domain',
      rootRefs: [
        'db942500-8b0d-588a-ab91-4faa999c3afe',
        'f9f77edc-a057-52f9-a57e-f172bd0d7167',
      ],
    },
    {
      ...named('party.author'),
      category: 'participant',
      kind: 'party',
      contextRef: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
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
      contextRef: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
      lifecycle: 'creatable',
    },
    {
      ...named('thing.content'),
      category: 'participant',
      kind: 'thing',
      contextRef: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
    },
    {
      ...named('thing.tag'),
      category: 'participant',
      kind: 'thing',
      contextRef: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
    },
  );
  link(
    document,
    '82aae343-c8ab-5187-a945-0ef6d01f597f',
    'db942500-8b0d-588a-ab91-4faa999c3afe',
  );
  link(
    document,
    '54446aa0-876a-51c1-ac08-0d31321876fc',
    '82aae343-c8ab-5187-a945-0ef6d01f597f',
  );
  link(
    document,
    'f9f77edc-a057-52f9-a57e-f172bd0d7167',
    'db942500-8b0d-588a-ab91-4faa999c3afe',
  );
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
      rootRefs: ['c05b959e-488e-5234-afa3-a2929dce1a40'],
    },
    {
      ...named('contract-context'),
      category: 'context',
      kind: 'contract',
      rootRefs: ['677e6d80-e43f-5f90-a616-f7cd63ddb3cb'],
    },
    {
      ...named('rfp.promotion'),
      category: 'evidence',
      kind: 'rfp',
      contextRef: 'b05b27ff-e9cb-514f-aa61-9c8cf3c542f7',
      anchorRef,
      responsibleRoleRef: 'c3f9e7d5-2cab-50ff-a21c-1a809933b49c',
    },
    {
      ...named('proposal.proposal'),
      category: 'evidence',
      kind: 'proposal',
      contextRef: 'b05b27ff-e9cb-514f-aa61-9c8cf3c542f7',
      responsibleRoleRef: 'ca870648-c502-5b1e-acb9-2b0ddc2eea0f',
    },
    {
      ...named('contract.order'),
      category: 'evidence',
      kind: 'contract',
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
      roleRefs: [
        'b87f1b7f-ae7f-5789-a4b3-86e318c4b72b',
        'a1eb48fa-2bed-52e0-a783-8b8d7775a30b',
      ],
    },
    {
      ...named('request.payment'),
      category: 'evidence',
      kind: 'fulfillment_request',
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
      responsibleRoleRef: 'b87f1b7f-ae7f-5789-a4b3-86e318c4b72b',
    },
    {
      ...named('confirmation.payment'),
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
      responsibleRoleRef: 'a1eb48fa-2bed-52e0-a783-8b8d7775a30b',
    },
    {
      ...named('role.advertiser'),
      category: 'role',
      kind: 'party',
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
    },
    {
      ...named('role.agent'),
      category: 'role',
      kind: 'party',
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
    },
    {
      ...named('role.promoter'),
      category: 'role',
      kind: 'party',
      contextRef: 'b05b27ff-e9cb-514f-aa61-9c8cf3c542f7',
    },
    {
      ...named('role.campaign-bidder'),
      category: 'role',
      kind: 'party',
      contextRef: 'b05b27ff-e9cb-514f-aa61-9c8cf3c542f7',
    },
    {
      ...named('role.pricing'),
      category: 'role',
      kind: 'domain',
      contextRef: 'b05b27ff-e9cb-514f-aa61-9c8cf3c542f7',
    },
    {
      ...named('role.callback'),
      category: 'role',
      kind: 'third_party',
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
    },
    {
      ...named('role.receipt'),
      category: 'role',
      kind: 'evidence',
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
    },
    {
      ...named('role.provider'),
      category: 'role',
      kind: 'context',
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
    },
  );
  link(
    document,
    'db942500-8b0d-588a-ab91-4faa999c3afe',
    'b87f1b7f-ae7f-5789-a4b3-86e318c4b72b',
    1,
    'plays_role',
  );
  link(
    document,
    'f43514dc-53f7-55c4-a176-d4ebe3320458',
    'a1eb48fa-2bed-52e0-a783-8b8d7775a30b',
    1,
    'plays_role',
  );
  link(
    document,
    'db942500-8b0d-588a-ab91-4faa999c3afe',
    'c3f9e7d5-2cab-50ff-a21c-1a809933b49c',
    1,
    'plays_role',
  );
  link(
    document,
    'f43514dc-53f7-55c4-a176-d4ebe3320458',
    'ca870648-c502-5b1e-acb9-2b0ddc2eea0f',
    1,
    'plays_role',
  );
  link(document, 'c05b959e-488e-5234-afa3-a2929dce1a40', anchorRef, 1);
  link(
    document,
    'c659f0f5-9849-5e59-ab49-4084b808c102',
    'c05b959e-488e-5234-afa3-a2929dce1a40',
    1,
  );
  link(
    document,
    '677e6d80-e43f-5f90-a616-f7cd63ddb3cb',
    'c659f0f5-9849-5e59-ab49-4084b808c102',
    1,
  );
  link(
    document,
    '677e6d80-e43f-5f90-a616-f7cd63ddb3cb',
    'db942500-8b0d-588a-ab91-4faa999c3afe',
    1,
  );
  link(
    document,
    '186b3e07-8be8-5cea-ad93-f899c416d066',
    '677e6d80-e43f-5f90-a616-f7cd63ddb3cb',
    1,
  );
  link(
    document,
    '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    '186b3e07-8be8-5cea-ad93-f899c416d066',
    1,
  );
}

const proposalRef = 'ce87f324-19f5-5cc3-a9a7-ecb41e8abfbe';

function adaptation(anchorRef: string, max?: 1 | 'many') {
  const document = createEmptyDomainModel();
  document.entities.push(
    { ...named('context.catalog'), category: 'context', kind: 'domain' },
    {
      ...named(byId.get(anchorRef)!),
      category: 'participant',
      kind:
        anchorRef === 'db942500-8b0d-588a-ab91-4faa999c3afe'
          ? 'party'
          : 'thing',
      contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    },
    {
      ...named('context.offers'),
      category: 'context',
      kind: 'pre_contract',
    },
    {
      ...named(byId.get(proposalRef)!),
      category: 'evidence',
      kind: 'proposal',
      contextRef: '5b24463f-34c0-5091-ad93-85a003dff382',
      anchorRef,
      responsibleRoleRef: 'ba7b2212-79a0-59bb-a1a2-a92c2c2d880b',
    },
    {
      ...named('role.adaptation-offerer'),
      category: 'role',
      kind: 'party',
      contextRef: '5b24463f-34c0-5091-ad93-85a003dff382',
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
      rootRefs: ['261518d9-9491-57f6-a3ca-768fea4efcc3'],
    },
    {
      ...named('contract.contract'),
      category: 'evidence',
      kind: 'contract',
      contextRef: '93604415-a0cd-5604-a482-ded24f02fd93',
    },
    {
      ...named('request.payment'),
      category: 'evidence',
      kind: 'fulfillment_request',
      contextRef: '93604415-a0cd-5604-a482-ded24f02fd93',
    },
    {
      ...named('confirmation.payment'),
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      contextRef: '93604415-a0cd-5604-a482-ded24f02fd93',
    },
  );
  link(
    document,
    '7646390d-2331-5b17-a2b6-842d141a49ef',
    'ba7b2212-79a0-59bb-a1a2-a92c2c2d880b',
    1,
    'plays_role',
  );
  if (max !== undefined) link(document, proposalRef, anchorRef, max);
  link(document, '261518d9-9491-57f6-a3ca-768fea4efcc3', proposalRef, max);
  link(
    document,
    '186b3e07-8be8-5cea-ad93-f899c416d066',
    '261518d9-9491-57f6-a3ca-768fea4efcc3',
    1,
  );
  link(
    document,
    '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    '186b3e07-8be8-5cea-ad93-f899c416d066',
    1,
  );
  return document;
}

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
    trigger: { event: 'before_emit', subjectRef: '677e6d80-e43f-5f90-a616-f7cd63ddb3cb' },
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
        byId.get(entityRef)?.startsWith('role.') ||
        entityRef === 'f43514dc-53f7-55c4-a176-d4ebe3320458',
    ),
  ).toEqual([]);
  expect(
    new Set(
      routes
        .filter(({ entityRef }) =>
          ['rfp.', 'proposal.', 'contract.', 'request.', 'confirmation.'].some(
            (prefix) => byId.get(entityRef)?.startsWith(prefix),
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
    anchorRef: identities['thing.novel'],
    anchorPath: '/novels/{novelId}',
    reverseRel: 'ev:subject',
    proposalSuffix: '/adaptation-proposal',
    detailSuffix: '',
    signingSuffix: '/contract',
  },
  {
    shape: 'collection',
    max: 'many',
    anchorRef: identities['thing.novel'],
    anchorPath: '/novels/{novelId}',
    reverseRel: 'ev:subject',
    proposalSuffix: '/adaptation-proposals',
    detailSuffix: '/{proposalId}',
    signingSuffix: '/contracts',
  },
  {
    shape: 'collection',
    max: undefined,
    anchorRef: 'db942500-8b0d-588a-ab91-4faa999c3afe',
    anchorPath: '/authors/{authorId}',
    reverseRel: 'ev:party',
    proposalSuffix: '/adaptation-proposals',
    detailSuffix: '/{proposalId}',
    signingSuffix: '/contracts',
  },
] as const)('projects a $shape Proposal anchored to $anchorRef', (example) => {
  const { shape, max, anchorRef, anchorPath, reverseRel } = example;
  const snapshot = buildSelectedDelivery(adaptation(anchorRef, max));
  expect(snapshot.diagnostics).toEqual([]);

  const path = anchorPath + example.proposalSuffix;
  const itemPath = path + example.detailSuffix;
  const signPath = itemPath + example.signingSuffix;
  const post = snapshot.routes.find(
    (route) => route.path === path && route.method === 'POST',
  );
  expect(post).toMatchObject({
    purpose: 'propose',
    contextRef: '5b24463f-34c0-5091-ad93-85a003dff382',
    allowedPartyRoleRefs: ['ba7b2212-79a0-59bb-a1a2-a92c2c2d880b'],
  });
  expect(
    snapshot.routes.find(
      (route) => route.path === itemPath && route.method === 'GET',
    ),
  ).toMatchObject({
    allowedPartyRoleRefs: ['ba7b2212-79a0-59bb-a1a2-a92c2c2d880b'],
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
    [reverseRel]: [{ href: anchorPath, name: byId.get(anchorRef) }],
    'ev:sign-contract': { href: signPath },
  });

  const contractPath = '/contracts/{contractId}';
  const sign = snapshot.openapi.paths[signPath]?.post;
  expect(
    snapshot.routes.find(
      (route) => route.path === signPath && route.method === 'POST',
    ),
  ).toMatchObject({
    purpose: 'sign',
    contextRef: '93604415-a0cd-5604-a482-ded24f02fd93',
  });
  expect(sign).toMatchObject({
    responses: {
      '201': {
        headers: { Location: { schema: { format: 'uri-reference' } } },
        content: {
          'application/hal+json': {
            schema: expect.any(Object),
          },
        },
      },
    },
  });
  expect(snapshot.openapi.paths[contractPath]?.get).toBeDefined();
  const fulfillment = snapshot.routes.filter(({ entityRef }) =>
    [
      '186b3e07-8be8-5cea-ad93-f899c416d066',
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    ].includes(entityRef),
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
        from: '5b24463f-34c0-5091-ad93-85a003dff382',
        to: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      }),
    ]),
  });
  const contractService = JSON.parse(
    outputs['contexts/93604415-a0cd-5604-a482-ded24f02fd93/openapi.json'],
  );
  expect(contractService.paths[signPath]?.post).toEqual(sign);
});

it('allocates declared anchored Proposals outside the top-level namespace', () => {
  const document = adaptation(identities['thing.novel']!);
  const channel = document.entities.find(
    ({ id }) => id === '5b24463f-34c0-5091-ad93-85a003dff382',
  );
  if (channel?.category !== 'context') throw new Error('missing channel');
  const topLevelKey = 'proposal.standard.adaptation-proposal';
  const topLevelRef = identities[topLevelKey]!;
  document.entities.push({
    ...named(topLevelKey),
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

it('renames a domain party and keeps authored captures, inherited bindings and selected route IDs together', () => {
  const document = model();
  const subscriber = document.entities.find(
    ({ key }) => key === 'party.author',
  )!;
  Object.assign(subscriber, {
    key: 'party.subscriber',
    name: 'Subscriber',
    label: '订阅者',
  });
  promotion(document, subscriber.id);
  const capture = { stepRef: 'register', jsonpath: '$.account_number' };
  const asOf = '2026-01-01T00:00:00Z';
  const actorRef = identities['role.promoter']!;
  const brief = {
    id: 'brief',
    sequence: 1,
    activity: '征询',
    workObjectRef: identities['rfp.promotion']!,
    asOf,
    actorRef,
    basedOn: ['register'],
    values: {},
    pathParameters: { subscriberId: capture },
  };
  document.stories = [
    {
      type: 'story',
      id: 'main',
      kind: 'primary',
      title: '签约',
      fixtures: [
        {
          id: 'register',
          workObjectRef: subscriber.id,
          asOf,
          actorRef,
          values: {},
        },
        {
          id: 'column',
          workObjectRef: identities['thing.column']!,
          asOf,
          actorRef,
          values: {},
          pathParameters: { subscriberId: capture },
        },
      ],
      steps: [brief],
    },
    {
      type: 'story',
      id: 'late',
      kind: 'breach_branch',
      title: '再次征询',
      forkedFrom: { storyId: 'main', stepId: brief.id },
      steps: [
        {
          ...brief,
          id: 'retry',
          basedOn: ['main#brief'],
          pathParameters: {
            subscriberId: { ...capture, stepRef: 'main#register' },
          },
        },
      ],
    },
  ];
  const session = createModelSession({ document });
  const before = buildDeliveryRoutes(document);
  const register = before.find(
    (route) =>
      route.entityRef === subscriber.id && route.purpose === 'register',
  )!;
  const list = before.find(
    (route) =>
      route.entityRef === subscriber.id &&
      route.collectionRel === 'ev:subscribers',
  )!;
  expect(register.path).toBe('/subscribers');
  expect(before.find(({ purpose }) => purpose === 'open')?.path).toBe(
    '/subscribers/{subscriberId}/promotion',
  );
  const { document: renamed } = session.dispatch({
    operator: 'rename_entity',
    input: {
      entityId: subscriber.id,
      label: '用户',
      name: 'User',
      key: 'party.user',
    },
  });
  const routes = buildDeliveryRoutes(renamed);
  expect(routes.find(({ id }) => id === register.id)).toMatchObject({
    path: '/users',
    operationId: 'registerPartyUser',
  });
  expect(routes.find(({ purpose }) => purpose === 'open')?.path).toBe(
    '/users/{userId}/promotion',
  );
  const selected = resolveEffectiveRoutes(renamed, routes, {
    schemaVersion: '1.0',
    selectedOptionalRouteIds: [list.id],
  });
  expect(selected.diagnostics).toEqual([]);
  expect(
    selected.effectiveRoutes.find(({ id }) => id === list.id)?.collectionRel,
  ).toBe('ev:users');
  const [main, branch] = renamed.stories;
  expect(main!.fixtures![1]!.pathParameters).toEqual({ userId: capture });
  expect(main!.steps[0]!.pathParameters).toEqual({ userId: capture });
  expect(branch!.steps[0]!.pathParameters).toEqual({
    userId: { ...capture, stepRef: 'main#register' },
  });
  const flows = bindStoryFlowsToRoutes(renamed, routes);
  expect(flows[1]!.fixtures.every(({ inherited }) => inherited)).toBe(true);
  for (const flow of flows)
    for (const call of [...flow.fixtures, ...flow.steps])
      expect(call.route, call.bindingError).not.toBeNull();
  expect(session.undo()).toBe(true);
  expect(session.getDocument()).toEqual(document);
  expect(session.redo()).toBe(true);
  expect(session.getDocument()).toEqual(renamed);
});
