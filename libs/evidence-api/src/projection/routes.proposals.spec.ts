import { halLinksFor } from '../hypermedia/weaver.js';
import { releaseFilesOf } from '../publish/releaseFiles.js';
import { buildSelectedDelivery } from '../testing/selectedRoutes.js';
import {
  adaptation,
  byId,
  identities,
  named,
  proposalRef,
} from '../../tests/support/domainRoutesFixtures.js';
import { buildDeliveryRoutes } from './routes.js';

it('keeps a multi-subject proposal top-level and projects a required ID list', () => {
  const targetRef = identities['thing.novel'];
  const document = adaptation(targetRef, 'many');
  document.relationships.find(
    (edge) => edge.sourceRef === proposalRef && edge.targetRef === targetRef,
  )!.targetCardinality = { min: 1, max: 'many' };
  const snapshot = buildSelectedDelivery(document);
  const route = snapshot.routes.find(({ purpose }) => purpose === 'propose');
  expect(route).toMatchObject({
    path: '/adaptation-proposals',
    fields: expect.arrayContaining([
      expect.objectContaining({
        name: 'novel_ids',
        valueType: 'list',
        required: true,
      }),
    ]),
  });
  expect(snapshot.openapi.paths['/adaptation-proposals']?.post).toMatchObject({
    requestBody: {
      content: {
        'application/json': {
          schema: {
            properties: {
              novel_ids: { type: 'array', minItems: 1, uniqueItems: true },
            },
          },
        },
      },
    },
  });
});

it.each([false, true])(
  'opens a counter-inquiry and signs only its final proposal with caller-supplied terms (reversed: %s)',
  (reverse) => {
    const document = adaptation(identities['thing.novel'], 'many');
    const proposal = document.entities.find(({ id }) => id === proposalRef)!;
    if (proposal.category !== 'evidence') throw new Error('Missing proposal');
    const counter = {
      ...proposal,
      id: 'db42d2b2-6942-5761-8c9f-6592d2a2b44b',
      kind: 'rfp' as const,
      key: 'rfp.counter-inquiry',
      name: 'Counter Inquiry',
      label: '还价单',
      attributes: [
        {
          name: 'unit_price',
          label: '单价',
          meaning: '成交金额',
          valueType: 'int' as const,
          required: true,
        },
      ],
    };
    document.entities.push(counter);
    const contract = document.entities.find(
      ({ category, kind }) => category === 'evidence' && kind === 'contract',
    )!;
    if (contract.category !== 'evidence') throw new Error('Missing contract');
    contract.attributes = [
      ...(contract.attributes ?? []),
      counter.attributes[0]!,
    ];
    const final = {
      ...proposal,
      id: '452a40d3-d899-5f0e-a9cd-a3695ffa395f',
      key: 'proposal.final-offer',
      name: 'Final Offer',
    };
    document.entities.push(final);
    const signing = document.relationships.find(
      ({ kind }) => kind === 'signs',
    )!;
    signing.sourceRef = final.id;
    document.relationships.push({
      type: 'relationship',
      kind: 'references',
      id: 'relation.final',
      sourceRef: final.id,
      targetRef: counter.id,
      label: '最终报价',
    });
    document.relationships.push({
      type: 'relationship',
      kind: 'references',
      id: 'relation.counter-proposal',
      sourceRef: counter.id,
      targetRef: proposalRef,
      label: '回应上一轮',
    });
    if (reverse) {
      document.entities.reverse();
      document.relationships.reverse();
    }
    const snapshot = buildSelectedDelivery(document);
    const routes = buildDeliveryRoutes(document);
    expect(routes.find(({ purpose }) => purpose === 'open')).toMatchObject({
      path: '/adaptation-proposals/{adaptationProposalId}/counter-inquiries',
      channelBasisRef: proposalRef,
    });
    const mediated = routes.filter(
      ({ purpose, channelBasisRef }) => purpose === 'sign' && channelBasisRef,
    );
    expect(mediated).toMatchObject([
      {
        channelBasisRef: final.id,
        fields: expect.arrayContaining([
          expect.objectContaining({ name: 'unit_price', reason: 'caller' }),
        ]),
      },
    ]);
    expect(mediated[0]!.path).toBe('/final-offers/{finalOfferId}/contracts');
    expect(
      routes.find(({ id }) => id === `route.sign.${contract.id}`)?.fields,
    ).toContainEqual(
      expect.objectContaining({ name: 'unit_price', reason: 'caller' }),
    );
    expect(
      halLinksFor(
        snapshot.hypermedia,
        snapshot.affordances,
        `route.read.${counter.id}`,
      ),
    ).toMatchObject({
      'ev:proposal': { href: '/adaptation-proposals/{adaptationProposalId}' },
    });
    expect(
      halLinksFor(
        snapshot.hypermedia,
        snapshot.affordances,
        `route.read.${contract.id}`,
      ),
    ).toMatchObject({
      'ev:proposal': { href: '/final-offers/{finalOfferId}' },
    });
  },
);

