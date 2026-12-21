import { readModelRoot } from '@evidence/model-io';
import type { DomainModelDocument } from '@evidence/schema';

import { API_FIXTURES } from '../testing/fixtures.js';

import { buildDeliveryContract } from './modelDelivery.js';
import { fixtureContract } from '../testing/contract.js';
import { releaseFilesOf } from '../publish/releaseFiles.js';
import { pointerTarget } from '../openapi/operationExcerpt.js';
import { createAcceptanceModel } from '../testing/acceptance.js';
import { buildDeliveryRoutes } from './routes.js';
import { componentName } from '../shared/primitives.js';

const model = async (): Promise<DomainModelDocument> => {
  const { document } = await readModelRoot(`${API_FIXTURES}full-lifecycle/fm`);

  return document;
};

type OpenApi = ReturnType<typeof buildDeliveryContract>;

const operationAt = (
  contract: OpenApi,
  path: string,
  method: string,
): Record<string, unknown> =>
  (contract.paths[path] as Record<string, Record<string, unknown>>)[
    method
  ] as Record<string, unknown>;

async function fullContract() {
  const document = await model();
  return buildDeliveryContract(document, buildDeliveryRoutes(document));
}

describe('buildDeliveryContract', () => {
  it.each([1, 3, 5])(
    'shares item examples from direct signing and %i proposal signings while keeping the POST examples scoped',
    (count) => {
      const model = createAcceptanceModel();
      const primary = model.stories[0]!;
      const signed = primary.steps[0]!;
      model.stories.push(
        ...Array.from({ length: count }, (_, i) => ({
          ...primary,
          id: `quote-${i}`,
          steps: [
            {
              ...signed,
              id: 'offer',
              workObjectRef: '0d26abae-2c9c-5122-a989-fc0c6f98f345',
              actorRef: '7e73a427-cd5d-5a78-a3de-b2b6ca276977',
            },
            {
              ...signed,
              id: 'accept',
              sequence: 3,
              actorRef: '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
              basedOn: ['offer'],
              values: { ...signed.values, id: `via-proposal-${i}` },
            },
          ],
        })),
      );
      const routes = buildDeliveryRoutes(model);
      expect(
        routes.find(
          (r) => r.id === 'route.sign.99473381-f84a-57cd-a9e8-8d41c8866698',
        )!.examples,
      ).toMatchObject([
        { storyId: 'payment', stepId: 'signed', expectedStatus: 201 },
      ]);
      expect(
        routes.find(
          (r) =>
            r.id ===
            'route.sign-from-0d26abae-2c9c-5122-a989-fc0c6f98f345.99473381-f84a-57cd-a9e8-8d41c8866698',
        )!.examples,
      ).toMatchObject([
        ...Array.from({ length: count }, (_, i) => ({
          storyId: `quote-${i}`,
          stepId: 'accept',
          expectedStatus: 201,
        })),
      ]);
      const schema = buildDeliveryContract(model, routes).components.schemas[
        componentName('contract.agreement')
      ];
      expect(schema).toMatchObject({
        examples: [
          { id: signed.values.id },
          ...Array.from({ length: count }, (_, i) => ({
            id: `via-proposal-${i}`,
          })),
        ],
      });
    },
  );
  it('groups each operation by flow and retains its context and operation id', async () => {
    const contract = await fullContract();
    const sign = operationAt(contract, '/product-procurements', 'post');

    expect(sign['operationId']).toBe('signContractProductProcurement');
    expect(sign['tags']).toEqual(['flow:signing']);
    expect(JSON.stringify(contract)).not.toMatch(/"x-[^"]+":/i);
    const used = new Set(
      Object.values(contract.paths).flatMap((entry) =>
        Object.values(entry).flatMap((operation) => {
          expect(operation.tags?.length).toBeGreaterThan(0);
          return operation.tags!;
        }),
      ),
    );
    expect(new Set(contract.tags?.map((tag) => tag.name))).toEqual(used);
    expect(contract.tags?.every((tag) => tag.description)).toBe(true);
  });

  it('refuses a derived value and a business time in the request body', async () => {
    const contract = await fullContract();
    const confirm = operationAt(
      contract,
      '/product-procurements/{contractId}/payment/confirmation',
      'post',
    );
    const body = confirm['requestBody'] as {
      content: {
        'application/json': { schema: { properties: Record<string, unknown> } };
      };
    };
    const names = Object.keys(
      body.content['application/json'].schema.properties,
    );

    expect(names).not.toContain('confirmed_at');
  });

  it('declares a conflict for a request whose window already closed', async () => {
    const contract = await fullContract();
    const request = operationAt(
      contract,
      '/product-procurements/{contractId}/payment',
      'post',
    );

    expect(
      Object.keys(request['responses'] as Record<string, unknown>),
    ).toContain('409');
  });

  it('publishes the service business prefixes with the document', async () => {
    const delivery = fixtureContract(await model());

    expect(
      delivery.contexts.map(({ id, routePrefixes }) => ({
        id,
        routePrefixes,
      })),
    ).toEqual([
      {
        id: 'f1ce3090-1166-55d6-ab37-36bcecda11bd',
        routePrefixes: ['/products'],
      },
      {
        id: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
        routePrefixes: [
          '/delivery-confirmations',
          '/delivery-requests',
          '/invoice-confirmations',
          '/invoice-requests',
          '/payment-confirmations',
          '/payment-requests',
          '/product-procurements',
        ],
      },
      {
        id: '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
        routePrefixes: ['/product-inquiries', '/product-quotations'],
      },
      {
        id: 'c5bedf93-d5a9-597b-83b4-dd0597ac2c92',
        routePrefixes: [
          '/wechat-charge-confirmations',
          '/wechat-charge-requests',
          '/wechat-payment-confirmations',
          '/wechat-payment-contracts',
          '/wechat-payment-requests',
        ],
      },
    ]);
  });
});

