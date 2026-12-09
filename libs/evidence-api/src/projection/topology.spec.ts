import { readModelRoot } from '@evidence/model-io';
import { createDomainGraph, deriveContextMapGraph } from '@evidence/model-core';
import {
  strictValidateDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';

import { API_FIXTURES } from '../testing/fixtures.js';
import { sharedConfirmationModel } from '../testing/fulfillment.js';

import { buildSelectedDelivery } from '../testing/selectedRoutes.js';
import {
  buildDeliveryTopology,
  projectDeliveryTopologySummary,
} from './topology.js';

const model = async (): Promise<DomainModelDocument> => {
  const { document } = await readModelRoot(`${API_FIXTURES}full-lifecycle/fm`);

  return document;
};

it('projects a detached review topology without internal context refs', async () => {
  const bundle = await buildSelectedDelivery(await model());
  const summary = projectDeliveryTopologySummary(bundle);
  expect(summary.contexts).toHaveLength(bundle.contexts.length);
  for (const [index, context] of summary.contexts.entries()) {
    expect(context).not.toHaveProperty('rootRefs');
    expect(context).not.toHaveProperty('evidenceRefs');
    expect(context.routeCount).toBe(context.routes.length);
    expect(context.routes).not.toBe(bundle.contexts[index]?.routes);
  }
  expect(summary.links).toEqual(bundle.links);
  expect(summary.links[0]).not.toBe(bundle.links[0]);
  expect(summary.limitations).not.toBe(bundle.limitations);
});

describe('buildDeliveryTopology', () => {
  it('assigns business routes to their owning context IDs', async () => {
    const { contexts } = buildDeliveryTopology(await model());

    expect(contexts.map((boundary) => boundary.id)).toEqual([
      'f1ce3090-1166-55d6-ab37-36bcecda11bd',
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
      '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
      'c5bedf93-d5a9-597b-83b4-dd0597ac2c92',
    ]);
    expect(contexts.map((boundary) => boundary.routePrefixes)).toEqual([
      ['/products'],
      [
        '/delivery-confirmations',
        '/delivery-requests',
        '/invoice-confirmations',
        '/invoice-requests',
        '/payment-confirmations',
        '/payment-requests',
        '/product-procurements',
      ],
      ['/product-inquiries', '/product-quotations'],
      [
        '/wechat-charge-confirmations',
        '/wechat-charge-requests',
        '/wechat-payment-confirmations',
        '/wechat-payment-contracts',
        '/wechat-payment-requests',
      ],
    ]);
    for (const boundary of contexts) {
      expect(boundary).not.toHaveProperty('lane');
      expect(boundary.routes.length).toBeGreaterThan(0);
    }
  });

  it('reads a pre-contract Context as a channel and a domain Context as a domain', async () => {
    const { contexts } = buildDeliveryTopology(await model());
    const kindOf = (id: string) =>
      contexts.find((boundary) => boundary.id === id)?.kind;

    expect(kindOf('35c9520e-e827-5d80-9f42-d2a4e1ad217f')).toBe('channel');
    expect(kindOf('f1ce3090-1166-55d6-ab37-36bcecda11bd')).toBe('domain');
  });

  it('marks the Context that answers a capability socket as a capability boundary', async () => {
    const { contexts, links } = buildDeliveryTopology(await model());
    const wechat = contexts.find(
      (boundary) => boundary.id === 'c5bedf93-d5a9-597b-83b4-dd0597ac2c92',
    );
    const capability = links.filter((link) => link.kind === 'capability');

    expect(wechat?.kind).toBe('capability');
    expect(wechat?.supplies).toEqual(['0085166c-6073-5b8f-9d86-fbe31383b602']);
    expect(capability).toHaveLength(1);
    expect(capability[0]?.to).toBe('b42f9151-623d-5450-b4a0-8d9713d923bf');
    expect(capability[0]?.mode).toBe('async');
  });

  it('only supplies a context-map socket when a valid provider is selected', async () => {
    const document = await model();
    const routes = buildSelectedDelivery(document).routes;
    const supplier = 'c5bedf93-d5a9-597b-83b4-dd0597ac2c92';
    const provider = 'dd19c516-4b69-5212-b87e-d89177192dff';
    const socketRef = '0085166c-6073-5b8f-9d86-fbe31383b602';
    const supply = document.relationships.find(
      ({ kind, sourceRef, targetRef }) =>
        kind === 'plays_role' &&
        sourceRef === provider &&
        targetRef === socketRef,
    )!;
    const request = routes.find(
      ({ purpose, contextRef }) =>
        purpose === 'request' && contextRef === supplier,
    )!;
    document.relationships.push({
      ...supply,
      id: 'relation.invalid-socket-provider',
      sourceRef: request.entityRef,
    });

    const topology = buildDeliveryTopology(
      document,
      routes.filter(({ entityRef }) => entityRef !== provider),
    );
    expect(topology.contexts.find(({ id }) => id === supplier)).toMatchObject({
      kind: 'fulfillment',
      supplies: [],
    });
    expect(
      topology.links.some(
        ({ kind, viaRef }) => kind === 'capability' && viaRef === socketRef,
      ),
    ).toBe(false);
  });

  it('links a channel to the contract it hands over to', async () => {
    const { links } = buildDeliveryTopology(await model());
    const signs = links.find((link) => link.kind === 'signs');

    expect(signs?.from).toBe('35c9520e-e827-5d80-9f42-d2a4e1ad217f');
    expect(signs?.to).toBe('b42f9151-623d-5450-b4a0-8d9713d923bf');
    expect(signs?.viaRef).toBe('25cc1ca8-aa76-5b05-9b4f-cc85b10747f4');
  });

  it('does not treat a non-primary proposal reference as a channel response', async () => {
    const document = await model();
    const routes = buildSelectedDelivery(document).routes;
    const rfp = document.entities.find(({ kind }) => kind === 'rfp')!;
    const proposal = document.entities.find(({ kind }) => kind === 'proposal')!;
    const edge = document.relationships.find(
      ({ sourceRef, targetRef }) =>
        sourceRef === proposal.id && targetRef === rfp.id,
    )!;
    edge.flowKind = 'escalation';

    expect(
      buildDeliveryTopology(document, routes).asyncSeams,
    ).not.toContainEqual(expect.objectContaining({ kind: 'pre_contract' }));
  });

  it('projects a channel consuming an external confirmation through its own evidence role', async () => {
    const document = await model();
    const channel = document.entities.find(
      ({ kind }) => kind === 'pre_contract',
    )!;
    const inquiry = document.entities.find(({ kind }) => kind === 'rfp')!;
    const socket = {
      type: 'entity',
      category: 'role',
      kind: 'evidence',
      contextRef: channel.id,
      id: '28b4e7f7-50da-45b1-9ea5-30dcd5fd64b7',
      key: 'role.deposit-proof',
      name: 'Deposit Proof',
      label: '保证金凭证',
    } as const;
    document.entities.push(socket);
    const provider = document.entities.find(
      ({ key }) => key === 'context.wechat-payment',
    )!;
    document.relationships.push(
      {
        type: 'relationship',
        kind: 'references',
        id: 'relation.inquiry-needs-deposit',
        label: '要求保证金',
        sourceRef: inquiry.id,
        targetRef: socket.id,
      },
      {
        type: 'relationship',
        kind: 'plays_role',
        id: 'relation.wechat-supplies-deposit',
        label: '提供保证金凭证',
        sourceRef: 'dd19c516-4b69-5212-b87e-d89177192dff',
        targetRef: socket.id,
      },
    );
    expect(strictValidateDomainModel(document).issues).toEqual([]);
    expect(
      deriveContextMapGraph(createDomainGraph(document)).edges,
    ).toContainEqual(
      expect.objectContaining({
        kind: 'capability',
        sourceRef: channel.id,
        targetRef: provider.id,
        socketRefs: [socket.id],
      }),
    );
    const topology = buildDeliveryTopology(document);
    expect(topology.links).toContainEqual(
      expect.objectContaining({
        kind: 'capability',
        from: 'c5bedf93-d5a9-597b-83b4-dd0597ac2c92',
        to: '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
        viaRef: socket.id,
      }),
    );
    expect(topology.contexts.find(({ id }) => id === channel.id)).toMatchObject(
      { kind: 'channel', consumes: [socket.id] },
    );
  });

  it('links a contract to the domain Context it reads', async () => {
    const { links } = buildDeliveryTopology(await model());
    expect(links).toContainEqual(
      expect.objectContaining({
        from: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
        to: 'f1ce3090-1166-55d6-ab37-36bcecda11bd',
        kind: 'subject',
        mode: 'reference',
      }),
    );
  });
});

it('keeps shared confirmation creation and reverse lookup with their owner', async () => {
  const delivery = buildSelectedDelivery(await sharedConfirmationModel());
  const contract = delivery.openapi;
  expect(
    contract.paths['/product-procurements/{contractId}/confirmations/payments'],
  ).toHaveProperty('post');
  expect(
    contract.paths['/payment-confirmations/{paymentConfirmationId}'],
  ).toHaveProperty('get');
  expect(
    contract.paths[
      '/product-procurements/{contractId}/payment-balance/payments'
    ],
  ).toHaveProperty('get');
});

it('projects fulfillment responses, inquiry handoffs and replaceable providers from the selected routes', async () => {
  const document = await model();
  const routes = buildSelectedDelivery(document).routes;
  const { asyncSeams, variationPoints } = buildDeliveryTopology(
    document,
    routes,
  );
  const request = routes.find(
    ({ purpose, entityKey }) =>
      purpose === 'request' && entityKey === 'request.payment',
  )!;
  const seam = asyncSeams.find(
    ({ requestRouteId }) => requestRouteId === request.id,
  )!;
  expect(seam).toMatchObject({
    kind: 'fulfillment',
    httpAsyncAcceptance: false,
  });
  expect(seam.confirmRouteIds.length).toBeGreaterThan(0);
  const inquiry = asyncSeams.find(({ kind }) => kind === 'pre_contract')!;
  const routeById = new Map(routes.map((route) => [route.id, route]));
  expect(
    inquiry.confirmRouteIds
      .map((id) => routeById.get(id)!)
      .sort((a, b) => a.purpose.localeCompare(b.purpose)),
  ).toMatchObject([
    { purpose: 'propose', contextRef: inquiry.contextRef },
    { purpose: 'sign', contextRef: inquiry.contextRef },
  ]);
  expect(variationPoints).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: 'capability_socket',
        providerContextRefs: ['c5bedf93-d5a9-597b-83b4-dd0597ac2c92'],
      }),
      expect.objectContaining({
        kind: 'pre_contract_channel',
        consumerContextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
        providerContextRefs: [inquiry.contextRef],
        asyncSeamIds: [inquiry.id],
      }),
    ]),
  );
  expect(buildDeliveryTopology(document, [...routes].reverse())).toEqual(
    buildDeliveryTopology(document, routes),
  );
});
