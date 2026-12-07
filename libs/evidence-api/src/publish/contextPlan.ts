import type { EvidenceApiSnapshot } from '../types.js';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import {
  analyzeCelExpression,
  collectCelCandidates,
} from '@evidence-poc/evidence-cel';
import {
  completenessFindings,
  createDomainGraph,
} from '@evidence-poc/evidence-model-core';

import { digestBytes } from '../model/modelIndex.js';
import { prettyCanonicalJson as canonicalJson } from '@evidence-poc/evidence-schema';
import { buildDelivery } from '../projection/projector.js';
import { assertOpenApiContract } from '../openapi/validateContract.js';
import {
  contextContractsOf,
  contractSliceOf,
} from '../openapi/contractSlice.js';
import {
  errorDiagnostic,
  normalizeDiagnostics,
  API_NETWORK_DIAGNOSTIC_CODES,
  validateApiNetwork,
  type Diagnostic,
} from '../diagnostics.js';
import {
  buildModelDelivery,
  type DeliveryContract,
} from '../projection/modelDelivery.js';
import type { DeliveryRoute } from '../projection/routes.js';
import { contextModelOf } from '../projection/contextModel.js';
import type { HypermediaFormat } from '../hypermedia/format.js';

import type { ApiSelectionDocument } from '@evidence-poc/evidence-model-io';

export interface ContextDelivery {
  contextId: string;
  status: 'ready' | 'blocked' | 'empty';
  issues: readonly Diagnostic[];
  contract?: DeliveryContract;
}

export interface ContextDeliveryPlan {
  modelId: string;
  modelDigest: string;
  contexts: readonly ContextDelivery[];
  aggregate: DeliveryContract;
  release: EvidenceApiSnapshot;
  warnings: readonly Diagnostic[];
}

export class ContextDeliveryBlockedError extends Error {}

