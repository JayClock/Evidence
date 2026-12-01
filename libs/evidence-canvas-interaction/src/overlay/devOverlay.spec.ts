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
  services: (
    [
      ['context.product-sourcing', 'channel', '/inquiries'],
      ['context.product-procurement', 'fulfillment', '/orders'],
      ['context.product-catalog', 'domain', '/catalog'],
      ['context.shipping', 'capability', '/shipments'],
    ] as const
  ).map(([contextRef, kind, route]) => ({
    id: kind,
    contextRef,
    kind,
    routePrefixes: [route],
    notes: `${kind} summary`,
  })),
  links: [
    {
      kind: 'signs',
      mode: 'sync',
      from: 'channel',
      to: 'fulfillment',
      viaRef: 'evidence.procurement-contract',
    },
    {
      kind: 'capability',
      mode: 'async',
      from: 'capability',
      to: 'fulfillment',
      viaRef: 'role.shipping-receipt',
    },
    {
      kind: 'reads',
      mode: 'reference',
      from: 'fulfillment',
      to: 'domain',
      viaRef: 'thing.inventory',
    },
    {
      kind: 'subject',
      mode: 'reference',
      from: 'fulfillment',
      to: 'domain',
      viaRef: 'participant.product',
    },
  ],
};

const model = () => {
  const document = createFixtureDocument();
  document.entities.push(
    {
      type: 'entity',
      id: 'context.shipping',
      category: 'context',
      kind: 'contract',
      name: 'Shipping',
      label: '运输',
    },
    {
      type: 'entity',
      id: 'evidence.quote',
      category: 'evidence',
      kind: 'proposal',
      name: 'Quote',
      label: '报价',
      contextRef: 'context.product-sourcing',
    },
    {
      type: 'entity',
      id: 'evidence.shipping-receipt',
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      name: 'Shipping Receipt',
      label: '运输确认',
      contextRef: 'context.shipping',
    },
    {
      type: 'entity',
      id: 'evidence.quality-receipt',
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      name: 'Quality Receipt',
      label: '质量确认',
      contextRef: 'context.product-procurement',
    },
    {
      type: 'entity',
      id: 'role.freight-price',
      category: 'role',
      kind: 'domain',
      name: 'Freight Calculator',
      label: '运价计算器',
      contextRef: 'context.product-procurement',
    },
    {
      type: 'entity',
      id: 'role.shipping-receipt',
      category: 'role',
      kind: 'evidence',
      name: 'Shipping Receipt Role',
      label: '运输确认角色',
      contextRef: 'context.product-procurement',
    },
  );
  document.relationships.push(
    relationship('sign', 'evidence.procurement-contract', 'evidence.quote'),
    relationship(
      'play',
      'evidence.shipping-receipt',
      'role.shipping-receipt',
      'plays_role',
    ),
    relationship(
      'use',
      'evidence.delivery-confirmation',
      'role.shipping-receipt',
    ),
    relationship(
      'direct',
      'evidence.delivery-confirmation',
      'evidence.shipping-receipt',
    ),
    relationship(
      'local',
      'evidence.quality-receipt',
      'evidence.delivery-confirmation',
    ),
  );
  const [rule] = document.rules;
  if (!rule) throw new Error('Expected the fixture derivation rule');
  rule.bindings.inventory = { ref: 'thing.inventory' };
  rule.bindings.duplicate = { ref: 'thing.inventory' };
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
    const snapshot = buildDevOverlay(model(), topology, [
      { entityRef: 'evidence.delivery-request', ...route },
      { entityRef: 'evidence.delivery-request', ...read },
    ]);
    for (const service of topology.services) {
      expect(snapshot.contexts.get(service.contextRef)).toMatchObject({
        serviceId: service.id,
        serviceKind: service.kind,
        routePrefixes: service.routePrefixes,
        summary: service.notes,
      });
    }
    expect(snapshot.nodes.get('evidence.delivery-request')).toMatchObject({
      asyncWaitPoint: true,
      routes: [route, read],
    });
  });

  it('reuses topology modes and marks local fulfillment windows without including proofs', () => {
    const graph = model();
    const snapshot = buildDevOverlay(graph, topology, []);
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
          'evidence.delivery-request',
          'evidence.delivery-confirmation',
        ),
      ),
    ).toBeUndefined();
    expect(
      snapshot.edges.get(
        pairEdgeId('evidence.delivery-request', 'evidence.quality-receipt'),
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
    const withoutLinks = buildDevOverlay(graph, { ...topology, links: [] }, []);
    expect(
      [...withoutLinks.edges.values()].flatMap(
        ({ flowMode }) => flowMode ?? [],
      ),
    ).toEqual(['async_wait', 'async_wait']);
  });
});

describe('evolution overlay', () => {
  it('groups service boundaries, participants, and sockets by stability', () => {
    const snapshot = buildDevOverlay(model(), topology, []);
    expect(
      [...snapshot.contexts.values()].map(({ stabilityTier }) => stabilityTier),
    ).toEqual([
      'volatile_edge',
      'core_skeleton',
      'domain_policy',
      'volatile_edge',
    ]);
    expect(snapshot.nodes.get('thing.inventory')).toMatchObject({
      stabilityTier: 'domain_policy',
    });
    expect(snapshot.nodes.get('evidence.delivery-request')?.stabilityTier).toBe(
      'core_skeleton',
    );
    expect(snapshot.nodes.get('evidence.shipping-receipt')?.stabilityTier).toBe(
      'volatile_edge',
    );
    expect(snapshot.nodes.get('role.freight-price')?.isCalculator).toBe(true);
    expect(snapshot.nodes.get('role.shipping-receipt')?.isSocket).toBe(true);
    expect(snapshot.summary).toMatchObject({
      serviceCount: 4,
      calculatorCount: 1,
      isolatedSocketCount: 1,
      exposedCouplingCount: 1,
    });
  });

  it('points roleification from the consumer to the provider and ignores ordinary local references', () => {
    const snapshot = buildDevOverlay(model(), topology, []);
    for (const edgeId of ['play', 'use'])
      expect(snapshot.edges.get(edgeId)?.couplingStatus).toBe(
        'isolated_socket',
      );
    expect(snapshot.edges.get('local')).toBeUndefined();
    expect(snapshot.edges.get('direct')).toMatchObject({
      couplingStatus: 'exposed_coupling',
      actionableRoleify: {
        targetConfirmationRef: 'evidence.delivery-confirmation',
        providerConfirmationRef: 'evidence.shipping-receipt',
      },
    });
  });
});
