import { readModelRoot } from '@evidence-poc/evidence-model-io';
import { API_FIXTURES } from '../testing/fixtures.js';
import {
  buildSelectedDelivery,
  buildSelectedProjection,
} from '../testing/selectedRoutes.js';
import { loadModelFromDocument } from '../model/modelIndex.js';
import { EVIDENCE_CURIE, halLinksFor } from './format.js';
import { resolveRuntimeHypermedia } from './runtime/links.js';

const linksFor = (
  { hypermedia, affordances }: ReturnType<typeof buildSelectedDelivery>,
  routeId: string,
) => halLinksFor(hypermedia, affordances, routeId);
import { procurementEvolution } from '../testing/procurement.js';
import { operationFor } from '../testing/contract.js';
import { sharedConfirmationModel } from '../testing/fulfillment.js';

it('keeps branch links, HAL responses and journeys consistent without imposing a sequence', () => {
  const document = procurementEvolution()[3]!;
  const snapshot = buildSelectedDelivery(document);
  const paymentId = 'route.confirm.462c8452-5d3d-53b2-a9a6-e4450c3c83f1';
  const links = linksFor(snapshot, paymentId);
  expect(Object.keys(links).sort()).toEqual([
    'curies',
    'ev:capability-payment-proof',
    'ev:request',
    'ev:request-delivery',
    'ev:request-invoicing',
    'self',
  ]);
  expect(links.curies).toEqual([EVIDENCE_CURIE]);
  const operation = operationFor(snapshot, paymentId);
  expect(
    operation.responses['201']!.content!['application/hal+json'],
  ).toMatchObject({
    schema: expect.any(Object),
  });
  const routeIds = new Set(snapshot.routes.map((route) => route.id));
  const stepIds = new Set(snapshot.journeys.map((step) => step.id));
  for (const link of snapshot.hypermedia) {
    expect(routeIds.has(link.sourceRouteId)).toBe(true);
    expect(routeIds.has(link.targetRouteId)).toBe(true);
    const target = snapshot.routes.find(
      (route) => route.id === link.targetRouteId,
    )!;
    expect(link.href).toBe(target.path);
    expect(target.method).toBe('GET');
    expect(link).not.toHaveProperty('method');
  }
  for (const step of snapshot.journeys)
    for (const next of step.nextPossibleSteps)
      expect(stepIds.has(next)).toBe(true);
  // Reversing a modeled dependency changes navigation, not an assumed business order.
  const reversed = structuredClone(document);
  const edge = reversed.relationships.find(
    (edge) =>
      edge.sourceRef === '56f272c4-3923-57fe-a3a8-63d6189daea8' &&
      edge.targetRef === '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
  )!;
  [edge.sourceRef, edge.targetRef] = [edge.targetRef, edge.sourceRef];
  const changed = buildSelectedDelivery(reversed);
  expect(linksFor(changed, paymentId)).not.toHaveProperty(
    'ev:request-delivery',
  );
  expect(
    linksFor(changed, 'route.request.56f272c4-3923-57fe-a3a8-63d6189daea8'),
  ).toHaveProperty('ev:confirm-payment');
  // A cycle is a valid graph of possibilities; it must terminate deterministically.
  reversed.relationships.push({
    ...edge,
    id: 'relation.cycle',
    sourceRef: '56f272c4-3923-57fe-a3a8-63d6189daea8',
    targetRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
  });
  const cyclic = buildSelectedDelivery(reversed);
  expect(cyclic.journeys).toEqual(buildSelectedDelivery(reversed).journeys);
  expect(linksFor(cyclic, paymentId)).toHaveProperty('ev:request-delivery');
});

it('moves possible navigation and journeys when a prerequisite changes', async () => {
  const { document } = await readModelRoot(`${API_FIXTURES}full-lifecycle/fm`);
  const before = buildSelectedDelivery(document);
  const changed = {
    ...document,
    relationships: document.relationships.map((edge) =>
      edge.id === 'relation.contract-precedes-delivery-request'
        ? { ...edge, targetRef: '3625d3a3-dedc-5dee-86b0-05af5d63dac2' }
        : edge,
    ),
  };
  const after = buildSelectedDelivery(changed);
  const target = 'route.request.3010ffdf-64e4-54fa-92fc-6a66f945b326';
  expect(before.affordances).toContainEqual(
    expect.objectContaining({
      sourceRouteId: 'route.sign.25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
      targetRouteId: target,
    }),
  );
  expect(after.affordances).not.toContainEqual(
    expect.objectContaining({
      sourceRouteId: 'route.sign.25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
      targetRouteId: target,
    }),
  );
  expect(after.affordances).toContainEqual(
    expect.objectContaining({
      sourceRouteId: 'route.confirm.3625d3a3-dedc-5dee-86b0-05af5d63dac2',
      targetRouteId: target,
    }),
  );
  const payment = after.journeys.find(
    (step) =>
      step.routeId === 'route.confirm.3625d3a3-dedc-5dee-86b0-05af5d63dac2',
  )!;
  const delivery = after.journeys.find((step) => step.routeId === target)!;
  expect(payment.nextPossibleSteps).toContain(delivery.id);
  expect(
    after.hypermedia.filter(({ rel }) => rel === 'ev:capability-payment-proof'),
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        rel: 'ev:capability-payment-proof',
        targetRouteId: 'route.read.dd19c516-4b69-5212-b87e-d89177192dff',
        cardinality: 'many',
        name: 'confirmation.wechat-payment',
      }),
    ]),
  );
  expect(
    after.affordances.every(({ rel }) => !rel.startsWith('ev:capability-')),
  ).toBe(true);
});

