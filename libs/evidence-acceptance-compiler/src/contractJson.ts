import { isJsonValue } from '@evidence/schema';
import { z } from 'zod';

export function requireContractJson(
  value: unknown,
  invalid: () => Error,
  allowAbsentFields = false,
): void {
  const ancestors = new Set<object>();
  function check(item: unknown): void {
    if (item === null || typeof item !== 'object') {
      if (!isJsonValue(item)) throw invalid();
      return;
    }
    const array = Array.isArray(item);
    const prototype = Object.getPrototypeOf(item);
    const keys = Reflect.ownKeys(item);
    if (
      ancestors.has(item) ||
      (array
        ? prototype !== Array.prototype || keys.length !== item.length + 1
        : prototype !== Object.prototype && prototype !== null)
    )
      throw invalid();
    ancestors.add(item);
    for (const key of keys) {
      if (array && key === 'length') continue;
      const property = Object.getOwnPropertyDescriptor(item, key)!;
      if (
        typeof key !== 'string' ||
        !property.enumerable ||
        !Object.hasOwn(property, 'value') ||
        (array && (!/^(0|[1-9]\d*)$/.test(key) || Number(key) >= item.length))
      )
        throw invalid();
      if (!array && allowAbsentFields && property.value === undefined) continue;
      check(property.value);
    }
    ancestors.delete(item);
  }
  check(value);
}

export function readVersionedContract<T>(
  schema: z.ZodType<T>,
  input: unknown,
  code: string,
): T {
  requireContractJson(
    input,
    () => new Error(code + ': expected finite JSON data'),
  );
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    throw new Error(code + ': ' + issue.path.join('.') + ' ' + issue.message);
  }
  return parsed.data;
}

export function generateContractSchema(kind: string, schema: z.ZodObject) {
  const version = schema.shape.schemaVersion;
  if (!(version instanceof z.ZodLiteral) || typeof version.value !== 'number')
    throw new Error(`CONTRACT_SCHEMA_VERSION: ${kind}`);
  return {
    $id: `https://jayclock.dev/evidence/${kind}/v${version.value}.schema.json`,
    ...z.toJSONSchema(schema, {
      target: 'draft-2020-12',
      io: 'output',
      reused: 'ref',
    }),
  };
}

export const contractDigestSchema = z.string().regex(/^sha256:[0-9a-f]{64}$/);
