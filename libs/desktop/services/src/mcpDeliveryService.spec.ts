import { describe, expect, it } from 'vitest';

import type { DeliveryBundle } from '@evidence-poc/evidence-api';

import { createMcpDeliveryService } from './mcpDeliveryService.js';

const bundle = (): DeliveryBundle =>
  ({
    schemaVersion: '9.0',
    apiId: 'procurement-api',
    mode: 'draft',
    journeys: [],
    hypermedia: [],
    hypermediaFormat: 'hal',
    affordances: [],
    diagnostics: [],
    digests: { model: `sha256:${'0'.repeat(64)}` },
    modelId: 'procurement',
    modelName: '商品采购',
    modelVersion: '1.1.0',
    routes: [
      {
        id: 'route.sign.bec92c11-2455-5e8f-a8c0-07e6e3759259',
        operationId: 'signContractProcurement',
        method: 'POST',
        path: '/procurements',
        purpose: 'sign',
        serviceId: 'service.procurement',
        contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        entityRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
        contractRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
        requestRef: null,
        confirmationRef: null,
        summary: '签署采购协议',
        shape: 'collection',
        responseShape: 'item',
        parameterEntityRefs: {
          contractId: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
        },
        itemPath: '/procurements/{contractId}',
        allowedPartyRoleRefs: [],
        exposure: 'internal',
        outputFields: [],
        rules: [],
        fields: [],
        derived: [],
        stamped: [],
        responses: [],
      },
      {
        id: 'route.read.bec92c11-2455-5e8f-a8c0-07e6e3759259',
        operationId: 'readContractProcurement',
        method: 'GET',
        path: '/procurements/{contractId}',
        purpose: 'read',
        serviceId: 'service.procurement',
        contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        entityRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
        contractRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
        requestRef: null,
        confirmationRef: null,
        summary: '读取采购协议',
        shape: 'collection',
        responseShape: 'item',
        parameterEntityRefs: {
          contractId: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
        },
        itemPath: '/procurements/{contractId}',
        allowedPartyRoleRefs: [],
        exposure: 'internal',
        outputFields: [],
        rules: [],
        fields: [],
        derived: [],
        stamped: [],
        responses: [],
      },
    ],
    services: [
      {
        id: 'b9f55ac3-a99f-5094-adb1-c06d8b3ffc2b',
        name: '采购',
        kind: 'fulfillment',
        contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        routePrefixes: ['/procurements'],
        routes: [
          'route.sign.bec92c11-2455-5e8f-a8c0-07e6e3759259',
          'route.read.bec92c11-2455-5e8f-a8c0-07e6e3759259',
        ],
        rootRefs: ['bec92c11-2455-5e8f-a8c0-07e6e3759259'],
        evidenceRefs: ['bec92c11-2455-5e8f-a8c0-07e6e3759259'],
        supplies: [],
        consumes: [],
        notes: '合同上下文。',
      },
    ],
    links: [
      {
        id: 'b4d06eb6-f3eb-5ecb-ac22-726494a21eea',
        from: 'service.wechat-payment',
        to: 'service.procurement',
        kind: 'capability',
        mode: 'async',
        label: '扮演支付凭证',
        viaRef: 'bc3872e8-2438-5923-a566-88f5bc9a3c3e',
      },
    ],
    openapi: {
      openapi: '3.1.0',
      info: { title: '商品采购', version: '6.0.0', description: '' },
      'x-evidence-model': 'procurement',
      'x-evidence-model-version': '1.1.0',
      'x-evidence-hypermedia-format': 'hal',
      paths: {
        '/procurements': { post: {} },
        '/procurements/{contractId}': { get: {} },
      },
      components: { schemas: {} },
      'x-evidence-services': [],
    },
    limitations: ['request.delivery 没有履约确认，未生成确认回调接口。'],
  }) as unknown as DeliveryBundle;

const service = () => createMcpDeliveryService(async () => bundle());

describe('createMcpDeliveryService', () => {
  it('counts the routes each service answers', async () => {
    const topology = await service().topology('/models/procurement');

    expect(topology.services[0]).toMatchObject({
      id: 'b9f55ac3-a99f-5094-adb1-c06d8b3ffc2b',
      kind: 'fulfillment',
      routeCount: 2,
      routePrefixes: ['/procurements'],
      routes: [
        'route.sign.bec92c11-2455-5e8f-a8c0-07e6e3759259',
        'route.read.bec92c11-2455-5e8f-a8c0-07e6e3759259',
      ],
    });
    expect(topology.links[0]).toMatchObject({ mode: 'async' });
    expect(topology.limitations).toHaveLength(1);
  });

  it('hands back the contract with its path count, not a claim of readiness', async () => {
    const contract = await service().openapi('/models/procurement');

    expect(contract.pathCount).toBe(2);
    expect(contract.document).toMatchObject({ openapi: '3.1.0' });
    expect(contract.limitations).toHaveLength(1);
  });
});
