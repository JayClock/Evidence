import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import type { RelationshipAST } from '@evidence-poc/evidence-schema';
import { describe, expect, it } from 'vitest';
import { createFixtureDocument } from '../../tests/support/fixtureModel.js';
import { pairEdgeId } from '../adapter/domainToLayoutTree.js';
import { computeFulfillmentLayout } from '../engine/fulfillmentLayout.js';
import { buildElasticityOverlay } from './elasticityOverlay.js';
import { buildEvolutionOverlay } from './evolutionOverlay.js';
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
      id: 'role.shipping-receipt',
      category: 'role',
      kind: 'evidence',
      name: 'Shipping Receipt Role',
      label: '运输确认角色',
      contextRef: 'context.product-procurement',
    },
    {
      type: 'entity',
      id: 'thing.checker',
      category: 'participant',
      kind: 'thing',
      name: 'Inventory Checker',
      label: '库存核验器',
      contextRef: 'context.product-catalog',
      domainRole: 'checker',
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
  rule.bindings.checker = { ref: 'thing.checker' };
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
    const snapshot = buildElasticityOverlay(model(), topology, [
      { entityRef: 'evidence.delivery-request', ...route },
      { entityRef: 'evidence.delivery-request', ...read },
    ]);
    for (const service of topology.services) {
      expect(snapshot.contexts.get(service.contextRef)).toEqual({
        serviceId: service.id,
        serviceKind: service.kind,
        routePrefixes: service.routePrefixes,
        summary: service.notes,
      });
    }
    expect(snapshot.nodes.get('evidence.delivery-request')).toEqual({
      asyncWaitPoint: true,
      routes: [route, read],
    });
  });

  it('reuses topology modes and marks local fulfillment windows without including proofs', () => {
    const graph = model();
    const snapshot = buildElasticityOverlay(graph, topology, []);
    expect(snapshot.edges.get('sign')?.kind).toBe('sync_sign');
    expect(snapshot.edges.get('play')?.kind).toBe('async_capability');
    expect(
      snapshot.edges.get('relation.confirmation-references-request')?.kind,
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
      )?.kind,
    ).toBe('async_wait');
    expect(snapshot.edges.has('relation.note-references-confirmation')).toBe(
      false,
    );
    expect(snapshot.edges.has('direct')).toBe(false);
    expect(
      snapshot.edges.get('relation.request-references-product'),
    ).toMatchObject({ kind: 'domain_read', badge: '领域对象引用' });

    const layout = computeFulfillmentLayout(graph);
    expect(layout.architectureEdges).toHaveLength(2);
    for (const edge of layout.architectureEdges) {
      expect(edge.points.length).toBeGreaterThan(1);
      expect(snapshot.edges.get(edge.relationshipId)?.kind).toBe('domain_read');
      expect(layout.edgeById.has(edge.relationshipId)).toBe(false);
    }
    const withoutLinks = buildElasticityOverlay(
      graph,
      { ...topology, links: [] },
      [],
    );
    expect([...withoutLinks.edges.values()].map(({ kind }) => kind)).toEqual([
      'async_wait',
      'async_wait',
    ]);
  });
});

describe('evolution overlay', () => {
  it('groups service boundaries, calculators, and sockets by stability', () => {
    const snapshot = buildEvolutionOverlay(model(), topology.services);
    expect([...snapshot.contexts.values()].map(({ tier }) => tier)).toEqual([
      'volatile_edge',
      'core_skeleton',
      'domain_policy',
      'volatile_edge',
    ]);
    expect(snapshot.nodes.get('thing.checker')).toMatchObject({
      tier: 'domain_policy',
      isCalculator: true,
    });
    expect(snapshot.nodes.get('evidence.delivery-request')?.tier).toBe(
      'core_skeleton',
    );
    expect(snapshot.nodes.get('evidence.shipping-receipt')?.tier).toBe(
      'volatile_edge',
    );
    expect(snapshot.nodes.get('role.shipping-receipt')?.isSocket).toBe(true);
    expect(snapshot.summary).toEqual({
      isolatedSocketCount: 1,
      exposedCouplingCount: 1,
      calculatorCount: 1,
    });
  });

  it('points roleification from the consumer to the provider and ignores ordinary local references', () => {
    const snapshot = buildEvolutionOverlay(model(), topology.services);
    for (const edgeId of ['play', 'use'])
      expect(snapshot.edges.get(edgeId)?.status).toBe('isolated_socket');
    expect(snapshot.edges.get('local')).toBeUndefined();
    expect(snapshot.edges.get('direct')).toMatchObject({
      status: 'exposed_coupling',
      actionableRoleify: {
        targetConfirmationRef: 'evidence.delivery-confirmation',
        providerConfirmationRef: 'evidence.shipping-receipt',
      },
    });
  });
});