it('uses final overlay paths, keeps templates explicit, and never fabricates links from an empty graph', async () => {
  const { document } = await readModelRoot(`${API_FIXTURES}full-lifecycle/fm`);
  const result = buildSelectedProjection({
    index: loadModelFromDocument(document).index!,
    design: {
      routes: [
        {
          id: 'route.request.3010ffdf-64e4-54fa-92fc-6a66f945b326',
          path: '/custom/{contractId}/delivery/request',
        },
      ],
    },
  }).projection;
  expect(
    linksFor(result, 'route.sign.25cc1ca8-aa76-5b05-9b4f-cc85b10747f4'),
  ).toMatchObject({
    'ev:request-delivery': {
      href: '/custom/{contractId}/delivery/request',
      templated: true,
    },
  });
  const empty = buildSelectedDelivery({ ...document, relationships: [] });
  expect(
    empty.hypermedia.every(
      ({ rel }) => rel === 'self' || rel === 'ev:contract',
    ),
  ).toBe(true);
  for (const route of result.routes) {
    const { responses } = operationFor(result, route.id);
    for (const [status, response] of Object.entries(responses))
      if (Number(status) < 300 && response.content !== undefined)
        expect(response.content['application/hal+json']).toBeDefined();
  }
});

it('uses GET self links for every creation and signs proposals into the contract primary URI', () => {
  const snapshot = buildSelectedDelivery(procurementEvolution()[1]!);
  const sign = snapshot.routes.find((route) =>
    route.id.startsWith('route.sign-from-'),
  )!;
  const proposal = snapshot.routes.find(
    (route) => route.id === 'route.read.0d26abae-2c9c-5122-a989-fc0c6f98f345',
  )!;
  expect(linksFor(snapshot, proposal.id)['ev:sign-agreement']).toMatchObject({
    href: sign.path,
  });
  expect(linksFor(snapshot, sign.id).self).toMatchObject({
    href: '/agreements/{contractId}',
  });
  expect(
    operationFor(snapshot, sign.id).responses['201']!.headers!['Location'],
  ).toMatchObject({ schema: { format: 'uri-reference' } });
  for (const route of snapshot.routes.filter(
    (route) => route.method === 'POST',
  )) {
    const self = snapshot.hypermedia.find(
      (link) => link.sourceRouteId === route.id && link.rel === 'self',
    )!;
    expect(self.href).toBe(route.itemPath);
  }
});

it.each([false, true])(
  'links each shared request to its trace view through direct or chained confirmations (chained: %s)',
  async (chained) => {
    const document = await sharedConfirmationModel();
    if (chained) {
      const shared = document.entities.find(
        ({ id }) => id === '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
      )!;
      for (const edge of document.relationships.filter(
        ({ sourceRef, targetRef }) =>
          sourceRef === shared.id &&
          document.entities.some(
            ({ id, kind }) =>
              id === targetRef && kind === 'fulfillment_request',
          ),
      )) {
        const parent = {
          ...shared,
          id: globalThis.crypto.randomUUID(),
          key: `confirmation.target-${document.entities.find(({ id }) => id === edge.targetRef)!.key}`,
        };
        document.entities.push(parent);
        document.relationships.push({
          ...edge,
          id: `${edge.id}-parent`,
          sourceRef: parent.id,
        });
        edge.targetRef = parent.id;
      }
    }
    const confirm = 'route.confirm.3625d3a3-dedc-5dee-86b0-05af5d63dac2';
    const path = '/receipts/{paymentConfirmationId}';
    const { projection, diagnostics } = buildSelectedProjection({
      index: loadModelFromDocument(document).index!,
      design: {
        routes: [
          { id: 'route.read.3625d3a3-dedc-5dee-86b0-05af5d63dac2', path },
        ],
      },
    });
    expect(diagnostics.filter(({ severity }) => severity === 'error')).toEqual(
      [],
    );
    const links = linksFor(projection, confirm);
    expect(links.self).toMatchObject({ href: path });
    expect(
      operationFor(projection, confirm).responses['201']!.headers!['Location'],
    ).toMatchObject({ schema: { format: 'uri-reference' } });
    for (const ref of [
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      '01000012-0000-5000-8000-000000000000',
    ]) {
      const request = projection.routes.find(
        ({ id }) => id === 'route.read.' + ref,
      )!;
      const trace = projection.routes.find(
        ({ id }) =>
          id ===
          'route.list-from-' + ref + '.3625d3a3-dedc-5dee-86b0-05af5d63dac2',
      )!;
      expect(links['ev:request']).toContainEqual(
        expect.objectContaining({
          href: request.path,
          name: request.entityKey,
        }),
      );
      expect(linksFor(projection, request.id)).toMatchObject({
        'ev:confirmations': [
          { href: trace.path, name: 'confirmation.payment' },
        ],
      });
      expect(trace.itemPath).toBe(path);
      expect(linksFor(projection, trace.id).self).toMatchObject({
        href: trace.path,
      });
    }
  },
);

