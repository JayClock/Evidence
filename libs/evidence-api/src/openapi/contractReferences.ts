import { encodeUriJsonPointerSegment } from '@evidence/schema';

export type JsonObject = Record<string, unknown>;
export type Position =
  | 'oas'
  | 'map'
  | 'schema'
  | 'schemaMap'
  | 'example'
  | 'exampleMap';
const schemaMaps = new Set([
  'properties',
  '$defs',
  'definitions',
  'patternProperties',
  'dependentSchemas',
]);
const schemaLists = new Set(['allOf', 'anyOf', 'oneOf', 'prefixItems']);
const schemaChildren = new Set([
  'items',
  'additionalProperties',
  'additionalItems',
  'contains',
  'not',
  'if',
  'then',
  'else',
  'propertyNames',
  'unevaluatedProperties',
  'unevaluatedItems',
  'contentSchema',
]);
const oasMaps = new Set([
  'paths',
  'responses',
  'content',
  'headers',
  'links',
  'webhooks',
  'callbacks',
  'encoding',
  'parameters',
  'pathItems',
  'requestBodies',
  'securitySchemes',
]);

/** Walk generated OAS 3.1 reference positions, never instance data such as example values. */
export function mapContractReferences(
  input: unknown,
  position: Position,
  rewrite: (ref: string) => string,
  hoist?: (example: JsonObject, name: string, location: string) => JsonObject,
  location = '',
): unknown {
  if (Array.isArray(input))
    return input.map((item, i) =>
      mapContractReferences(
        item,
        position,
        rewrite,
        hoist,
        hoist ? `${location}/${i}` : '',
      ),
    );
  if (!input || typeof input !== 'object') return input;
  const obj = input as JsonObject;
  return Object.fromEntries(
    Object.entries(obj).map(([key, value]) => {
      const next = hoist
        ? `${location}/${encodeUriJsonPointerSegment(key)}`
        : '';
      const visit = (child: Position) =>
        mapContractReferences(value, child, rewrite, hoist, next);
      if (position === 'schemaMap') return [key, visit('schema')];
      if (position === 'map') return [key, visit('oas')];
      if (position === 'exampleMap')
        return [
          key,
          hoist && value && typeof value === 'object' && !('$ref' in value)
            ? hoist(value as JsonObject, key, next)
            : visit('example'),
        ];
      if (
        (key === '$ref' || (position === 'schema' && key === '$dynamicRef')) &&
        typeof value === 'string'
      )
        return [key, rewrite(value)];
      if (position === 'schema') {
        if (schemaMaps.has(key)) return [key, visit('schemaMap')];
        if (schemaLists.has(key) || schemaChildren.has(key))
          return [key, visit('schema')];
        return [key, value];
      }
      if (
        position === 'example' ||
        key.startsWith('x-') ||
        key === 'example' ||
        key === 'default'
      )
        return [key, value];
      if (key === 'schema') return [key, visit('schema')];
      if (key === 'schemas') return [key, visit('schemaMap')];
      if (key === 'examples')
        return [key, Array.isArray(value) ? value : visit('exampleMap')];
      return [
        key,
        visit(oasMaps.has(key) && !Array.isArray(value) ? 'map' : 'oas'),
      ];
    }),
  );
}
