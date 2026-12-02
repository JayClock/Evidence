import { readModelRoot } from '@evidence-poc/evidence-model-io';
import { API_FIXTURES } from '../testing/fixtures.js';
import { buildDelivery, buildProjection } from '../projector.js';
import { loadModelFromDocument } from '../adapter/modelAdapter.js';
import { EVIDENCE_CURIE, halLinksFor } from './hypermedia.js';
import { resolveRuntimeHypermedia } from './runtimeLinks.js';

const linksFor = (
  { hypermedia, affordances }: ReturnType<typeof buildDelivery>,
  routeId: string,
) => halLinksFor(hypermedia, affordances, routeId);
import { procurementEvolution } from '../testing/procurement.js';
import { operationFor } from '../testing/contract.js';
import { sharedConfirmationModel } from '../testing/fulfillment.js';

it('keeps branch links, HAL responses and journeys consistent without imposing a sequence', () => {
  const document = procurementEvolution()[3]!;
  const snapshot = buildDelivery(document);
  const paymentId = 'route.confirm.confirmation.payment';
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
    'x-evidence-link-templates': links,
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
      edge.sourceRef === 'request.delivery' &&
      edge.targetRef === 'confirmation.payment',
  )!;
  [edge.sourceRef, edge.targetRef] = [edge.targetRef, edge.sourceRef];
  const changed = buildDelivery(reversed);
  expect(linksFor(changed, paymentId)).not.toHaveProperty(
    'ev:request-delivery',
  );
  expect(linksFor(changed, 'route.request.request.delivery')).toHaveProperty(
    'ev:confirm-payment',
  );
  // A cycle is a valid graph of possibilities; it must terminate deterministically.
  reversed.relationships.push({
    ...edge,
    id: 'relation.cycle',
    sourceRef: 'request.delivery',
    targetRef: 'confirmation.payment',
  });
  const cyclic = buildDelivery(reversed);
  expect(cyclic.journeys).toEqual(buildDelivery(reversed).journeys);
  expect(linksFor(cyclic, paymentId)).toHaveProperty('ev:request-delivery');
});

