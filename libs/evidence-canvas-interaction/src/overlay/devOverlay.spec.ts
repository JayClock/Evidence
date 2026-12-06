import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import type { RelationshipAST } from '@evidence-poc/evidence-schema';
import { describe, expect, it } from 'vitest';
import { createFixtureDocument } from '../../tests/support/fixtureModel.js';
import { pairEdgeId } from '../adapter/domainToLayoutTree.js';
import { computeFulfillmentLayout } from '../engine/fulfillmentLayout.js';
import { buildDevOverlay } from './devOverlay.js';
import type { ArchitectureTopology } from './types.js';

const relationship = (
  id: string,
  sourceRef: string,
  targetRef: string,
  kind: RelationshipAST['kind'] = 'references',
): RelationshipAST => ({
  type: 'relationship',
  id,
  kind,
  sourceRef,
  targetRef,
  label: id,
});

const topology: ArchitectureTopology = {
  contexts: (
    [
      ['35c9520e-e827-5d80-9f42-d2a4e1ad217f', 'channel', '/inquiries'],
      ['b42f9151-623d-5450-b4a0-8d9713d923bf', 'fulfillment', '/orders'],
      ['f1ce3090-1166-55d6-ab37-36bcecda11bd', 'domain', '/catalog'],
      ['7cbb4d78-3140-532e-a348-6f826d124514', 'capability', '/shipments'],
    ] as const
  ).map(([contextRef, kind, route]) => ({
    id: contextRef,
    kind,
    routePrefixes: [route],
    notes: `${kind} summary`,
  })),
  links: [
    {
      kind: 'signs',
      mode: 'sync',
      from: '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
      to: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
      viaRef: '4eb82518-e7e4-562a-a62b-694d6ed9f940',
    },
    {
      kind: 'capability',
      mode: 'async',
      from: '7cbb4d78-3140-532e-a348-6f826d124514',
      to: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
      viaRef: 'ef3dca89-56fa-54a2-a869-df494e0b765f',
    },
    {
      kind: 'reads',
      mode: 'reference',
      from: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
      to: 'f1ce3090-1166-55d6-ab37-36bcecda11bd',
      viaRef: '5afa0590-beb3-53e9-a423-4578e2f61936',
    },
    {
      kind: 'subject',
      mode: 'reference',
      from: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
      to: 'f1ce3090-1166-55d6-ab37-36bcecda11bd',
      viaRef: 'd1c8d619-49b7-5bbf-ab3e-c51a2d6f9182',
    },
  ],
};

const model = () => {
  const document = createFixtureDocument();
  document.entities.push(
    {
      type: 'entity',
      id: '7cbb4d78-3140-532e-a348-6f826d124514',
      key: 'context.shipping',
      category: 'context',
      kind: 'contract',
      name: 'Shipping',
      label: '运输',
    },
    {
      type: 'entity',
      id: '00dc400a-d9d0-52e8-a2e1-b978b9db7aed',
      key: 'evidence.quote',
      category: 'evidence',
      kind: 'proposal',
      name: 'Quote',
      label: '报价',
      contextRef: '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
    },
    {
      type: 'entity',
      id: '21d30197-ad8b-5800-ac38-afff772ef7cd',
      key: 'evidence.shipping-receipt',
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      name: 'Shipping Receipt',
      label: '运输确认',
      contextRef: '7cbb4d78-3140-532e-a348-6f826d124514',
    },
    {
      type: 'entity',
      id: '2f30f364-5469-5057-a91a-b686f293ad62',
      key: 'evidence.quality-receipt',
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      name: 'Quality Receipt',
      label: '质量确认',
      contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
    },
    {
      type: 'entity',
      id: '6c23946e-a2fe-538b-aca3-49264ff12d19',
      key: 'role.freight-price',
      category: 'role',
      kind: 'domain',
      name: 'Freight Calculator',
      label: '运价计算器',
      contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
    },
    {
      type: 'entity',
      id: 'ef3dca89-56fa-54a2-a869-df494e0b765f',
      key: 'role.shipping-receipt',
      category: 'role',
      kind: 'evidence',
      name: 'Shipping Receipt Role',
      label: '运输确认角色',
      contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
    },
  );
  document.relationships.push(
    relationship(
      'sign',
      '4eb82518-e7e4-562a-a62b-694d6ed9f940',
      '00dc400a-d9d0-52e8-a2e1-b978b9db7aed',
    ),
    relationship(
      'play',
      '21d30197-ad8b-5800-ac38-afff772ef7cd',
      'ef3dca89-56fa-54a2-a869-df494e0b765f',
      'plays_role',
    ),
    relationship(
      'use',
      '6b402d90-a772-5e64-a301-e5b2404b8ef3',
      'ef3dca89-56fa-54a2-a869-df494e0b765f',
    ),
    relationship(
      'direct',
      '6b402d90-a772-5e64-a301-e5b2404b8ef3',
      '21d30197-ad8b-5800-ac38-afff772ef7cd',
    ),
    relationship(
      'local',
      '2f30f364-5469-5057-a91a-b686f293ad62',
      '6b402d90-a772-5e64-a301-e5b2404b8ef3',
    ),
  );
  const [rule] = document.rules;
  if (!rule) throw new Error('Expected the fixture derivation rule');
  rule.bindings.inventory = { ref: '5afa0590-beb3-53e9-a423-4578e2f61936' };
  rule.bindings.duplicate = { ref: '5afa0590-beb3-53e9-a423-4578e2f61936' };
  return createDomainGraph(document);
};

