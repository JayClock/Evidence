import { encodeUriJsonPointerSegment, isRecord } from '@evidence/schema';

export type Position =
  | 'oas'
  | 'map'
  | 'schema'
  | 'schemaMap'
  | 'example'
  | 'exampleMap'
  | 'link'
  | 'linkMap';

const schemaMaps = new Set([
  'properties',
  '$defs',
  'definitions',
  'patternProperties',
  'dependentSchemas',
  'dependencies',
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
const schemaKeywords = new Set([
  '$ref',
  '$dynamicRef',
  'type',
  'const',
  'enum',
  'properties',
  'items',
  'required',
  'allOf',
  'anyOf',
  'oneOf',
]);
const looksLikeSchema = (value: unknown) =>
  isRecord(value) && Object.keys(value).some((key) => schemaKeywords.has(key));

const oasMaps = new Set([
  'paths',
  'responses',
  'content',
  'headers',
  'webhooks',
  'callbacks',
  'encoding',
  'parameters',
  'pathItems',
  'requestBodies',
  'securitySchemes',
]);

/** Exclude example annotations from execution identity. Preserve property names,
 * schema literals and extensions, even when they contain an `examples` key. */
export function withoutContractExamples(
  input: unknown,
  position: 'oas' | 'map' | 'schema' | 'schemaMap' | 'schemaProperty' = 'oas',
): unknown {
  if (Array.isArray(input)) {
    let result: unknown[] | undefined;
    for (const [index, item] of input.entries()) {
      const projected = withoutContractExamples(item, position);
      if (projected !== item) (result ??= input.slice())[index] = projected;
    }
    return result ?? input;
  }
  if (!isRecord(input)) return input;
  let result: Record<string, unknown> | undefined;
  for (const [key, value] of Object.entries(input)) {
    let child: typeof position;
    if (position === 'schemaMap') child = 'schemaProperty';
    else if (position === 'map') child = 'oas';
    else if (
      (key === 'example' || key === 'examples') &&
      !looksLikeSchema(value)
    ) {
      delete (result ??= { ...input })[key];
      continue;
    } else if (position === 'schema' || position === 'schemaProperty') {
      if (schemaMaps.has(key)) child = 'schemaMap';
      else if (schemaLists.has(key) || schemaChildren.has(key))
        child = 'schema';
      else continue;
    } else {
      if (key.startsWith('x-') || key === 'default' || key === 'security')
        continue;
      if (key === 'schema') child = 'schema';
      else if (key === 'schemas') child = 'schemaMap';
      else child = oasMaps.has(key) && !Array.isArray(value) ? 'map' : 'oas';
    }
    const projected = withoutContractExamples(value, child);
    if (projected !== value) (result ??= { ...input })[key] = projected;
  }
  return result ?? input;
}

/** Visit OpenAPI reference positions without traversing literal example or schema instance data. */
export function visitContractReferences(
  input: unknown,
  position: Position,
  visit: (ref: string, position: Position) => void,
): void {
  if (Array.isArray(input)) {
    for (const item of input) visitContractReferences(item, position, visit);
    return;
  }
  if (!input || typeof input !== 'object') return;
  for (const [key, value] of Object.entries(input)) {
    let child: Position;
    if (position === 'schemaMap') child = 'schema';
    else if (position === 'map') child = 'oas';
    else if (position === 'exampleMap') child = 'example';
    else if (position === 'linkMap') child = 'link';
    else {
      if (
        key === '$ref' ||
        (position === 'schema' &&
          (key === '$dynamicRef' || key === '$recursiveRef'))
      ) {
        if (typeof value !== 'string')
          throw new Error(`OPENAPI_INVALID: ${key} must be a string`);
        visit(value, position);
        continue;
      }
      if (position === 'example') {
        if (key === 'externalValue')
          throw new Error(
            'OPENAPI_INVALID: external reference in Example.externalValue',
          );
        continue;
      }
      if (position === 'link') {
        if (key === 'operationRef') {
          if (typeof value !== 'string')
            throw new Error('OPENAPI_INVALID: operationRef must be a string');
          visit(value, 'oas');
        }
        continue;
      }
      if (position === 'schema') {
        if (key === '$id' && typeof value === 'string')
          throw new Error(
            'OPENAPI_INVALID: embedded schema identifiers change the reference base',
          );
        if (
          key === 'discriminator' &&
          isRecord(value) &&
          isRecord(value.mapping)
        ) {
          for (const ref of Object.values(value.mapping)) {
            if (typeof ref !== 'string')
              throw new Error(
                'OPENAPI_INVALID: discriminator mapping must name a schema',
              );
            visit(
              /^[\w.-]+$/.test(ref)
                ? `#/components/schemas/${encodeUriJsonPointerSegment(ref)}`
                : ref,
              'schema',
            );
          }
        }
        if (schemaMaps.has(key)) child = 'schemaMap';
        else if (schemaLists.has(key) || schemaChildren.has(key))
          child = 'schema';
        else continue;
      } else {
        if (
          key.startsWith('x-') ||
          key === 'example' ||
          key === 'default' ||
          key === 'security'
        )
          continue;
        if (key === 'schema') child = 'schema';
        else if (key === 'schemas') child = 'schemaMap';
        else if (key === 'examples') {
          if (Array.isArray(value)) continue;
          child = 'exampleMap';
        } else if (key === 'links') child = 'linkMap';
        else child = oasMaps.has(key) && !Array.isArray(value) ? 'map' : 'oas';
      }
    }
    visitContractReferences(value, child, visit);
  }
}
