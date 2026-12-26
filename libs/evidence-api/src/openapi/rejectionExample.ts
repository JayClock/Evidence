import { parseResponsePath } from '@evidence/fulfillment';
import {
  isProblemCode,
  isProblemHttpStatus,
} from '@evidence/delivery-contracts';
import { problemBody } from '../hypermedia/problem.js';
import { problemDetails } from './contractSchemas.js';

interface AssertedField {
  path: (string | number)[];
  value: unknown;
}

/** Only materialize values the story asserts. A sparse array or wildcard remains a JSONPath assertion. */
function assertedBody(
  assertions: Record<string, unknown> | undefined,
): unknown {
  if (!assertions || !Object.keys(assertions).length) return undefined;
  function body(fields: AssertedField[]): unknown {
    const whole = fields.find((field) => field.path.length === 0);
    if (whole) return whole.value;
    const children = new Map<string | number, AssertedField[]>();
    for (const {
      path: [key, ...path],
      value,
    } of fields) {
      const group = children.get(key!) ?? [];
      group.push({ path, value });
      children.set(key!, group);
    }
    const entries = Array.from(
      children,
      ([key, group]) => [key, body(group)] as const,
    );
    if (entries.some(([, value]) => value === undefined)) return undefined;
    if (entries.every(([key]) => typeof key === 'string'))
      return Object.fromEntries(entries);
    if (
      !entries.every(([key]) => typeof key === 'number' && key < entries.length)
    )
      return undefined;
    return entries
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, value]) => value);
  }
  try {
    return body(
      Object.entries(assertions).map(([path, value]) => ({
        path: parseResponsePath(path),
        value,
      })),
    );
  } catch {
    return undefined;
  }
}

export function rejectionBodyOf(
  assertions: Record<string, unknown> | undefined,
  status: number,
  path: string,
) {
  const body = assertedBody(assertions);
  if (
    !body ||
    typeof body !== 'object' ||
    !('code' in body) ||
    !isProblemCode(body.code) ||
    !isProblemHttpStatus(status)
  )
    return undefined;
  const parsed = problemDetails.safeParse({
    ...problemBody(
      status,
      body.code,
      path.replace(/\{([^}]+)\}/g, 'example-$1'),
    ),
    ...body,
  });
  return parsed.success && parsed.data.status === status
    ? parsed.data
    : undefined;
}