describe('elasticity overlay', () => {
  it('projects all service kinds and groups route methods and exposure by entity', () => {
    const route = {
      method: 'POST',
      path: '/orders',
      exposure: 'external',
    } as const;
    const read = {
      method: 'GET',
      path: '/orders/{id}',
      exposure: 'internal',
    } as const;
    const entityRef = '6ac6863c-9d02-5af7-a463-9c4021c495f4';
    const otherRef = '4eb82518-e7e4-562a-a62b-694d6ed9f940';
    const bind = (
      id: string,
      detail: {
        method: string;
        path: string;
        exposure: 'external' | 'internal';
      },
      pruned = false,
    ) => ({
      ...detail,
      id,
      entityRef,
      kind: 'route' as const,
      reachable: !pruned,
      pruned,
      isEntrypoint: id === 'sign',
    });
    const snapshot = buildDevOverlay(model(), topology, {
      nodes: [
        bind('sign', route),
        bind('second-sign', { ...route, path: '/proposals/{id}/orders' }, true),
        bind('read', read),
        { ...bind('contract-sign', route), entityRef: otherRef },
      ],
      edges: [
        {
          sourceEntityRef: otherRef,
          targetEntityRef: '00dc400a-d9d0-52e8-a2e1-b978b9db7aed',
          rel: 'ev:sign',
          layer: 'transition',
          brokenByOverlay: false,
        },
      ],
      prunedEdges: [
        {
          sourceEntityRef: otherRef,
          targetEntityRef: '00dc400a-d9d0-52e8-a2e1-b978b9db7aed',
          rel: 'ev:alternate-sign',
          layer: 'transition',
          brokenByOverlay: true,
        },
      ],
    });
    expect(snapshot.summary).toMatchObject({
      reachableRouteCount: 3,
      totalRouteCount: 3,
      brokenChainCount: 1,
      unreachableRouteCount: 0,
    });
    expect(snapshot.edges.get('sign')).toMatchObject({
      flowMode: 'sync_sign',
      hypermediaStatus: 'broken_overlay',
      rels: ['ev:sign', 'ev:alternate-sign'],
    });
    expect(snapshot.nodes.get(otherRef)?.projectionHealth).toBe('broken');
    expect(snapshot.protocolEdges).toEqual([]);
    for (const service of topology.contexts) {
      expect(snapshot.contexts.get(service.id)).toMatchObject({
        contextId: service.id,
        contextKind: service.kind,
        routePrefixes: service.routePrefixes,
        summary: service.notes,
      });
    }
    expect(
      snapshot.nodes.get('6ac6863c-9d02-5af7-a463-9c4021c495f4'),
    ).toMatchObject({
      asyncWaitPoint: true,
      routes: [route, read],
      projectionHealth: 'partial_pruned',
      isEntrypoint: true,
    });
  });

  it('reuses topology modes and marks local fulfillment windows without including proofs', () => {
    const graph = model();
    const snapshot = buildDevOverlay(graph, topology, null);
    expect(snapshot.edges.get('sign')?.flowMode).toBe('sync_sign');
    expect(snapshot.edges.get('play')).toMatchObject({
      flowMode: 'async_capability',
      couplingStatus: 'isolated_socket',
      badge: '已隔离插槽',
    });
    expect(
      snapshot.edges.get('relation.confirmation-references-request')?.flowMode,
    ).toBe('async_wait');
    expect(
      snapshot.edges.get(
        pairEdgeId(
          '6ac6863c-9d02-5af7-a463-9c4021c495f4',
          '6b402d90-a772-5e64-a301-e5b2404b8ef3',
        ),
      ),
    ).toBeUndefined();
    expect(
      snapshot.edges.get(
        pairEdgeId(
          '6ac6863c-9d02-5af7-a463-9c4021c495f4',
          '2f30f364-5469-5057-a91a-b686f293ad62',
        ),
      )?.flowMode,
    ).toBe('async_wait');
    expect(snapshot.edges.has('relation.note-references-confirmation')).toBe(
      false,
    );
    expect(snapshot.edges.get('direct')?.flowMode).toBeUndefined();
    expect(
      snapshot.edges.get('relation.request-references-product'),
    ).toMatchObject({ flowMode: 'domain_read', badge: '领域对象引用' });

    const layout = computeFulfillmentLayout(graph);
    expect(layout.architectureEdges).toHaveLength(1);
    for (const edge of layout.architectureEdges) {
      expect(edge.points.length).toBeGreaterThan(1);
      expect(snapshot.edges.get(edge.relationshipId)?.flowMode).toBe(
        'domain_read',
      );
      expect(layout.edgeById.has(edge.relationshipId)).toBe(false);
    }
    const withoutLinks = buildDevOverlay(
      graph,
      { ...topology, links: [] },
      null,
    );
    expect(
      [...withoutLinks.edges.values()].flatMap(
        ({ flowMode }) => flowMode ?? [],
      ),
    ).toEqual(['async_wait', 'async_wait']);
  });
});