it('moves possible navigation and journeys when a prerequisite changes', async () => {
  const { document } = await readModelRoot(`${API_FIXTURES}full-lifecycle/fm`);
  const before = buildDelivery(document);
  const changed = {
    ...document,
    relationships: document.relationships.map((edge) =>
      edge.id === 'relation.contract-precedes-delivery-request'
        ? { ...edge, targetRef: 'confirmation.payment' }
        : edge,
    ),
  };
  const after = buildDelivery(changed);
  const target = 'route.request.request.delivery';
  expect(before.affordances).toContainEqual(
    expect.objectContaining({
      sourceRouteId: 'route.sign.contract.product-procurement',
      targetRouteId: target,
    }),
  );
  expect(after.affordances).not.toContainEqual(
    expect.objectContaining({
      sourceRouteId: 'route.sign.contract.product-procurement',
      targetRouteId: target,
    }),
  );
  expect(after.affordances).toContainEqual(
    expect.objectContaining({
      sourceRouteId: 'route.confirm.confirmation.payment',
      targetRouteId: target,
    }),
  );
  const payment = after.journeys.find(
    (step) => step.routeId === 'route.confirm.confirmation.payment',
  )!;
  const delivery = after.journeys.find((step) => step.routeId === target)!;
  expect(payment.nextPossibleSteps).toContain(delivery.id);
  expect(
    after.hypermedia.filter(({ rel }) => rel === 'ev:capability-payment-proof'),
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        rel: 'ev:capability-payment-proof',
        targetRouteId: 'route.read.confirmation.wechat-payment',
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
  const result = buildProjection({
    index: loadModelFromDocument(document).index!,
    design: {
      routes: [
        {
          id: 'route.request.request.delivery',
          path: '/custom/{contractId}/delivery/request',
        },
      ],
    },
  }).projection;
  expect(
    linksFor(result, 'route.sign.contract.product-procurement'),
  ).toMatchObject({
    'ev:request-delivery': {
      href: '/custom/{contractId}/delivery/request',
      templated: true,
    },
  });
  const empty = buildDelivery({ ...document, relationships: [] });
  expect(empty.hypermedia.every((link) => link.rel === 'self')).toBe(true);
  for (const route of result.routes) {
    const { responses } = operationFor(result, route.id);
    for (const response of Object.values(responses))
      if (response.content !== undefined)
        expect(response.content['application/hal+json']).toBeDefined();
  }
});

it('uses GET self links for every creation and signs proposals into the contract primary URI', () => {
  const snapshot = buildDelivery(procurementEvolution()[1]!);
  const sign = snapshot.routes.find((route) =>
    route.id.startsWith('route.sign-from-'),
  )!;
  const proposal = snapshot.routes.find(
    (route) => route.id === 'route.read.proposal.quotation',
  )!;
  expect(linksFor(snapshot, proposal.id)['ev:sign-agreement']).toMatchObject({
    href: sign.path,
  });
  expect(linksFor(snapshot, sign.id).self).toMatchObject({
    href: '/agreements/{contractId}',
  });
  expect(
    operationFor(snapshot, sign.id).responses['201']!.headers!['Location'],
  ).toMatchObject({ 'x-evidence-uri-template': '/agreements/{contractId}' });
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
        ({ id }) => id === 'confirmation.payment',
      )!;
      for (const edge of document.relationships.filter(
        ({ sourceRef, targetRef }) =>
          sourceRef === shared.id && targetRef.startsWith('request.'),
      )) {
        const parent = {
          ...shared,
          id: edge.targetRef.replace('request.', 'confirmation.target-'),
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
    const confirm = 'route.confirm.confirmation.payment';
    const path = '/product-procurements/{contractId}/receipts/{paymentId}';
    const { projection, diagnostics } = buildProjection({
      index: loadModelFromDocument(document).index!,
      design: { routes: [{ id: 'route.read.confirmation.payment', path }] },
    });
    expect(diagnostics).toEqual([]);
    const links = linksFor(projection, confirm);
    expect(links.self).toMatchObject({ href: path });
    expect(
      operationFor(projection, confirm).responses['201']!.headers!['Location'],
    ).toMatchObject({ 'x-evidence-uri-template': path });
    for (const ref of ['request.payment', 'request.payment-balance']) {
      const request = projection.routes.find(
        ({ id }) => id === 'route.read.' + ref,
      )!;
      const trace = projection.routes.find(
        ({ id }) => id === 'route.list-from-' + ref + '.confirmation.payment',
      )!;
      expect(links['ev:request']).toContainEqual(
        expect.objectContaining({ href: request.path, name: ref }),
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
  const snapshot = buildProjection({
    index: loadModelFromDocument(procurementEvolution()[1]!).index!,
    design: {
      routes: [
        { id: 'route.read.contract.agreement', path: '/signed/{contractId}' },
      ],
    },
  }).projection;
  expect(snapshot.diagnostics).toEqual([]);
  for (const sign of snapshot.routes.filter(
    (route) =>
      route.entityRef === 'contract.agreement' && route.method === 'POST',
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
  const request = 'route.read.request.payment';
  const confirm = 'route.read.confirmation.payment';
  const capability = 'ev:capability-payment-proof';
  const providerRef = 'confirmation.wechat-payment';
  const providerEdge = document.relationships.find(
    ({ sourceRef, kind }) => sourceRef === providerRef && kind === 'plays_role',
  )!;
  const snapshot = buildDelivery(document);
  expect(linksFor(snapshot, request)['ev:result']).toMatchObject({
    name: 'confirmation.payment',
  });
  expect(linksFor(snapshot, confirm)[capability]).toEqual([
    expect.objectContaining({ name: providerRef }),
  ]);

  const renamed = {
    ...document,
    entities: document.entities.map((entity) =>
      entity.id === providerRef
        ? { ...entity, id: 'confirmation.replacement' }
        : entity,
    ),
    relationships: document.relationships.map((edge) =>
      edge.sourceRef === providerRef
        ? { ...edge, sourceRef: 'confirmation.replacement' }
        : edge,
    ),
  };
  expect(linksFor(buildDelivery(renamed), confirm)[capability]).toEqual([
    expect.objectContaining({ name: 'confirmation.replacement' }),
  ]);

  document.relationships.push({
    ...providerEdge,
    id: 'relation.second-provider',
    sourceRef: 'confirmation.wechat-charge',
  });
  document.relationships.push({
    type: 'relationship',
    kind: 'references',
    id: 'relation.request-uses-proof',
    label: '请求引用支付凭证角色',
    sourceRef: 'request.payment',
    targetRef: providerEdge.targetRef,
  });
  const { hypermedia, affordances } = buildDelivery(document);
  expect(
    halLinksFor(hypermedia, affordances, request)['ev:result'],
  ).toMatchObject([
    { name: 'confirmation.payment' },
    { name: 'confirmation.wechat-charge' },
    { name: providerRef },
  ]);
  for (const format of ['hal', 'hal-forms'] as const) {
    const actual = resolveRuntimeHypermedia({
      links: hypermedia,
      affordances,
      routeId: request,
      format,
      decideLink: (link) =>
        link.name === providerRef
          ? {
              available: true,
              parameters: {
                contractId: 'wechat/1',
                paymentId: 'paid/1',
                wechatPaymentId: 'paid/1',
              },
            }
          : { available: 'unknown' },
      decideAffordance: () => ({ available: false }),
    });
    expect(actual._links['ev:result']).toEqual([
      {
        href: expect.stringMatching(/wechat%2F1.*paid%2F1$/),
        name: providerRef,
      },
    ]);
    expect(actual._links.curies).toEqual([EVIDENCE_CURIE]);
    expect(actual).not.toHaveProperty('_templates');
  }
});