/** Project once so addresses never depend on which contexts pass their gate. */
export async function planContextDelivery(
  input: DomainModelDocument,
  hypermediaFormat?: HypermediaFormat,
  selection?: ApiSelectionDocument,
): Promise<ContextDeliveryPlan> {
  const {
    model,
    contexts: byContext,
    ownerOf: entityOwner,
  } = contextModelOf(input);
  const snapshot = buildDelivery(model, hypermediaFormat, selection);
  const modelDigest = [...byContext.values()].some((issues) => issues.length)
    ? `sha256:${digestBytes(canonicalJson(input))}`
    : snapshot.digests.model;
  const contextIds = [...byContext.keys()].sort((a, b) => a.localeCompare(b));
  const entities = new Map(model.entities.map((entity) => [entity.id, entity]));
  const routes = new Map(snapshot.routes.map((route) => [route.id, route]));
  const rules = new Map(model.rules.map((rule) => [rule.id, rule]));
  const edges = new Map(model.relationships.map((edge) => [edge.id, edge]));
  const global: Diagnostic[] = [];
  const record = (issue: Diagnostic) => {
    let attributed = false;
    for (const ref of [issue.targetRef, ...(issue.relatedRefs ?? [])]) {
      if (ref === undefined) continue;
      const edge = edges.get(ref);
      const rule = rules.get(ref);
      const owners = edge
        ? [entityOwner(edge.sourceRef), entityOwner(edge.targetRef)]
        : [
            entityOwner(ref),
            routes.get(ref)?.contextRef,
            rule?.contextRef,
            ...(rule?.target ? [entityOwner(rule.target.entityRef)] : []),
          ];
      for (const owner of new Set(owners)) {
        const bucket = owner === undefined ? undefined : byContext.get(owner);
        if (!bucket) continue;
        bucket.push(issue);
        attributed = true;
      }
    }
    if (!attributed) global.push(issue);
  };
  snapshot.diagnostics
    .filter(({ severity }) => severity === 'error')
    .forEach(record);
  for (const { entityRef, message } of completenessFindings(model))
    record(errorDiagnostic('FM_INCOMPLETE', message, entityRef));
  const graph = createDomainGraph(model);
  for (const rule of model.rules) {
    for (const { code, message } of analyzeCelExpression({
      expression: rule.expression,
      candidates: collectCelCandidates({
        graph,
        ruleId: rule.id,
        entityRef: rule.target?.entityRef ?? rule.contextRef,
      }),
    }).diagnostics)
      record(errorDiagnostic(code, message, rule.id));
  }
  if (global.length > 0)
    throw new ContextDeliveryBlockedError(
      global.map(({ code, message }) => `${code}: ${message}`).join('\n'),
    );

  const ownedRoutes = new Map<string, DeliveryRoute[]>();
  const itemByEntity = new Map<string, DeliveryRoute>();
  for (const route of snapshot.routes) {
    const owned = ownedRoutes.get(route.contextRef) ?? [];
    owned.push(route);
    ownedRoutes.set(route.contextRef, owned);
    if (route.id === `route.read.${route.entityRef}`)
      itemByEntity.set(route.entityRef, route);
  }
  const dependencies = new Map<string, Set<string>>();
  const domainReferences = new Map<string, Set<string>>();
  const requireContext = (consumer: string, provider: string) => {
    if (consumer === provider) return;
    const target = entities.get(provider);
    const index =
      target?.category === 'context' && target.kind === 'domain'
        ? domainReferences
        : dependencies;
    const required = index.get(consumer) ?? new Set<string>();
    required.add(provider);
    index.set(consumer, required);
  };
  const requireItem = (consumer: string, ref: string) => {
    const provider = entityOwner(ref);
    if (
      provider &&
      (itemByEntity.has(ref) || entities.get(provider)?.kind === 'domain')
    )
      requireContext(consumer, provider);
  };
  for (const route of snapshot.routes) {
    for (const ref of new Set([
      ...Object.values(route.parameterEntityRefs),
      ...(route.requestRefs ?? []),
      ...(route.requestRef ? [route.requestRef] : []),
    ]))
      requireItem(route.contextRef, ref);
  }
  // A used evidence socket has at least one available confirmation provider.
  // Optional navigation links are rebuilt on the selected routes, not made prerequisites.
  const selectedEntities = new Map(
    snapshot.routes.map((route) => [route.entityRef, route]),
  );
  const providers = new Map<string, Set<string>>();
  for (const edge of model.relationships) {
    const source = entities.get(edge.sourceRef);
    const item = selectedEntities.get(edge.sourceRef);
    if (
      edge.kind !== 'plays_role' ||
      source?.kind !== 'fulfillment_confirmation' ||
      !item
    )
      continue;
    const group = providers.get(edge.targetRef) ?? new Set<string>();
    group.add(item.contextRef);
    providers.set(edge.targetRef, group);
  }
  const sockets = new Map<string, Set<string>>();
  const useSocket = (contextId: string, ref: string) => {
    const entity = entities.get(ref);
    if (
      entity?.category !== 'role' ||
      entity.kind !== 'evidence' ||
      !providers.has(ref)
    )
      return;
    const used = sockets.get(contextId) ?? new Set<string>();
    used.add(ref);
    sockets.set(contextId, used);
  };
  for (const edge of model.relationships) {
    const owner = entityOwner(edge.sourceRef);
    if (
      !owner ||
      !selectedEntities.has(edge.sourceRef) ||
      edge.kind !== 'references'
    )
      continue;
    useSocket(owner, edge.targetRef);
    const provider = entityOwner(edge.targetRef);
    if (provider && entities.get(provider)?.kind === 'domain')
      requireContext(owner, provider);
  }
  for (const rule of model.rules) {
    for (const binding of Object.values(rule.bindings)) {
      if (!('ref' in binding)) continue;
      useSocket(rule.contextRef, binding.ref);
      requireItem(rule.contextRef, binding.ref);
    }
  }
  for (const { id: contextId, name } of snapshot.contexts) {
    const issues = byContext.get(contextId)!;
    if (issues.length > 0) continue;
    try {
      const contract = contractSliceOf(
        snapshot,
        ownedRoutes.get(contextId) ?? [],
        name,
      );
      await assertOpenApiContract(contract);
    } catch (error) {
      issues.push(
        errorDiagnostic('API_CONTEXT_INVALID', String(error), contextId),
      );
    }
  }
  const ready = new Set(
    [...ownedRoutes.keys()].filter((id) => byContext.get(id)?.length === 0),
  );
  // Iterate to a fixed point: a provider may itself depend on a blocked context.
  let changed = true;
  while (changed) {
    changed = false;
    for (const id of ready) {
      const unavailable = [...(dependencies.get(id) ?? [])].filter(
        (ref) => !ready.has(ref),
      );
      const missing = [...(sockets.get(id) ?? [])].filter(
        (ref) =>
          ![...(providers.get(ref) ?? [])].some((provider) =>
            ready.has(provider),
          ),
      );
      if (!unavailable.length && !missing.length) continue;
      ready.delete(id);
      changed = true;
      byContext
        .get(id)!
        .push(
          errorDiagnostic(
            'API_DEPENDENCY_BLOCKED',
            `依赖接口未就绪：${[...unavailable, ...missing].sort().join('、')}`,
            id,
          ),
        );
    }
  }
  const selectedRoutes = snapshot.routes.filter(({ contextRef }) =>
    ready.has(contextRef),
  );
  const release =
    selectedRoutes.length === snapshot.routes.length
      ? snapshot
      : buildModelDelivery(
          model,
          snapshot.hypermediaFormat,
          selectedRoutes,
          snapshot.routes,
        );
  const aggregate = release.openapi;
  await assertOpenApiContract(aggregate);
  const views = new Map(
    contextContractsOf(release).map(({ contextId, contract }) => [
      contextId,
      contract,
    ]),
  );
  return {
    modelId: snapshot.modelId,
    modelDigest,
    aggregate,
    release:
      release === snapshot
        ? snapshot
        : {
            ...snapshot,
            ...release,
            diagnostics: normalizeDiagnostics([
              ...snapshot.diagnostics.filter(
                ({ code }) =>
                  !API_NETWORK_DIAGNOSTIC_CODES.some(
                    (networkCode) => networkCode === code,
                  ),
              ),
              ...validateApiNetwork(release.network),
            ]),
          },
    warnings: normalizeDiagnostics([
      ...snapshot.diagnostics.filter((issue) => issue.severity === 'warning'),
      ...[...ready].flatMap((id) => {
        const unavailable = [...(domainReferences.get(id) ?? [])].filter(
          (provider) => !ready.has(provider),
        );
        return unavailable.length
          ? [
              {
                code: 'API_DOMAIN_SUPPORT_UNAVAILABLE',
                severity: 'warning' as const,
                targetRef: id,
                relatedRefs: unavailable.sort(),
                message: `领域只读支撑契约未发布：${unavailable.join('、')}`,
              },
            ]
          : [];
      }),
    ]),
    contexts: contextIds.map((contextRef) => {
      const issues = normalizeDiagnostics(byContext.get(contextRef) ?? []);
      const contract = views.get(contextRef);
      return {
        contextId: contextRef,
        issues,
        status: contract ? 'ready' : issues.length ? 'blocked' : 'empty',
        ...(contract ? { contract } : {}),
      };
    }),
  };
}
