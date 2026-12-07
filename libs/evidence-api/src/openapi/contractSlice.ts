import {
  dereference,
  unescapeJsonPointer,
  type Filesystem,
} from '@scalar/openapi-parser';
import {
  examplesForSchemas,
  methodOf,
  type DeliveryContract,
} from './contractBuilder.js';
import { hypermediaSchemaNames } from './contractSchemas.js';
import { metadataForTags } from './tagGroups.js';
import { componentName } from '../shared/primitives.js';
import type { ModelDelivery } from '../projection/modelDelivery.js';
import type { DeliveryRoute } from '../projection/routes.js';

const pointerSegment = (key: string) =>
  encodeURI(key.replaceAll('~', '~0').replaceAll('/', '~1')).replaceAll(
    '#',
    '%23',
  );
const aggregate = 'aggregate.json';

/** Select dependencies using Scalar, but publish the original, still-referenced schemas. */
function referencedComponents(
  openapi: DeliveryContract,
  paths: DeliveryContract['paths'],
  seeds: ReadonlySet<string>,
): DeliveryContract['components'] {
  const schemas = new Set(seeds);
  const examples = new Set<string>();
  // A virtual entrypoint keeps Scalar from walking unrelated aggregate operations
  // and components. It resolves only the roots of this view and their transitive refs.
  const roots = {
    paths: Object.fromEntries(
      Object.entries(paths).map(([path, entry]) => [
        path,
        Object.fromEntries(
          Object.keys(entry).map((method) => [
            method,
            { $ref: `${aggregate}#/paths/${pointerSegment(path)}/${method}` },
          ]),
        ),
      ]),
    ),
    components: {
      schemas: Object.fromEntries(
        [...seeds].map((key) => [
          key,
          { $ref: `${aggregate}#/components/schemas/${pointerSegment(key)}` },
        ]),
      ),
    },
  };
  const file = (
    filename: string,
    specification: Record<string, unknown>,
    isEntrypoint: boolean,
  ): Filesystem[number] => ({
    filename,
    specification,
    isEntrypoint,
    dir: '',
    references: [],
  });
  const { errors } = dereference(
    [file('view.json', roots, true), file(aggregate, { ...openapi }, false)],
    {
      onDereference: ({ ref }) => {
        const match = /^#\/components\/(schemas|examples)\/([^/]+)/.exec(ref);
        if (!match) return;
        (match[1] === 'schemas' ? schemas : examples).add(
          unescapeJsonPointer(match[2]!),
        );
      },
    },
  );
  if (errors?.length)
    throw new Error(`OPENAPI_INVALID: ${JSON.stringify(errors)}`);
  return {
    schemas: Object.fromEntries(
      Object.entries(openapi.components.schemas).filter(([name]) =>
        schemas.has(name),
      ),
    ),
    examples: Object.fromEntries(
      Object.entries(openapi.components.examples).filter(([name]) =>
        examples.has(name),
      ),
    ),
  };
}

/** Slice operations and their components without rebuilding public addresses. */
export function contractSliceOf(
  { openapi }: Pick<ModelDelivery, 'openapi'>,
  owned: readonly DeliveryRoute[],
  title: string,
): DeliveryContract {
  const paths: DeliveryContract['paths'] = {};
  const tags = new Set<string>();
  for (const route of owned) {
    const method = methodOf(route.method);
    const operation = openapi.paths[route.path]?.[method];
    if (operation === undefined)
      throw new Error(`API operation missing from aggregate: ${route.id}`);
    for (const tag of operation.tags ?? []) tags.add(tag);
    (paths[route.path] ??= {})[method] = operation;
  }
  const seeds = new Set<string>([
    // Item representations and the media format are published even if not
    // directly referenced by an operation in this view.
    ...owned.map(({ entityKey }) => componentName(entityKey)),
    ...hypermediaSchemaNames.filter((name) =>
      Object.hasOwn(openapi.components.schemas, name),
    ),
  ]);
  const components = referencedComponents(openapi, paths, seeds);
  return {
    ...openapi,
    ...metadataForTags(tags),
    info: { ...openapi.info, title },
    paths,
    components: {
      ...components,
      examples: { ...examplesForSchemas(owned), ...components.examples },
    },
  };
}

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
