import { describe, expect, it } from 'vitest';

import type { DeliveryBundle } from '@evidence-poc/evidence-api';

import { createInProcessMcpSession } from './inProcessMcpSession.js';

const bundle = (): DeliveryBundle =>
  ({
    schemaVersion: '14.0',
    network: {
      nodes: [],
      edges: [],
      prunedEdges: [],
      entrypoints: [],
      clusters: [],
      breachDeclarations: [],
      roleLabels: {},
    },
    apiId: 'procurement-api',
    mode: 'draft',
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
        serviceIds: [],
        responses: [],
      },
      {
        id: 'route.read.bec92c11-2455-5e8f-a8c0-07e6e3759259',
        operationId: 'readContractProcurement',
        method: 'GET',
        path: '/procurements/{contractId}',
        purpose: 'read',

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
        serviceIds: [],
        responses: [],
      },
    ],
    contexts: [
      {
        id: 'e0d0675e-06b3-5915-af89-0107287723fe',
        name: '采购',
        kind: 'fulfillment',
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
        from: 'c5bedf93-d5a9-597b-83b4-dd0597ac2c92',
        to: 'e0d0675e-06b3-5915-af89-0107287723fe',
        kind: 'capability',
        mode: 'async',
        label: '扮演支付凭证',
        viaRef: 'bc3872e8-2438-5923-a566-88f5bc9a3c3e',
      },
    ],
    openapi: {
      openapi: '3.1.0',
      info: { title: '商品采购', version: '6.0.0', description: '' },

      paths: {
        '/procurements': { post: {} },
        '/procurements/{contractId}': { get: {} },
      },
      components: { schemas: {} },
    },
    limitations: ['request.delivery 没有履约确认，未生成确认回调接口。'],
  }) as unknown as DeliveryBundle;

const client = () =>
  createInProcessMcpSession({
    rootPath: '/models/procurement',
    modelRoot: '/models/procurement/.evidence/model',
    loadSavedDelivery: async () => bundle(),
  }).client;

describe('saved MCP delivery reads', () => {
  it('counts the routes each service answers', async () => {
    const topology = await client().readContextTopology();

    expect(topology.contexts[0]).toMatchObject({
      id: 'e0d0675e-06b3-5915-af89-0107287723fe',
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
    const contract = await client().exportOpenApiContract();

    expect(contract.pathCount).toBe(2);
    expect(contract.document).toMatchObject({ openapi: '3.1.0' });
    expect(contract.limitations).toHaveLength(1);
  });
});
