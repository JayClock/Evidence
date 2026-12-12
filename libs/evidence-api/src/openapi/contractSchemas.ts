import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import type { DeliveryField, DeliveryRoute } from '../projection/routes.js';
import { SHARED_REQUEST_IDS } from '../projection/routes.js';
import { isProposalContractRead } from '../projection/routeHelpers.js';
import { componentName } from '../shared/primitives.js';
import { halSelf } from '../hypermedia/format.js';
import { problemCodes } from '../hypermedia/problem.js';
import { valueSchemaFor, z } from './zodSchemas.js';

// Uppercase names cannot collide with components derived from FM business keys.
export const hypermediaSchemaNames = ['HALLink', 'HALLinks'] as const;

type Shape = Record<string, z.ZodType<unknown>>;
const fieldSchema = (field: DeliveryField) =>
  valueSchemaFor(field.valueType, {
    description: field.meaning,
    ...(field.reason !== 'caller' && { readOnly: true }),
  });

const halLink = z
  .object({
    href: z.string(),
    templated: z.boolean().optional(),
    name: z.string().optional(),
    title: z.string().optional(),
    type: z.string().optional(),
    deprecation: z.string().optional(),
    profile: z.string().optional(),
    hreflang: z.string().optional(),
  })
  .strict();

export const problemDetails = z.object({
  type: z.url().meta({ format: 'uri' }),
  title: z.string().min(1),
  status: z.number().int().min(400).max(599),
  detail: z.string(),
  instance: z.string().meta({ format: 'uri-reference' }),
  code: z.enum(problemCodes),
  failedRuleRef: z.string().optional(),
  capabilityRef: z
    .strictObject({
      roleRef: z.string(),
      operation: z.string(),
      errorCode: z.string().optional(),
      retryable: z.boolean().optional(),
    })
    .optional(),
  errors: z
    .array(
      z.strictObject({
        pointer: z.string().regex(/^(?:\/(?:[^~/]|~[01])*)*$/),
        code: z.string().min(1),
        detail: z.string().optional(),
      }),
    )
    .optional(),
  _links: z.record(z.string(), z.union([halLink, z.array(halLink)])).optional(),
});

export const requestSchema = (route: DeliveryRoute) => {
  const shape: Shape = Object.fromEntries(
    route.fields.map((field) => {
      const cardinality = route.subjectInputs?.find(
        ({ name }) => name === field.name,
      )?.cardinality;
      const refs =
        cardinality && cardinality.max !== 1
          ? z.array(z.string().min(1)).min(cardinality.min)
          : undefined;
      const boundedRefs =
        refs && typeof cardinality?.max === 'number'
          ? refs.max(cardinality.max)
          : refs;
      const schema = boundedRefs
        ? boundedRefs
            .refine((ids) => new Set(ids).size === ids.length)
            .meta({ uniqueItems: true, description: field.meaning })
        : route.requestRefs !== undefined && field.name === SHARED_REQUEST_IDS
          ? z
              .array(z.string().min(1))
              .min(1)
              .refine((ids) => new Set(ids).size === ids.length)
              .meta({ uniqueItems: true, description: field.meaning })
          : valueSchemaFor(field.valueType, { description: field.meaning });
      return [field.name, field.required ? schema : schema.optional()];
    }),
  );
  return z.object(shape).strict();
};

/** Retain the same representative for each entity and collection as the public projection. */
const schemaRoutesOf = (routes: readonly DeliveryRoute[]) => {
  const items = new Map<string, DeliveryRoute>();
  const collections = new Map<string, DeliveryRoute>();
  for (const route of routes) {
    if (
      !items.has(route.entityRef) ||
      route.id === `route.read.${route.entityRef}`
    )
      items.set(route.entityRef, route);
    if (route.responseShape === 'collection')
      collections.set(route.entityRef, route);
  }
  return { items, collections };
};

const collectionName = (entityKey: string) =>
  `${componentName(entityKey)}Collection`;
const summaryName = (entityKey: string) => `${componentName(entityKey)}Summary`;

export const collectionRelOf = (route: DeliveryRoute): string => {
  if (route.collectionRel === undefined)
    throw new Error(`Missing collection relation: ${route.id}`);
  return route.collectionRel;
};

