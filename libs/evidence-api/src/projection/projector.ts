import {
  strictValidateDomainModel,
  type DeliveryProjectionPolicy,
  type DomainModelDocument,
} from '@evidence/schema';

import { loadModelFromDocument, type ModelIndex } from '../model/modelIndex.js';
import {
  digestBytes,
  prettyCanonicalJson as canonicalJson,
} from '@evidence/schema';
import {
  buildModelDelivery,
  validateDeliveryExamples,
} from './modelDelivery.js';
import {
  buildDeliveryRoutes,
  type DeliveryExample,
  type DeliveryRoute,
} from './routes.js';
import { ruleDiagnostics } from './ruleDiagnostics.js';
import { generateDeliveryContract } from '../openapi/contractBuilder.js';
import {
  errorDiagnostic,
  normalizeDiagnostics,
  validateApiNetwork,
  type Diagnostic,
} from '../diagnostics.js';
import type { EvidenceApiSnapshot } from '../types.js';

import {
  resolveEffectiveRoutes,
  type CandidateRouteEntry,
} from './routeSelection.js';
import { type ApiSelectionDocument } from '@evidence/model-io';

export interface BuildProjectionInput {
  index: ModelIndex;
  selection?: ApiSelectionDocument;
  policy?: DeliveryProjectionPolicy;
  /** Return true to keep the declared example, false to omit it, or a replacement. */
  includeExample?: (example: DeliveryExample) => boolean | DeliveryExample;
}

export interface BuildProjectionResult {
  candidateRoutes: readonly CandidateRouteEntry[];
  projection: EvidenceApiSnapshot;
  diagnostics: readonly Diagnostic[];
}

const exampleRoutes = (
  candidates: readonly DeliveryRoute[],
  includeExample: BuildProjectionInput['includeExample'],
) =>
  includeExample
    ? candidates.map((route) => ({
        ...route,
        examples: route.examples.flatMap((example) => {
          const result = includeExample(example);
          return result === true ? [example] : result === false ? [] : [result];
        }),
      }))
    : candidates;

/** Projects the model and selected routes into a draft API contract. */
export const buildProjection = (
  input: BuildProjectionInput,
): BuildProjectionResult =>
  projectRoutes(
    input,
    buildDeliveryRoutes(input.index.document, undefined, input.index.graph),
  );

function projectRoutes(
  { index, selection, policy, includeExample }: BuildProjectionInput,
  candidates: readonly DeliveryRoute[],
): BuildProjectionResult {
  const { document: model, graph } = index;
  const routes = exampleRoutes(candidates, includeExample);
  const diagnostics: Diagnostic[] = [...index.diagnostics];
  const checked = strictValidateDomainModel(model);
  for (const issue of checked.issues) {
    diagnostics.push(
      errorDiagnostic('FM_INVALID', issue.message, issue.objectId, issue.path),
    );
  }
  diagnostics.push(...ruleDiagnostics(model, graph));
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

  const resolved = resolveEffectiveRoutes(
    model,
    routes,
    selection,
    graph,
    policy?.hypermedia.exposeTopLevelCollections,
  );
  diagnostics.push(...resolved.diagnostics);
  const delivery = buildModelDelivery(
    model,
    resolved.effectiveRoutes,
    routes,
    graph,
    policy,
  );
  diagnostics.push(
    ...validateDeliveryExamples(delivery.openapi, delivery.routes),
    ...validateApiNetwork(delivery.network),
  );
  const sorted = normalizeDiagnostics(diagnostics);
  const projection: EvidenceApiSnapshot = {
    ...delivery,
    apiId: 'default-api',
    mode: 'draft',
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
}

/** Reuse the selected topology when examples depend on a rehearsal of the contract. */
export function buildDeliveryWithExamples<T>(
  document: DomainModelDocument,
  options: Pick<BuildProjectionInput, 'selection' | 'policy'>,
  rehearse: (preview: EvidenceApiSnapshot) => {
    value: T;
    includeExample: NonNullable<BuildProjectionInput['includeExample']>;
  },
): { value: T; delivery: EvidenceApiSnapshot } {
  const { index } = loadModelFromDocument(document);
  const candidates = buildDeliveryRoutes(
    index!.document,
    undefined,
    index!.graph,
  );
  const { projection, candidateRoutes } = projectRoutes(
    { index: index!, ...options, includeExample: () => false },
    candidates,
  );
  const { value, includeExample } = rehearse(structuredClone(projection));
  // Apply the filter to all declared examples in candidate order.
  const examples = exampleRoutes(candidates, includeExample);
  const contract = generateDeliveryContract(
    index!.document,
    examples.filter((_, i) => candidateRoutes[i]!.selected),
    { links: projection.hypermedia, affordances: projection.affordances },
    options.policy,
  );
  return {
    value,
    delivery: {
      ...projection,
      ...contract,
      diagnostics: normalizeDiagnostics([
        ...projection.diagnostics,
        ...validateDeliveryExamples(contract.openapi, contract.routes),
      ]),
    },
  };
}

/** Synchronous authoring entry point used by desktop and agent previews. */
export const buildDelivery = (
  document: DomainModelDocument,
  selection?: ApiSelectionDocument,
  policy?: DeliveryProjectionPolicy,
  includeExample?: BuildProjectionInput['includeExample'],
): EvidenceApiSnapshot => {
  const { index } = loadModelFromDocument(document);
  return buildProjection({ index: index!, selection, policy, includeExample })
    .projection;
};
