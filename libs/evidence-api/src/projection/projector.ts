import {
  strictValidateDomainModel,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';

import {
  digestBytes,
  loadModelFromDocument,
  type ModelIndex,
} from '../model/modelIndex.js';
import { prettyCanonicalJson as canonicalJson } from '@evidence-poc/evidence-schema';
import {
  buildModelDelivery,
  validateDeliveryExamples,
} from './modelDelivery.js';
import { buildDeliveryRoutes } from './routes.js';
import {
  errorDiagnostic,
  normalizeDiagnostics,
  validateApiNetwork,
  type Diagnostic,
} from '../diagnostics.js';
import type { EvidenceApiSnapshot } from '../types.js';
import { deriveJourneys, type HypermediaFormat } from '../hypermedia/weaver.js';

import {
  resolveEffectiveRoutes,
  type CandidateRouteEntry,
} from './routeSelection.js';
import type { ApiSelectionDocument } from '@evidence-poc/evidence-model-io';

export interface BuildProjectionInput {
  index: ModelIndex;
  selection?: ApiSelectionDocument;
  hypermediaFormat?: HypermediaFormat;
}

export interface BuildProjectionResult {
  candidateRoutes: readonly CandidateRouteEntry[];
  projection: EvidenceApiSnapshot;
  diagnostics: readonly Diagnostic[];
}

/** Projects the model and selected routes into a draft API contract. */
export const buildProjection = ({
  index,
  selection,
  hypermediaFormat,
}: BuildProjectionInput): BuildProjectionResult => {
  const model = index.document;
  const routes = buildDeliveryRoutes(model);
  const diagnostics: Diagnostic[] = [...index.diagnostics];
  const checked = strictValidateDomainModel(model);
  for (const issue of checked.issues) {
    diagnostics.push(
      errorDiagnostic('FM_INVALID', issue.message, issue.objectId, issue.path),
    );
  }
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

  const resolved = resolveEffectiveRoutes(model, routes, selection);
  diagnostics.push(...resolved.diagnostics);
  const delivery = buildModelDelivery(
    model,
    hypermediaFormat,
    resolved.effectiveRoutes,
    routes,
  );
  diagnostics.push(
    ...validateDeliveryExamples(delivery.openapi, delivery.routes),
    ...validateApiNetwork(delivery.network),
  );
  const sorted = normalizeDiagnostics(diagnostics);
  const projection: EvidenceApiSnapshot = {
    ...delivery,
    schemaVersion: '13.0',
    apiId: 'default-api',
    mode: 'draft',
    journeys: deriveJourneys(delivery.routes, delivery.affordances),
    diagnostics: sorted,
    digests: {
      model: index.modelDigest,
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