export const registerSchemas = (
  registry: OpenAPIRegistry,
  routes: readonly DeliveryRoute[],
) => {
  const { items, collections } = schemaRoutesOf(routes);
  const indexedContracts = new Set(
    routes.filter(isProposalContractRead).map(({ entityRef }) => entityRef),
  );
  const itemSchemas = new Map<string, z.ZodType<unknown>>();
  const collectionSchemas = new Map<string, z.ZodType<unknown>>();
  const error = registry.register('ProblemDetails', problemDetails);
  const link = registry.register('HALLink', halLink);
  const navigation = z
    .object({
      self: link,
      start: link.optional(),
      collection: link.optional(),
      status: link.optional(),
      curies: z
        .array(halLink.extend({ name: z.string(), templated: z.literal(true) }))
        .optional(),
    })
    .catchall(z.union([link, z.array(link)]));
  const links = registry.register('HALLinks', navigation);
  const root = (rels: string[]) =>
    registry.register(
      'ApiRoot',
      z.strictObject({
        _links: navigation.extend({
          'service-desc': link,
          'service-doc': link.optional(),
          ...Object.fromEntries(
            rels
              .filter((rel) => rel.startsWith('ev:'))
              .map((rel) => [rel, link.optional()]),
          ),
        }),
      }),
    );
  const hypermediaShape = {
    _links: links,
  };
  const contractIndexEntry = z
    .object({ id: z.string(), ...hypermediaShape })
    .strict();
  const resourceExamples = new Map(
    routes
      .filter((route) => route.id === `route.read.${route.entityRef}`)
      .map((route) => [route.entityRef, route.examples]),
  );
  for (const [ref, route] of items) {
    const fields = route.outputFields
      .filter(({ name }) => name !== '_links')
      .map((field) => [field, fieldSchema(field)] as const);
    const shape: Shape = Object.fromEntries(
      fields.map(([field, schema]) => [
        field.name,
        field.required ? schema : schema.optional(),
      ]),
    );
    if (route.requestRef === ref)
      shape.requestState = z
        .enum(['open', 'completed', 'breached'])
        .optional()
        .meta({ readOnly: true });
    const examples = (resourceExamples.get(ref) ?? route.examples).filter(
      (e) => e.expectedStatus < 400,
    );
    const item = z
      .object({ ...shape, ...hypermediaShape })
      .strict()
      .meta({
        description: route.summary,
        ...(examples.length === 0
          ? {}
          : {
              examples: examples.map(({ value }) => ({
                ...value,
                _links: halSelf(route.itemPath, route.hypermedia),
              })),
            }),
      });
    itemSchemas.set(
      ref,
      registry.register(componentName(route.entityKey), item),
    );

    const collectionRoute = collections.get(ref);
    if (!collectionRoute) continue;
    const rel = collectionRelOf(collectionRoute);
    const requiredIds = new Set(
      collectionRoute.outputFields
        .filter((field) => field.valueType === 'id' && field.required)
        .map((field) => field.name),
    );
    const summaryShape: Shape = Object.fromEntries(
      fields.map(([field, schema]) => [
        field.name,
        requiredIds.has(field.name) ? schema : schema.optional(),
      ]),
    );
    // An index can identify a contract even if the model has no explicit ID attribute.
    if (indexedContracts.has(ref)) summaryShape.id ??= z.string().optional();
    const summary = registry.register(
      summaryName(route.entityKey),
      z
        .object({
          ...hypermediaShape,
          ...summaryShape,
          ...(shape.requestState && { requestState: shape.requestState }),
        })
        .strict(),
    );
    const style = collectionRoute.pagination?.style;
    const paged = style && style !== 'none';
    const collection = z
      .object({
        _links: paged
          ? navigation.extend({
              first: link,
              prev: link.optional(),
              next: link.optional(),
              last: style === 'offset' ? link : link.optional(),
              search: halLink.extend({ templated: z.literal(true) }),
            })
          : links,
        _embedded: z.object({ [rel]: z.array(summary) }).strict(),
        ...(collectionRoute.pagination?.style === 'cursor'
          ? { nextCursor: z.string().min(1).nullable() }
          : {
              total: z.number().int().min(0),
              ...(collectionRoute.pagination?.style === 'offset' && {
                limit: z
                  .number()
                  .int()
                  .min(1)
                  .max(collectionRoute.pagination.maxPageSize),
                offset: z.number().int().min(0),
              }),
            }),
      })
      .strict();
    collectionSchemas.set(
      ref,
      registry.register(collectionName(route.entityKey), collection),
    );
  }
  const resource = (
    ref: string,
    shape: DeliveryRoute['responseShape'],
  ): z.ZodType<unknown> => {
    const resolved = (
      shape === 'collection' ? collectionSchemas : itemSchemas
    ).get(ref);
    if (!resolved)
      throw new Error(`Missing response schema: ${ref} (${shape})`);
    return resolved;
  };
  return { error, resource, contractIndexEntry, root };
};
