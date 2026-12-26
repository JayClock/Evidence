import { strictValidateDomainModel } from '@evidence/model-core';
import {
  DEFAULT_WORKSPACE_CONFIG,
  type DeliveryProjectionPolicy,
} from '@evidence/delivery-contracts';
import {
  type ContractSnapshot,
  type DomainModelDocument,
  digestBytes,
  prettyCanonicalJson as canonicalJson,
} from '@evidence/schema';

import { loadModelFromDocument, type ModelIndex } from '../model/modelIndex.js';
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
import {
  generateDeliveryContract,
  projectApiOpenApi,
} from '../openapi/contractBuilder.js';
import { apiContractOf, type ApiContract } from '../openapi/apiContract.js';
import { applyRoutePolicies } from './routePolicies.js';
import {
  errorDiagnostic,
  normalizeDiagnostics,
  validateApiNetwork,
  type Diagnostic,
} from '../diagnostics.js';
import type { EvidenceApiSnapshot } from '../types.js';

import { resolveEffectiveRoutes } from './storyRouteActivation.js';

export interface BuildProjectionInput {
  index: ModelIndex;
  policy?: DeliveryProjectionPolicy;
  /** Return true to keep the declared example, false to omit it, or a replacement. */
  includeExample?: (example: DeliveryExample) => boolean | DeliveryExample;
}

export interface BuildProjectionResult {
  uncoveredCapabilities: readonly DeliveryRoute[];
  provenanceByRouteId: ReadonlyMap<string, readonly string[]>;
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

/** Projects the story-bound routes into a draft API contract. */
export const buildProjection = (
  input: BuildProjectionInput,
): BuildProjectionResult =>
  projectRoutes(
    input,
    buildDeliveryRoutes(input.index.document, undefined, input.index.graph),
  );

function projectRoutes(
  { index, policy, includeExample }: BuildProjectionInput,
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

  const resolved = resolveEffectiveRoutes(model, routes);
  diagnostics.push(...resolved.diagnostics);
  if (policy?.auth.scheme === 'none')
    for (const route of resolved.effectiveRoutes) {
      if (route.requiresAuth)
        diagnostics.push(
          errorDiagnostic(
            'API_READ_ROLE_CONFLICT',
            `查阅步骤声明了拒绝角色，需启用身份认证 ${route.path}`,
            route.id,
          ),
        );
    }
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
    uncoveredCapabilities: resolved.uncoveredCapabilities,
    provenanceByRouteId: resolved.provenanceByRouteId,
  };
}

/** Reuse the selected topology when examples depend on a rehearsal of the contract. */
export function buildDeliveryWithExamples<T>(
  document: DomainModelDocument,
  options: Pick<BuildProjectionInput, 'policy'> & {
    contractSnapshot?: ContractSnapshot;
  },
  rehearse: (preview: EvidenceApiSnapshot) => {
    value: T;
    includeExample: NonNullable<BuildProjectionInput['includeExample']>;
  },
): { value: T; delivery: EvidenceApiSnapshot; apiContract?: ApiContract } {
  const { index } = loadModelFromDocument(document);
  const candidates = buildDeliveryRoutes(
    index!.document,
    undefined,
    index!.graph,
  );
  const { projection } = projectRoutes(
    { index: index!, ...options, includeExample: () => false },
    candidates,
  );
  const { value, includeExample } = rehearse(structuredClone(projection));
  // Apply the filter to all declared examples in candidate order.
  const examples = exampleRoutes(candidates, includeExample);
  const routes = resolveEffectiveRoutes(
    index!.document,
    examples,
  ).effectiveRoutes;
  const policy = options.policy ?? DEFAULT_WORKSPACE_CONFIG.delivery;
  const apiContract =
    options.contractSnapshot &&
    apiContractOf(
      index!.document,
      {
        ...projection,
        routes: applyRoutePolicies(index!.document, routes, policy),
      },
      policy,
      options.contractSnapshot,
    );
  const contract = apiContract
    ? {
        routes: apiContract.data.routes,
        openapi: projectApiOpenApi(apiContract),
      }
    : generateDeliveryContract(
        index!.document,
        routes,
        { links: projection.hypermedia, affordances: projection.affordances },
        policy,
      );
  return {
    value,
    ...(apiContract && { apiContract }),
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
  policy?: DeliveryProjectionPolicy,
  includeExample?: BuildProjectionInput['includeExample'],
): EvidenceApiSnapshot => {
  const { index } = loadModelFromDocument(document);
  return buildProjection({ index: index!, policy, includeExample }).projection;
};
