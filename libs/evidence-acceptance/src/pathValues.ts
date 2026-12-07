import { parseResponsePath } from '@evidence-poc/evidence-api/delivery';
import { parseTemplate } from 'url-template';

export function field(value: unknown, key: string | number): unknown {
  return value !== null &&
    typeof value === 'object' &&
    Object.hasOwn(value, key)
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

export function responseValue(body: unknown, path: string): unknown {
  return parseResponsePath(path).reduce(field, body);
}

const pathSegment = parseTemplate('{value}');

export function expandPath(
  template: string,
  variables: ReadonlyMap<string, unknown>,
): string {
  // Evidence placeholders stand for one encoded segment, never RFC 6570
  // operators that could inject reserved delimiters into the request URL.
  return template.replace(/\{([^{}]+)\}/g, (_, name: string) => {
    const value = variables.get(name);
    if (
      (typeof value !== 'string' && typeof value !== 'number') ||
      !String(value) ||
      value === '.' ||
      value === '..'
    )
      throw new Error(`Missing or invalid URI variable '${name}'`);
    return pathSegment.expand({ value });
  });
}

/** A seed used only for rule inputs can have no modeled id attribute. */
export function domainSeedResourceId(
  ref: string,
  values: Record<string, unknown>,
): string {
  const id = values.id;
  return typeof id === 'number' || typeof id === 'string' ? String(id) : ref;
}