/** A model small enough to reason about, with one unanswered question. */
const openEndedModel = (): DomainModelDocument => ({
  manifest: {
    type: 'fm_model',
    id: 'open-ended',
    name: '未闭合模型',
    ruleLanguage: 'CEL',
    entryContextRefs: ['e0d0675e-06b3-5915-af89-0107287723fe'],
  },
  entities: [
    {
      type: 'entity',
      id: 'e0d0675e-06b3-5915-af89-0107287723fe',
      key: 'context.procurement',
      category: 'context',
      kind: 'contract',
      name: 'Procurement',
      label: '采购',
      rootRefs: ['bec92c11-2455-5e8f-a8c0-07e6e3759259'],
    },
    {
      type: 'entity',
      id: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
      key: 'contract.procurement',
      category: 'evidence',
      kind: 'contract',
      name: 'Agreement',
      label: '采购协议',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      roleRefs: [
        '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      ],
      attributes: [
        {
          name: 'signed_at',
          timeRole: 'occurrence',
          label: '签署时间',
          meaning: '签约时刻。',
          valueType: 'timestamp',
          required: true,
        },
        {
          name: 'quantity',
          label: '数量',
          meaning: '合同约定数量。',
          valueType: 'int',
          required: true,
          keyData: true,
        },
        {
          name: 'total_amount',
          label: '总额',
          meaning: '由数量与单价算出。',
          valueType: 'decimal',
          required: true,
          keyData: true,
          derivedByRuleRef: 'rule.total',
        },
      ],
    },
    {
      type: 'entity',
      id: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      key: 'role.buyer',
      category: 'role',
      kind: 'party',
      name: 'Buyer',
      label: '采购方',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    },
    {
      type: 'entity',
      id: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      key: 'role.seller',
      category: 'role',
      kind: 'party',
      name: 'Supplier',
      label: '供应方',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    },
    {
      type: 'entity',
      id: '56f272c4-3923-57fe-a3a8-63d6189daea8',
      key: 'request.delivery',
      category: 'evidence',
      kind: 'fulfillment_request',
      name: 'Delivery Request',
      label: '交付请求',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      responsibleRoleRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      attributes: [
        {
          name: 'started_at',
          timeRole: 'start',
          label: '发起时间',
          meaning: '权利方发起时刻。',
          valueType: 'timestamp',
          required: true,
        },
        {
          name: 'expired_at',
          timeRole: 'deadline',
          label: '截止时间',
          meaning: '履约窗口终点。',
          valueType: 'timestamp',
          required: true,
        },
      ],
    },
  ],
  stories: [],
  readStories: [],
  journeys: [],
  relationships: [],
  rules: [
    {
      type: 'rule',
      id: 'rule.total',
      kind: 'derivation',
      label: '总额计算',
      description: '总额由合同数量与单价算出。',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      bindings: { contract: { ref: 'bec92c11-2455-5e8f-a8c0-07e6e3759259' } },
      expression: 'contract.quantity * 10',
      resultType: 'decimal',
      target: {
        entityRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
        attribute: 'total_amount',
      },
    },
  ],
});

describe('buildDelivery', () => {
  it('reports unanswered questions and lists each qualified derived field once', () => {
    const bundle = fixtureContract(openEndedModel());
    expect(bundle.modelId).toBe('open-ended');
    expect(bundle.limitations).toEqual([
      'request.delivery 没有履约确认，未生成确认回调接口。',
      '派生属性 contract.procurement.total_amount 需要服务端的规则运行时求值，本契约只声明其来源。',
    ]);
  });

  it('requires an explicit deadline but excludes inherited fields and stamps from the POST body', () => {
    const document = openEndedModel();
    const request = document.entities.find(
      ({ kind }) => kind === 'fulfillment_request',
    )!;
    const contract = document.entities.find(
      ({ key }) => key === 'contract.procurement',
    )!;
    request.attributes!.push({
      name: 'quantity',
      label: '数量',
      meaning: '继承合同约定数量。',
      valueType: 'int',
      required: true,
      source: {
        kind: 'reference',
        entityRef: contract.id,
        attribute: 'quantity',
      },
    });
    const routes = buildDeliveryRoutes(document);
    const route = routes.find(({ purpose }) => purpose === 'request')!;
    expect(route.serviceValues).toMatchObject([
      { name: 'quantity', reason: 'service-value' },
    ]);
    const operation = operationAt(
      buildDeliveryContract(document, routes),
      route.path,
      'post',
    );
    expect(operation.requestBody).toMatchObject({
      content: { 'application/json': { schema: { required: ['expired_at'] } } },
    });
    const body = operation.requestBody as {
      content: {
        'application/json': { schema: { properties: Record<string, unknown> } };
      };
    };
    expect(
      Object.keys(body.content['application/json'].schema.properties),
    ).toEqual(['expired_at']);
  });

  it('has nothing to report when every pair is closed and nothing is derived', async () => {
    expect(fixtureContract(await model()).limitations).toEqual([]);
  });

  it('serializes the bundle into the files a hand-off writes', async () => {
    const bundle = fixtureContract(await model());
    const files = releaseFilesOf(bundle);
    expect(files.map((file) => file.path)).toEqual([
      'openapi.json',
      'interaction-map.json',
      'topology.json',
    ]);
    const published = JSON.parse(files[0]!.content);
    expect(published).toEqual(bundle.openapi);
    expect(
      pointerTarget(published, '#/paths/~1product-procurements/post'),
    ).toMatchObject({
      operationId: expect.any(String),
    });
    expect(Object.keys(published.components.schemas).length).toBeGreaterThan(0);
    expect(files.every((file) => file.content.endsWith('\n'))).toBe(true);
  });

  it('swaps a capability provider without touching the contract that needs it', async () => {
    const document = await model();
    const swapped = JSON.parse(
      JSON.stringify(document).replaceAll('wechat', 'alipay'),
    ) as DomainModelDocument;
    const before = fixtureContract(document);
    const after = fixtureContract(swapped);
    const corePaths = (bundle: typeof before): string[] =>
      bundle.routes
        .filter(
          (route) =>
            route.contextRef === 'b42f9151-623d-5450-b4a0-8d9713d923bf',
        )
        .map((route) => `${route.method} ${route.path}`);

    // The core agreement names a socket, never the provider, so replacing the
    // vendor leaves every contract path exactly where it was.
    expect(corePaths(after)).toEqual(corePaths(before));
    expect(after.contexts.map((service) => service.id)).toEqual([
      'c5bedf93-d5a9-597b-83b4-dd0597ac2c92',
      'f1ce3090-1166-55d6-ab37-36bcecda11bd',
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
      '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
    ]);
  });

  it('keeps the contract and the topology naming the same contexts', async () => {
    const bundle = fixtureContract(await model());
    const fromTopology = bundle.contexts.map((service) => service.id).sort();
    const fromContract = [
      ...new Set(bundle.routes.map((route) => route.contextRef)),
    ].sort();
    expect(fromContract).toEqual(fromTopology);
  });
});
