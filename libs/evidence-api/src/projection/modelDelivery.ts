import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';

import { compileSchema } from '../schemas/jsonSchema.js';
import { errorDiagnostic, type Diagnostic } from '../diagnostics.js';
import {
  buildApiNetwork,
  selectHypermedia,
  type ApiNetwork,
} from '../hypermedia/network.js';
import { weaveHypermedia } from '../hypermedia/weaver.js';
import {
  halSelf,
  type HypermediaAffordance,
  type HypermediaFormat,
  type HypermediaLink,
} from '../hypermedia/format.js';
import {
  examplesForSchemas,
  generateDeliveryContract,
  methodOf,
  type DeliveryContract,
} from '../openapi/contractBuilder.js';
import {
  collectionName,
  errorResponseName,
  hypermediaSchemaNames,
  schemaRoutesOf,
  summaryName,
} from '../openapi/contractSchemas.js';
import { resolveEffectiveRoutes } from './routeSelection.js';
import { componentName } from '../shared/primitives.js';
import { metadataForTags } from '../openapi/tagGroups.js';
import { buildDeliveryRoutes, type DeliveryRoute } from './routes.js';
import {
  buildDeliveryTopology,
  type DeliveryLink,
  type ContextBoundary,
} from './topology.js';

export type { DeliveryContract } from '../openapi/contractBuilder.js';

/** Project the final routes without inventing addresses outside the model. */
export const buildDeliveryContract = (
  document: DomainModelDocument,
  routes: readonly DeliveryRoute[] = resolveEffectiveRoutes(
    document,
    buildDeliveryRoutes(document),
  ).effectiveRoutes,
  hypermediaFormat: HypermediaFormat = 'hal',
): DeliveryContract =>
  generateDeliveryContract(document, routes, hypermediaFormat).openapi;

const hypermediaSchemasOf = ({ components: { schemas } }: DeliveryContract) =>
  Object.fromEntries(
    hypermediaSchemaNames.flatMap((name) =>
      Object.hasOwn(schemas, name) ? [[name, schemas[name]!]] : [],
    ),
  );

/** An item schema with the local OpenAPI references needed to validate it in isolation. */
export function itemResponseSchemaOf(
  contract: DeliveryContract,
  entityKey: string,
): Record<string, unknown> {
  const schema = contract.components.schemas[componentName(entityKey)];
  if (!schema) throw new Error(`API item schema missing: ${entityKey}`);
  return { ...schema, components: { schemas: hypermediaSchemasOf(contract) } };
}

const sliceSchemasOf = (
  openapi: DeliveryContract,
  owned: readonly DeliveryRoute[],
  keys: ReadonlyMap<string, string>,
) => {
  const schemas: DeliveryContract['components']['schemas'] =
    hypermediaSchemasOf(openapi);
  const include = (name: string) => {
    const schema = openapi.components.schemas[name];
    if (!schema) throw new Error(`API schema missing from aggregate: ${name}`);
    schemas[name] = schema;
  };
  if (
    owned.some((route) => route.responses.some(({ status }) => status >= 400))
  )
    include(errorResponseName);
  const { items, collections } = schemaRoutesOf(owned);
  for (const route of items.values()) include(componentName(route.entityKey));
  const includeCollection = (entityKey: string) => {
    include(collectionName(entityKey));
    include(summaryName(entityKey)); // The only nested named component of a collection.
  };
  for (const route of collections.values()) includeCollection(route.entityKey);
  for (const route of owned) {
    for (const { status, entityRef } of route.responses) {
      if (status < 200 || status >= 300 || entityRef === undefined) continue;
      if (route.responseShape === 'collection' && !collections.has(entityRef))
        includeCollection(keys.get(entityRef)!);
      else if (route.responseShape === 'item' && !items.has(entityRef))
        include(componentName(keys.get(entityRef)!));
    }
  }
  return schemas;
};

/** Slice final operations and their components without rebuilding public addresses. */
export const contractSliceOf = (
  { openapi, routes }: Pick<ModelDelivery, 'openapi' | 'routes'>,
  owned: readonly DeliveryRoute[],
  title: string,
): DeliveryContract => {
  const keys = new Map(
    routes.map(({ entityRef, entityKey }) => [entityRef, entityKey]),
  );
  const paths: DeliveryContract['paths'] = {};
  const tags = new Set<string>();
  for (const route of owned) {
    const method = methodOf(route.method);
    const operation = openapi.paths[route.path]?.[method];
    if (operation === undefined)
      throw new Error(`API operation missing from aggregate: ${route.id}`);
    for (const tag of operation.tags ?? []) tags.add(tag);
    const entry = paths[route.path] ?? {};
    entry[method] = operation;
    paths[route.path] = entry;
  }
  return {
    ...openapi,
    ...metadataForTags(tags),
    info: { ...openapi.info, title },
    paths,
    components: {
      schemas: sliceSchemasOf(openapi, owned, keys),
      examples: examplesForSchemas(owned),
    },
  };
};

