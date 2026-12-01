import {
  contextIdOf,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import {
  isContractEntity,
  isDomainComponent,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
} from '@evidence-poc/evidence-schema';
import { pairEdgeId } from '../adapter/domainToLayoutTree.js';
import { domainRuleDependencies } from './domainRuleDependencies.js';
import type {
  ArchitectureRoute,
  ArchitectureRouteBinding,
  ArchitectureTopology,
  ElasticityEdgeKind,
  ElasticityOverlaySnapshot,
} from './types.js';

const syncSign = { kind: 'sync_sign', badge: '同步签约切换' } as const;
const asyncWait = { kind: 'async_wait', badge: '异步履约窗口' } as const;
const asyncCapability = {
  kind: 'async_capability',
  badge: '异步能力协作',
} as const;
const domainRead = { kind: 'domain_read', badge: '领域只读调用' } as const;
const domainSubject = { kind: 'domain_read', badge: '领域对象引用' } as const;

const servicePair = (from: string, to: string, viaRef?: string) =>
  JSON.stringify([from, to, viaRef]);

export function buildElasticityOverlay(
  graph: DomainGraph,
  topology: ArchitectureTopology | null,
  routes: readonly ArchitectureRouteBinding[],
): ElasticityOverlaySnapshot {
  const contexts = new Map(
    topology?.services.map((service) => [
      service.contextRef,
      {
        serviceId: service.id,
        serviceKind: service.kind,
        routePrefixes: service.routePrefixes,
        summary: service.notes,
      },
    ]),
  );
  const signing = new Set<string>();
  const capabilities = new Set<string>();
  const domainReads = new Set<string>();
  const subjects = new Set<string>();
  for (const { from, to, kind, mode, viaRef } of topology?.links ?? []) {
    if (kind === 'signs' && mode === 'sync') signing.add(servicePair(from, to));
    if (kind === 'capability' && mode === 'async')
      capabilities.add(servicePair(from, to, viaRef));
    if (kind === 'reads' && mode === 'reference')
      domainReads.add(servicePair(from, to));
    if (kind === 'subject' && mode === 'reference')
      subjects.add(servicePair(from, to, viaRef));
  }

  const nodes = new Map<
    string,
    { asyncWaitPoint: boolean; routes: ArchitectureRoute[] }
  >();
  for (const { entityRef, method, path, exposure } of routes) {
    const node = nodes.get(entityRef) ?? { asyncWaitPoint: false, routes: [] };
    node.routes.push({ method, path, exposure });
    nodes.set(entityRef, node);
  }

  const edges = new Map<string, { kind: ElasticityEdgeKind; badge: string }>();
  const directPairs = new Set<string>();
  for (const edge of graph.relationships()) {
    const source = graph.getEntity(edge.sourceRef);
    const target = graph.getEntity(edge.targetRef);
    if (!source || !target) continue;
    if (
      edge.kind === 'references' &&
      !edge.terminalRemedyKind &&
      (edge.flowKind ?? 'primary') === 'primary' &&
      isFulfillmentConfirmation(source) &&
      isFulfillmentRequest(target) &&
      source.contextRef === target.contextRef
    ) {
      directPairs.add(pairEdgeId(target.id, source.id));
      edges.set(edge.id, asyncWait);
      continue;
    }

    const from = contexts.get(contextIdOf(source) ?? '');
    const to = contexts.get(contextIdOf(target) ?? '');
    if (!from || !to || from === to) continue;
    if (
      edge.kind === 'plays_role' &&
      isFulfillmentConfirmation(source) &&
      capabilities.has(servicePair(from.serviceId, to.serviceId, target.id))
    ) {
      edges.set(edge.id, asyncCapability);
    } else if (edge.kind === 'references') {
      if (
        isContractEntity(source) &&
        target.kind === 'proposal' &&
        signing.has(servicePair(to.serviceId, from.serviceId))
      ) {
        edges.set(edge.id, syncSign);
      } else if (
        subjects.has(servicePair(from.serviceId, to.serviceId, target.id))
      ) {
        edges.set(
          edge.id,
          isDomainComponent(target) ? domainRead : domainSubject,
        );
      } else if (
        to.serviceKind === 'domain' &&
        target.kind !== 'thing' &&
        target.category !== 'context' &&
        domainReads.has(servicePair(from.serviceId, to.serviceId))
      ) {
        edges.set(edge.id, domainRead);
      }
    }
  }

  for (const { request, confirmations } of graph.fulfillmentPairs()) {
    if (confirmations.length === 0) continue;
    nodes.set(request.id, {
      asyncWaitPoint: true,
      routes: nodes.get(request.id)?.routes ?? [],
    });
    for (const confirmation of confirmations) {
      const id = pairEdgeId(request.id, confirmation.id);
      if (!directPairs.has(id)) edges.set(id, asyncWait);
    }
  }

  for (const {
    id,
    sourceContextRef,
    targetContextRef,
  } of domainRuleDependencies(graph)) {
    const from = contexts.get(sourceContextRef)?.serviceId;
    const to = contexts.get(targetContextRef)?.serviceId;
    if (
      from !== undefined &&
      to !== undefined &&
      domainReads.has(servicePair(from, to))
    )
      edges.set(id, domainRead);
  }

  return { contexts, nodes, edges };
}