describe('evolution overlay', () => {
  it('groups service boundaries, participants, and sockets by stability', () => {
    const snapshot = buildDevOverlay(model(), topology, null);
    expect(
      [...snapshot.contexts.values()].map(({ stabilityTier }) => stabilityTier),
    ).toEqual([
      'volatile_edge',
      'core_skeleton',
      'domain_policy',
      'volatile_edge',
    ]);
    expect(
      snapshot.nodes.get('5afa0590-beb3-53e9-a423-4578e2f61936'),
    ).toMatchObject({
      stabilityTier: 'domain_policy',
    });
    expect(
      snapshot.nodes.get('6ac6863c-9d02-5af7-a463-9c4021c495f4')?.stabilityTier,
    ).toBe('core_skeleton');
    expect(
      snapshot.nodes.get('21d30197-ad8b-5800-ac38-afff772ef7cd')?.stabilityTier,
    ).toBe('volatile_edge');
    expect(
      snapshot.nodes.get('6c23946e-a2fe-538b-aca3-49264ff12d19')?.isCalculator,
    ).toBe(true);
    expect(
      snapshot.nodes.get('ef3dca89-56fa-54a2-a869-df494e0b765f')?.isSocket,
    ).toBe(true);
    expect(snapshot.summary).toMatchObject({
      contextCount: 4,
      calculatorCount: 1,
      isolatedSocketCount: 1,
      exposedCouplingCount: 1,
    });
  });

  it('points roleification from the consumer to the provider and ignores ordinary local references', () => {
    const snapshot = buildDevOverlay(model(), topology, null);
    for (const edgeId of ['play', 'use'])
      expect(snapshot.edges.get(edgeId)?.couplingStatus).toBe(
        'isolated_socket',
      );
    expect(snapshot.edges.get('local')).toBeUndefined();
    expect(snapshot.edges.get('direct')).toMatchObject({
      couplingStatus: 'exposed_coupling',
      actionableRoleify: {
        targetConfirmationRef: '6b402d90-a772-5e64-a301-e5b2404b8ef3',
        providerConfirmationRef: '21d30197-ad8b-5800-ac38-afff772ef7cd',
      },
    });
  });
});
