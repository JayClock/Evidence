import { readModelRoot } from '@evidence-poc/evidence-model-io';
import {
  createDomainGraph,
  deriveContextMapGraph,
} from '@evidence-poc/evidence-model-core';
import {
  strictValidateDomainModel,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';

import { API_FIXTURES } from '../testing/fixtures.js';
import { sharedConfirmationModel } from '../testing/fulfillment.js';
import { serviceContractsOf } from './modelDelivery.js';
import { assertOpenApiContract } from '../openapi/validateContract.js';
import { contractProblems } from '../testing/openapi.js';

import { buildSelectedDelivery } from '../testing/selectedRoutes.js';
import { buildDeliveryTopology } from './topology.js';

const model = async (): Promise<DomainModelDocument> => {
  const { document } = await readModelRoot(`${API_FIXTURES}full-lifecycle/fm`);

  return document;
};

describe('buildDeliveryTopology', () => {
  it('turns each Context into exactly one service with business route ownership', async () => {
    const { services } = buildDeliveryTopology(await model());

    expect(services.map((service) => service.id)).toEqual([
      'service.product-catalog',
      'service.product-procurement',
      'service.product-sourcing',
      'service.wechat-payment',
    ]);
    expect(services.map((service) => service.routePrefixes)).toEqual([
      ['/products'],
      ['/product-inquiries', '/product-procurements'],
      ['/product-inquiries'],
      ['/wechat-payments-6usx9m'],
    ]);
    for (const service of services) {
      expect(service).not.toHaveProperty('lane');
      expect(service.routes.length).toBeGreaterThan(0);
    }
  });

  it('reads a pre-contract Context as a channel and a domain Context as a domain', async () => {
    const { services } = buildDeliveryTopology(await model());
    const kindOf = (id: string) =>
      services.find((service) => service.id === id)?.kind;

    expect(kindOf('service.product-sourcing')).toBe('channel');
    expect(kindOf('service.product-catalog')).toBe('domain');
  });

  it('marks the Context that answers a capability socket as a capability service', async () => {
    const { services, links } = buildDeliveryTopology(await model());
    const wechat = services.find(
      (service) => service.id === 'service.wechat-payment',
    );
    const capability = links.filter((link) => link.kind === 'capability');

    expect(wechat?.kind).toBe('capability');
    expect(wechat?.supplies).toEqual(['0085166c-6073-5b8f-9d86-fbe31383b602']);
    expect(capability).toHaveLength(1);
    expect(capability[0]?.to).toBe('service.product-procurement');
    expect(capability[0]?.mode).toBe('async');
  });

  it('links a channel to the contract it hands over to', async () => {
    const { links } = buildDeliveryTopology(await model());
    const signs = links.find((link) => link.kind === 'signs');

    expect(signs?.from).toBe('service.product-sourcing');
    expect(signs?.to).toBe('service.product-procurement');
    expect(signs?.viaRef).toBe('25cc1ca8-aa76-5b05-9b4f-cc85b10747f4');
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
        from: 'service.wechat-payment',
        to: 'service.product-sourcing',
        viaRef: socket.id,
      }),
    );
    expect(
      topology.services.find(({ contextRef }) => contextRef === channel.id),
    ).toMatchObject({ kind: 'channel', consumes: [socket.id] });
  });

  it('links a contract to the domain Context it reads', async () => {
    const { links } = buildDeliveryTopology(await model());
    expect(links).toContainEqual(
      expect.objectContaining({
        from: 'service.product-procurement',
        to: 'service.product-catalog',
        kind: 'subject',
        mode: 'reference',
      }),
    );
  });
});

it('keeps shared confirmation creation and reverse lookup with their owner', async () => {
  const delivery = buildSelectedDelivery(await sharedConfirmationModel());
  const { contract } = serviceContractsOf(delivery).find(
    ({ serviceId }) => serviceId === 'service.product-procurement',
  )!;
  expect(
    contract.paths['/product-procurements/{contractId}/confirmations/payments'],
  ).toHaveProperty('post');
  expect(
    contract.paths[
      '/product-procurements/{contractId}/confirmations/payments/{paymentId}'
    ],
  ).toHaveProperty('get');
  expect(
    contract.paths[
      '/product-procurements/{contractId}/payment-balance/payments'
    ],
  ).toHaveProperty('get');
});

it('exports valid service contracts whose unchanged operations partition the public API', async () => {
  const delivery = buildSelectedDelivery(await model());
  const seen = new Set<string>();
  for (const { serviceId, contract } of serviceContractsOf(delivery)) {
    const usedTags = new Set<string>();
    await assertOpenApiContract(contract);
    expect(contractProblems(contract)).toEqual([]);
    for (const [path, entry] of Object.entries(contract.paths)) {
      for (const [method, operation] of Object.entries(entry)) {
        if (method !== 'get' && method !== 'post')
          throw new Error(`Unexpected method: ${method}`);
        expect(seen.has(method + path)).toBe(false);
        seen.add(method + path);
        expect(operation).toEqual(delivery.openapi.paths[path]![method]);
        expect(operation).toMatchObject({ 'x-evidence-service': serviceId });
        expect(operation.tags?.length).toBeGreaterThan(0);
        for (const tag of operation.tags!) usedTags.add(tag);
      }
    }
    expect(new Set(contract.tags?.map(({ name }) => name))).toEqual(usedTags);
    expect(
      new Set(contract['x-tagGroups']?.flatMap(({ tags }) => tags)),
    ).toEqual(usedTags);
    expect(contract['x-tagGroups']?.every(({ tags }) => tags.length > 0)).toBe(
      true,
    );
  }
  expect(seen.size).toBe(delivery.routes.length);
  const signing = delivery.routes.find(({ id }) =>
    id.startsWith('route.sign-from-'),
  )!;
  expect(signing.path.startsWith('/product-inquiries/')).toBe(true);
  expect(signing.serviceId).toBe('service.product-procurement');
});
