import {
  strictValidateDomainModel,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';

import {
  digestBytes,
  loadModelFromDocument,
  type ModelIndex,
} from './adapter/modelAdapter.js';
import { canonicalJson } from './canonicalJson.js';
import {
  buildModelDelivery,
  validateDeliveryExamples,
} from './delivery/modelDelivery.js';
import { buildDeliveryRoutes } from './delivery/routes.js';
import {
  errorDiagnostic,
  hasErrors,
  normalizeDiagnostics,
  type Diagnostic,
} from './diagnostics.js';
import {
  loadDesign,
  type DesignDocument,
  type JourneyOverlay,
  type RouteOverlay,
} from './loader/apiLoader.js';
import type { ApiJourneyStep, EvidenceApiSnapshot } from './types.js';
import { deriveJourneys, type HypermediaFormat } from './http/hateoasWeaver.js';
import { allowedCallerRoleRefs } from './delivery/addressing.js';

import {
  resolveEffectiveRoutes,
  type CandidateRouteEntry,
} from './delivery/routeSelection.js';
import type { ApiSelectionDocument } from '@evidence-poc/evidence-model-io';

export type Projection = EvidenceApiSnapshot;

export interface BuildProjectionInput {
  index: ModelIndex;
  selection?: ApiSelectionDocument;
  design?: DesignDocument;
  hypermediaFormat?: HypermediaFormat;
}

export interface BuildProjectionResult {
  candidateRoutes: readonly CandidateRouteEntry[];
  projection: EvidenceApiSnapshot;
  diagnostics: readonly Diagnostic[];
}

const parametersOf = (uri: string): string[] =>
  [...uri.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1]!).sort();

