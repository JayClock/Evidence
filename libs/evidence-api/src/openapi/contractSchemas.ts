import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import type { SchemaObject } from 'openapi3-ts/oas31';
import type { DeliveryField, DeliveryRoute } from '../delivery/routes.js';
import { SHARED_REQUEST_IDS } from '../delivery/routes.js';
import { componentName } from '../delivery/schemaName.js';
import { halSelf, type HypermediaFormat } from '../http/hypermedia.js';
import { valueSchemaFor, z } from './zodSchemas.js';

// Uppercase names cannot collide with components derived from FM business keys.
export const hypermediaSchemaNames = [
  'HALLink',
  'HALLinks',
  'HALFormsTemplates',
] as const;

type Shape = Record<string, z.ZodType<unknown>>;
type FieldExtensions = {
  'x-evidence-origin'?: DeliveryField['reason'];
  'x-evidence-caller-input': boolean;
  'x-evidence-rule'?: string;
  'x-evidence-derived-by-rule'?: string;
};

const withFieldMetadata = (
  field: DeliveryField,
  schema: z.ZodType<unknown>,
  keywords: FieldExtensions & Pick<SchemaObject, 'readOnly'>,
) => schema.openapi({ description: field.meaning, ...keywords });

const fieldSchema = (field: DeliveryField) =>
  withFieldMetadata(field, valueSchemaFor(field.valueType), {
    'x-evidence-origin': field.reason,
    'x-evidence-caller-input': field.reason === 'caller',
    ...(field.reason === 'caller' ? {} : { readOnly: true }),
    ...(field.ruleRef === undefined
      ? {}
      : {
          'x-evidence-rule': field.ruleRef,
          'x-evidence-derived-by-rule': field.ruleRef,
        }),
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

const halFormsProperty = z
  .object({
    name: z.string(),
    prompt: z.string(),
    required: z.boolean(),
    type: z.enum(['number', 'date']).optional(),
  })
  .strict();
const halFormsTemplate = z
  .object({
    title: z.string(),
    method: z.literal('POST'),
    target: z.string(),
    contentType: z.literal('application/json'),
    properties: z.array(halFormsProperty),
  })
  .strict();

export const requestSchema = (route: DeliveryRoute) => {
  const shape: Shape = Object.fromEntries(
    route.fields.map((field) => {
      const base =
        route.requestRefs !== undefined && field.name === SHARED_REQUEST_IDS
          ? z
              .array(z.string().min(1))
              .min(1)
              .refine((ids) => new Set(ids).size === ids.length)
              .openapi({ uniqueItems: true })
          : valueSchemaFor(field.valueType);
      const schema = withFieldMetadata(field, base, {
        'x-evidence-caller-input': true,
      });
      return [field.name, field.required ? schema : schema.optional()];
    }),
  );
  return z.object(shape).strict();
};

/** Retain the same representative for each entity and collection as the public projection. */
export const schemaRoutesOf = (routes: readonly DeliveryRoute[]) => {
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

export const collectionName = (entityKey: string) =>
  `${componentName(entityKey)}Collection`;
export const summaryName = (entityKey: string) =>
  `${componentName(entityKey)}Summary`;

export const collectionRelOf = (route: DeliveryRoute): string => {
  if (route.collectionRel === undefined)
    throw new Error(`Missing collection relation: ${route.id}`);
  return route.collectionRel;
};

export const registerSchemas = (
  registry: OpenAPIRegistry,
  routes: readonly DeliveryRoute[],
  format: HypermediaFormat,
) => {
  const { items, collections } = schemaRoutesOf(routes);
  const itemSchemas = new Map<string, z.ZodType<unknown>>();
  const collectionSchemas = new Map<string, z.ZodType<unknown>>();
  const link = registry.register('HALLink', halLink);
  const links = registry.register(
    'HALLinks',
    z
      .object({
        self: link,
        curies: z
          .array(
            halLink.extend({ name: z.string(), templated: z.literal(true) }),
          )
          .optional(),
      })
      .catchall(z.union([link, z.array(link)])),
  );
  const hypermediaShape = {
    _links: links,
    ...(format === 'hal-forms' && {
      _templates: registry
        .register('HALFormsTemplates', z.record(halFormsTemplate))
        .optional(),
    }),
  };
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
    const examples = (resourceExamples.get(ref) ?? route.examples).filter(
      (e) => e.expectedStatus < 400,
    );
    const item = z
      .object({ ...shape, ...hypermediaShape })
      .strict()
      .openapi({
        description: route.summary,
        ...(examples.length === 0
          ? {}
          : {
              examples: examples.map(({ value }) => ({
                ...value,
                _links: halSelf(route.itemPath),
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
    const summary = registry.register(
      summaryName(route.entityKey),
      z.object({ ...hypermediaShape, ...summaryShape }).strict(),
    );
    const collection = z
      .object({
        ...hypermediaShape,
        _embedded: z.object({ [rel]: z.array(summary) }).strict(),
        total: z.number().int().min(0),
      })
      .strict();
    collectionSchemas.set(
      ref,
      registry.register(collectionName(route.entityKey), collection),
    );
  }
  return (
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
};