it.each([
  {
    shape: 'singleton',
    max: 1,
    anchorRef: identities['thing.novel'],
    anchorPath: '/novels/{novelId}',
    reverseRel: 'ev:subject',
    proposalSuffix: '/adaptation-proposal',
    signingSuffix: '/contract',
  },
  {
    shape: 'collection',
    max: 'many',
    anchorRef: identities['thing.novel'],
    anchorPath: '/novels/{novelId}',
    reverseRel: 'ev:subject',
    proposalSuffix: '/adaptation-proposals',
    signingSuffix: '/contracts',
  },
  {
    shape: 'collection',
    max: undefined,
    anchorRef: 'db942500-8b0d-588a-ab91-4faa999c3afe',
    anchorPath: '/authors/{authorId}',
    reverseRel: 'ev:party',
    proposalSuffix: '/adaptation-proposals',
    signingSuffix: '/contracts',
  },
] as const)('projects a $shape Proposal anchored to $anchorRef', (example) => {
  const { shape, max, anchorRef, anchorPath, reverseRel } = example;
  const document = adaptation(anchorRef, max);
  const snapshot = buildSelectedDelivery(document);
  expect(
    snapshot.diagnostics.filter(({ severity }) => severity === 'error'),
  ).toEqual([]);

  const path = anchorPath + example.proposalSuffix;
  const itemPath = '/adaptation-proposals/{adaptationProposalId}';
  const signPath =
    (shape === 'singleton' ? path : itemPath) + example.signingSuffix;
  const post = snapshot.routes.find(
    (route) => route.path === path && route.method === 'POST',
  );
  expect(post).toMatchObject({
    itemPath,
    shape,
    purpose: 'propose',
    contextRef: '5b24463f-34c0-5091-ad93-85a003dff382',
    allowedPartyRoleRefs: ['ba7b2212-79a0-59bb-a1a2-a92c2c2d880b'],
    lineageRefs: [anchorRef],
    causalPredecessors: [],
  });
  if (shape === 'singleton')
    expect(post?.uniquenessScope).toMatchObject({
      parentEntityRefs: [anchorRef],
      entityRef: proposalRef,
      conflictStatus: 409,
    });
  else expect(post?.uniquenessScope).toBeUndefined();
  expect(
    snapshot.routes.find(
      (route) => route.path === itemPath && route.method === 'GET',
    ),
  ).toMatchObject({
    allowedPartyRoleRefs: ['ba7b2212-79a0-59bb-a1a2-a92c2c2d880b'],
  });
  expect(
    snapshot.routes.find(({ id }) => id === `route.list.${proposalRef}`)?.path,
  ).toBe('/adaptation-proposals');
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
    contextRef: '5b24463f-34c0-5091-ad93-85a003dff382',
    allowedPartyRoleRefs: ['ba7b2212-79a0-59bb-a1a2-a92c2c2d880b'],
    lineageRefs: expect.arrayContaining([proposalRef]),
    causalPredecessors: [proposalRef],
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
  const contractRoutes = buildDeliveryRoutes(
    document,
    new Set(['93604415-a0cd-5604-a482-ded24f02fd93']),
  );
  expect(contractRoutes.map(({ path }) => path)).not.toContain(signPath);
  expect(contractRoutes.map(({ path }) => path)).not.toContain(itemPath);
  expect(contractRoutes.map(({ method, path }) => `${method} ${path}`)).toEqual(
    expect.arrayContaining(['POST /contracts', `GET ${contractPath}`]),
  );
  expect(
    contractRoutes.some(({ id }) => id.startsWith('route.sign-from-')),
  ).toBe(false);
  const fulfillment = snapshot.routes.filter(({ entityRef }) =>
    [
      '186b3e07-8be8-5cea-ad93-f899c416d066',
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    ].includes(entityRef),
  );
  expect(fulfillment.length).toBeGreaterThan(1);
  for (const route of fulfillment.filter(({ method }) => method === 'POST')) {
    expect(route.path.startsWith(`${contractPath}/`)).toBe(true);
  }
  expect(
    fulfillment
      .filter(({ method }) => method === 'GET')
      .map(({ path }) => path),
  ).toEqual([
    '/contracts/{contractId}/payment',
    '/contracts/{contractId}/payment/confirmation',
    '/payment-confirmations/{paymentConfirmationId}',
    '/payment-requests/{paymentRequestId}',
  ]);

  const outputs = releaseFilesOf(snapshot);
  expect(
    JSON.parse(outputs.find(({ path }) => path === 'topology.json')!.content),
  ).toMatchObject({
    links: expect.arrayContaining([
      expect.objectContaining({
        kind: 'subject',
        viaRef: anchorRef,
        from: '5b24463f-34c0-5091-ad93-85a003dff382',
        to: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      }),
    ]),
  });
  const pathItemRef = JSON.parse(
    outputs.find(({ path }) => path === 'openapi.json')!.content,
  ).paths[signPath].$ref;
  const pathItem = JSON.parse(
    outputs.find(({ path }) => path === pathItemRef.slice(2))!.content,
  );
  expect(pathItem.post.operationId).toBe(sign?.operationId);
});

it('allocates collection Proposal roots together while keeping their anchored entrance', () => {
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
      .map(({ entityRef, path, itemPath }) => ({ entityRef, path, itemPath }));
  expect(proposals()).toEqual([
    {
      entityRef: proposalRef,
      path: '/novels/{novelId}/adaptation-proposals',
      itemPath: expect.stringMatching(
        /^\/adaptation-proposal-proposals-\w+\/\{adaptationProposalProposalId\}$/,
      ),
    },
    {
      entityRef: topLevelRef,
      path: expect.stringMatching(/^\/adaptation-proposal-proposals-\w+$/),
      itemPath: expect.stringMatching(
        /^\/adaptation-proposal-proposals-\w+\/\{adaptationProposalProposalId\}$/,
      ),
    },
  ]);
  expect(new Set(proposals().map(({ itemPath }) => itemPath)).size).toBe(2);

  channel.rootRefs = [topLevelRef];
  expect(proposals()).toEqual([
    {
      entityRef: topLevelRef,
      path: expect.stringMatching(/^\/adaptation-proposal-proposals-\w+$/),
      itemPath: expect.stringMatching(
        /^\/adaptation-proposal-proposals-\w+\/\{adaptationProposalProposalId\}$/,
      ),
    },
  ]);
});
