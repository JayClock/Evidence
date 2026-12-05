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
import { contextContractsOf } from './modelDelivery.js';
import { assertOpenApiContract } from '../openapi/validateContract.js';
import { contractProblems } from '../testing/openapi.js';

import { buildSelectedDelivery } from '../testing/selectedRoutes.js';
import { buildDeliveryTopology } from './topology.js';

const model = async (): Promise<DomainModelDocument> => {
  const { document } = await readModelRoot(`${API_FIXTURES}full-lifecycle/fm`);

  return document;
};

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
        '/product-inquiries',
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

  it('links a channel to the contract it hands over to', async () => {
    const { links } = buildDeliveryTopology(await model());
    const signs = links.find((link) => link.kind === 'signs');

    expect(signs?.from).toBe('35c9520e-e827-5d80-9f42-d2a4e1ad217f');
    expect(signs?.to).toBe('b42f9151-623d-5450-b4a0-8d9713d923bf');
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
  const { contract } = contextContractsOf(delivery).find(
    ({ contextId }) => contextId === 'b42f9151-623d-5450-b4a0-8d9713d923bf',
  )!;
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

it('exports valid context contracts whose unchanged operations partition the public API', async () => {
  const delivery = buildSelectedDelivery(await model());
  const seen = new Set<string>();
  for (const { contextId, contract } of contextContractsOf(delivery)) {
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
        expect(
          delivery.routes.find(
            (route) => route.operationId === operation.operationId,
          )?.contextRef,
        ).toBe(contextId);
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
  expect(signing.contextRef).toBe('b42f9151-623d-5450-b4a0-8d9713d923bf');
});