export const contextContractsOf = (
  delivery: Pick<ModelDelivery, 'openapi' | 'routes' | 'contexts'>,
) =>
  delivery.contexts.map((context) => ({
    contextId: context.id,
    contract: contractSliceOf(
      delivery,
      delivery.routes.filter((route) => route.contextRef === context.id),
      context.name,
    ),
  }));

/** Example facts must satisfy the same payload contract as a real response. */
export const validateDeliveryExamples = (
  contract: DeliveryContract,
  routes: readonly DeliveryRoute[],
): Diagnostic[] => {
  const diagnostics: Diagnostic[] = [];
  for (const route of routes) {
    const facts = route.examples.filter(
      (example) => example.expectedStatus < 400,
    );
    if (!facts.length) continue;
    const schema = compileSchema(
      itemResponseSchemaOf(contract, route.entityKey),
    );
    for (const example of facts) {
      if (
        !schema.validate({
          ...example.value,
          _links: halSelf(route.itemPath),
        })
      )
        diagnostics.push(
          errorDiagnostic(
            'API_EXAMPLE_INVALID',
            `${example.label}: ${JSON.stringify(schema.errors())}`,
            route.entityRef,
          ),
        );
    }
  }
  return diagnostics;
};

/** The whole delivery, as one document a caller can write to disk. */
export interface ModelDelivery {
  network: ApiNetwork;
  modelId: string;
  modelName: string;
  modelVersion: string;
  routes: readonly DeliveryRoute[];
  hypermediaFormat: HypermediaFormat;
  hypermedia: readonly HypermediaLink[];
  affordances: readonly HypermediaAffordance[];
  contexts: readonly ContextBoundary[];
  links: readonly DeliveryLink[];
  openapi: DeliveryContract;
  /** Things the model cannot answer, printed so the sketch is not read as a release. */
  limitations: readonly string[];
}

const limitationsOf = (
  document: DomainModelDocument,
  routes: readonly DeliveryRoute[],
): string[] => {
  const graph = createDomainGraph(document);
  const limitations: string[] = [];
  const withoutConfirmation = graph
    .fulfillmentPairs()
    .filter(
      (pair) => pair.confirmations.length + pair.confirmationRoles.length === 0,
    );

  for (const pair of withoutConfirmation) {
    limitations.push(`${pair.request.key} 没有履约确认，未生成确认回调接口。`);
  }

  const derived = new Set(
    routes.flatMap(({ entityKey, derived }) =>
      derived.map(({ name }) => `${entityKey}.${name}`),
    ),
  );

  if (derived.size > 0) {
    limitations.push(
      `派生属性 ${[...derived].join('、')} 需要服务端的规则运行时求值，本契约只声明其来源。`,
    );
  }

  return limitations;
};

/** Composes routes, topology, contract and deployment into one document. */
export const buildModelDelivery = (
  document: DomainModelDocument,
  hypermediaFormat: HypermediaFormat = 'hal',
  routes: readonly DeliveryRoute[] = resolveEffectiveRoutes(
    document,
    buildDeliveryRoutes(document),
  ).effectiveRoutes,
  candidates: readonly DeliveryRoute[] = buildDeliveryRoutes(document),
): ModelDelivery => {
  const { contexts, links } = buildDeliveryTopology(document, routes);
  const byId = new Map(candidates.map((route) => [route.id, route]));
  for (const route of routes) byId.set(route.id, route);
  const allRoutes = [...byId.values()];
  const candidateGraph = weaveHypermedia(document, allRoutes, allRoutes);
  const hypermedia = selectHypermedia(
    candidateGraph,
    new Set(routes.map(({ id }) => id)),
  );
  const network = buildApiNetwork(document, routes, candidates, candidateGraph);
  const contract = generateDeliveryContract(
    document,
    routes,
    hypermediaFormat,
    hypermedia,
  );

  return {
    network,
    modelId: document.manifest.id,
    modelName: document.manifest.name,
    modelVersion: document.manifest.version,
    routes: contract.routes,
    hypermediaFormat,
    hypermedia: hypermedia.links,
    affordances: hypermedia.affordances,
    contexts,
    links,
    openapi: contract.openapi,
    limitations: limitationsOf(document, routes),
  };
};