/** Model-derived baseline plus explicitly validated, route-keyed local overrides. */
export const buildProjection = ({
  index,
  design,
  selection,
  hypermediaFormat,
}: BuildProjectionInput): BuildProjectionResult => {
  const model = index.document;
  const baseline = buildDeliveryRoutes(model);
  const diagnostics: Diagnostic[] = [...index.diagnostics];
  const checked = strictValidateDomainModel(model);
  for (const issue of checked.issues) {
    diagnostics.push(
      errorDiagnostic('FM_INVALID', issue.message, issue.objectId, issue.path),
    );
  }
  const loaded = loadDesign('overlay.json', canonicalJson(design ?? {}));
  diagnostics.push(...loaded.diagnostics);
  const overlay = loaded.diagnostics.length === 0 ? loaded.design : null;
  const overrides = new Map(
    ((overlay?.['routes'] ?? []) as RouteOverlay[]).map((route) => [
      route.id,
      route,
    ]),
  );
  const routeIds = new Set(baseline.map((route) => route.id));
  for (const id of overrides.keys()) {
    if (!routeIds.has(id))
      diagnostics.push(
        errorDiagnostic('API_ROUTE_NOT_FOUND', '覆盖引用的模型路由不存在', id),
      );
  }
  const routes = baseline.map((route) => {
    const override = overrides.get(route.id);
    if (override === undefined) return route;
    const path = override.path ?? route.path;
    if (
      JSON.stringify(parametersOf(path)) !==
        JSON.stringify(parametersOf(route.path)) ||
      path.includes('//') ||
      /[{}]/.test(path.replace(/\{[^{}]+\}/g, ''))
    ) {
      diagnostics.push(
        errorDiagnostic(
          'API_PATH_INVALID',
          '覆盖路径必须保留原路由的路径参数且不能包含空段或未配对花括号',
          route.id,
        ),
      );
      return route;
    }
    return {
      ...route,
      path,
      itemPath:
        route.responseShape === 'item' && route.method === 'GET'
          ? path
          : route.itemPath,
      summary: override.summary ?? route.summary,
    };
  });
  // Every create response follows the final primary GET, even when only that GET is overridden.
  const primaries = new Map(
    routes
      .filter((route) => route.id === 'route.read.' + route.entityRef)
      .map((route) => [route.entityRef, route.path]),
  );
  for (const route of routes)
    route.itemPath = primaries.get(route.entityRef) ?? route.itemPath;
  const occupied = new Map<string, string>();
  for (const route of routes) {
    const key = `${route.method} ${route.path.replace(/\{[^{}]+\}/g, '{}')}`;
    const previous = occupied.get(key);
    if (previous !== undefined)
      diagnostics.push(
        errorDiagnostic(
          'API_ROUTE_COLLISION',
          `重复路由: ${key}`,
          route.id,
          undefined,
          [previous],
        ),
      );
    occupied.set(key, route.id);
  }

  const declared = (overlay?.['journeys'] ?? []) as JourneyOverlay[];
  const stepIds = new Set(declared.map((step) => step.id));
  const journeys: ApiJourneyStep[] = [];
  for (const step of declared) {
    const route = routes.find((item) => item.id === step.routeId);
    if (route === undefined) {
      diagnostics.push(
        errorDiagnostic('API_ROUTE_NOT_FOUND', '旅程引用的路由不存在', step.id),
      );
      continue;
    }
    if (!allowedCallerRoleRefs(route).includes(step.roleRef)) {
      diagnostics.push(
        errorDiagnostic(
          'API_ROLE_INVALID',
          '旅程调用方必须是该路由允许的当事人或回调角色',
          step.id,
        ),
      );
      continue;
    }
    for (const next of step.nextPossibleSteps ?? []) {
      if (!stepIds.has(next))
        diagnostics.push(
          errorDiagnostic(
            'API_JOURNEY_STEP_NOT_FOUND',
            `旅程后继步骤不存在: ${next}`,
            step.id,
          ),
        );
    }
    journeys.push({
      ...step,
      method: route.method,
      path: route.path,
      purpose: route.purpose,
      nextPossibleSteps: [...(step.nextPossibleSteps ?? [])],
    });
  }
  const resolved = resolveEffectiveRoutes(model, routes, selection);
  diagnostics.push(...resolved.diagnostics);
  const effectiveIds = new Set(
    resolved.effectiveRoutes.map((route) => route.id),
  );
  const includedSteps = journeys.filter((step) =>
    effectiveIds.has(step.routeId),
  );
  const includedStepIds = new Set(includedSteps.map((step) => step.id));
  const delivery = buildModelDelivery(
    model,
    overlay?.hypermediaFormat ?? hypermediaFormat,
    resolved.effectiveRoutes,
    routes,
  );
  diagnostics.push(
    ...validateDeliveryExamples(delivery.openapi, delivery.routes),
  );
  const sorted = normalizeDiagnostics(diagnostics);
  const projection: EvidenceApiSnapshot = {
    ...delivery,
    schemaVersion: '10.0',
    apiId: typeof overlay?.['id'] === 'string' ? overlay['id'] : 'default-api',
    mode: 'draft',
    journeys:
      declared.length === 0
        ? deriveJourneys(delivery.routes, delivery.affordances)
        : includedSteps.map((step) => ({
            ...step,
            nextPossibleSteps: step.nextPossibleSteps.filter((id) =>
              includedStepIds.has(id),
            ),
          })),
    diagnostics: sorted,
    digests: {
      model: index.modelDigest,
      ...(design === undefined
        ? {}
        : { design: digestBytes(canonicalJson(design)) }),
      ...(index.check == null
        ? {}
        : { checkReport: digestBytes(canonicalJson(index.check)) }),
    },
  };
  return {
    projection,
    diagnostics: sorted,
    candidateRoutes: resolved.candidateRoutes,
  };
};

/** Synchronous authoring entry point used by desktop and agent previews. */
export const buildDelivery = (
  document: DomainModelDocument,
  hypermediaFormat?: HypermediaFormat,
  selection?: ApiSelectionDocument,
): EvidenceApiSnapshot => {
  const { index } = loadModelFromDocument(document);
  return buildProjection({ index: index!, hypermediaFormat, selection })
    .projection;
};

/** Complete here means no API findings; it never means release authorization. */
export const isComplete = (projection: EvidenceApiSnapshot): boolean =>
  !hasErrors(projection.diagnostics) && projection.diagnostics.length === 0;
