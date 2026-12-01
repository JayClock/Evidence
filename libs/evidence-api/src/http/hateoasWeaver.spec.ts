import { readModelRoot } from '@evidence-poc/evidence-model-io';
import { API_FIXTURES } from '../testing/fixtures.js';
import { buildDelivery, buildProjection } from '../projector.js';
import { loadModelFromDocument } from '../adapter/modelAdapter.js';
import { halLinksFor } from './hateoasWeaver.js';
import { procurementEvolution } from '../testing/procurement.js';
import { operationFor } from '../testing/contract.js';
import { sharedConfirmationModel } from '../testing/fulfillment.js';

it('keeps branch links, HAL responses and journeys consistent without imposing a sequence', () => {
  const document = procurementEvolution()[3]!;
  const snapshot = buildDelivery(document);
  const paymentId = 'route.confirm.confirmation.payment';
  const links = halLinksFor(snapshot.hypermedia, paymentId);
  expect(Object.keys(links).sort()).toEqual([
    'capability:role.payment-proof:confirmation.processing',
    'next:request.delivery',
    'next:request.invoicing',
    'request:request.payment',
    'self',
  ]);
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
    if (link.rel === 'self') expect(target.method).toBe('GET');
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
  expect(halLinksFor(changed.hypermedia, paymentId)).not.toHaveProperty(
    'next:request.delivery',
  );
  expect(
    halLinksFor(changed.hypermedia, 'route.request.request.delivery'),
  ).toHaveProperty('next:confirmation.payment');
  // A cycle is a valid graph of possibilities; it must terminate deterministically.
  reversed.relationships.push({
    ...edge,
    id: 'relation.cycle',
    sourceRef: 'request.delivery',
    targetRef: 'confirmation.payment',
  });
  const cyclic = buildDelivery(reversed);
  expect(cyclic.journeys).toEqual(buildDelivery(reversed).journeys);
  expect(halLinksFor(cyclic.hypermedia, paymentId)).toHaveProperty(
    'next:request.delivery',
  );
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
  expect(before.hypermedia).toContainEqual(
    expect.objectContaining({
      sourceRouteId: 'route.sign.contract.product-procurement',
      targetRouteId: target,
    }),
  );
  expect(after.hypermedia).not.toContainEqual(
    expect.objectContaining({
      sourceRouteId: 'route.sign.contract.product-procurement',
      targetRouteId: target,
    }),
  );
  expect(after.hypermedia).toContainEqual(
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
    after.hypermedia.filter((link) => link.rel.includes('role.payment-proof')),
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        rel: 'capability:role.payment-proof:confirmation.wechat-payment',
        targetRouteId: 'route.read.confirmation.wechat-payment',
        method: 'GET',
      }),
    ]),
  );
  expect(
    after.hypermedia.some(
      (link) =>
        link.rel.includes('role.payment-proof') && link.method === 'POST',
    ),
  ).toBe(false);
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
    halLinksFor(result.hypermedia, 'route.sign.contract.product-procurement'),
  ).toMatchObject({
    'next:request.delivery': {
      href: '/custom/{contractId}/delivery/request',
      templated: true,
      method: 'POST',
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
  expect(
    halLinksFor(snapshot.hypermedia, proposal.id)['next:contract.agreement'],
  ).toMatchObject({ href: sign.path, method: 'POST' });
  expect(halLinksFor(snapshot.hypermedia, sign.id).self).toMatchObject({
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
    expect(self).toMatchObject({ method: 'GET', href: route.itemPath });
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
    const links = halLinksFor(projection.hypermedia, confirm);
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
      expect(links[`request:${ref}`]).toMatchObject({
        href: request.path,
        method: 'GET',
      });
      expect(halLinksFor(projection.hypermedia, request.id)).toMatchObject({
        'confirmations:confirmation.payment': {
          href: trace.path,
          method: 'GET',
        },
      });
      expect(trace.itemPath).toBe(path);
      expect(halLinksFor(projection.hypermedia, trace.id).self).toMatchObject({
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
    expect(halLinksFor(snapshot.hypermedia, sign.id).self).toMatchObject({
      href: '/signed/{contractId}',
    });
  }
});