it('keeps creation identities synchronized when the primary GET is overridden', () => {
  const snapshot = buildSelectedProjection({
    index: loadModelFromDocument(procurementEvolution()[1]!).index!,
    design: {
      routes: [
        {
          id: 'route.read.99473381-f84a-57cd-a9e8-8d41c8866698',
          path: '/signed/{contractId}',
        },
      ],
    },
  }).projection;
  expect(
    snapshot.diagnostics.filter(({ severity }) => severity === 'error'),
  ).toEqual([]);
  for (const sign of snapshot.routes.filter(
    (route) =>
      route.entityRef === '99473381-f84a-57cd-a9e8-8d41c8866698' &&
      route.method === 'POST',
  )) {
    expect(sign.itemPath).toBe('/signed/{contractId}');
    expect(linksFor(snapshot, sign.id).self).toMatchObject({
      href: '/signed/{contractId}',
    });
  }
});

it('tracks routine local results and keeps cross-contract socket relations stable across provider changes', async () => {
  const document = (await readModelRoot(`${API_FIXTURES}full-lifecycle/fm`))
    .document;
  const request = 'route.read.05d382d1-d743-5da3-8985-3f8277790a2c';
  const confirm = 'route.read.3625d3a3-dedc-5dee-86b0-05af5d63dac2';
  const capability = 'ev:capability-payment-proof';
  const providerRef = 'dd19c516-4b69-5212-b87e-d89177192dff';
  const providerEdge = document.relationships.find(
    ({ sourceRef, kind }) => sourceRef === providerRef && kind === 'plays_role',
  )!;
  const snapshot = buildSelectedDelivery(document);
  expect(linksFor(snapshot, request)['ev:result']).toMatchObject({
    name: 'confirmation.payment',
  });
  expect(linksFor(snapshot, confirm)[capability]).toEqual([
    expect.objectContaining({ name: 'confirmation.wechat-payment' }),
  ]);

  const renamed = {
    ...document,
    entities: document.entities.map((entity) =>
      entity.id === providerRef
        ? { ...entity, key: 'confirmation.replacement' }
        : entity,
    ),
  };
  expect(linksFor(buildSelectedDelivery(renamed), confirm)[capability]).toEqual(
    [expect.objectContaining({ name: 'confirmation.replacement' })],
  );

  document.relationships.push({
    ...providerEdge,
    id: 'relation.second-provider',
    sourceRef: 'a54db83c-8750-5627-bcbb-7910bf5a54cf',
  });
  document.relationships.push({
    type: 'relationship',
    kind: 'references',
    id: 'relation.request-uses-proof',
    label: '请求引用支付凭证角色',
    sourceRef: '05d382d1-d743-5da3-8985-3f8277790a2c',
    targetRef: providerEdge.targetRef,
  });
  const { hypermedia, affordances } = buildSelectedDelivery(document);
  expect(
    halLinksFor(hypermedia, affordances, request)['ev:result'],
  ).toMatchObject([
    { name: 'confirmation.payment' },
    { name: 'confirmation.wechat-charge' },
    { name: 'confirmation.wechat-payment' },
  ]);
  for (const format of ['hal', 'hal-forms'] as const) {
    const actual = resolveRuntimeHypermedia({
      links: hypermedia,
      affordances,
      routeId: request,
      format,
      decideLink: (link) =>
        link.name === 'confirmation.wechat-payment'
          ? {
              available: true,
              parameters: {
                wechatPaymentConfirmationId: 'paid/1',
              },
            }
          : { available: 'unknown' },
      decideAffordance: () => ({ available: false }),
    });
    expect(actual._links['ev:result']).toEqual([
      {
        href: '/wechat-payment-confirmations/paid%2F1',
        name: 'confirmation.wechat-payment',
      },
    ]);
    expect(actual._links.curies).toEqual([EVIDENCE_CURIE]);
    expect(actual).not.toHaveProperty('_templates');
  }
});
