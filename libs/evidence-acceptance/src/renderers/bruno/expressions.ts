import { parseResponsePath } from '@evidence-poc/evidence-fulfillment';
import type { StepNavigation } from '@evidence-poc/evidence-acceptance-compiler';
import { literal, unsupported } from './literals.js';

export type LinkedNavigation = Exclude<StepNavigation, { kind: 'entry' }>;

/** A generated receipt ID can also appear in later inputs or expected results. */
export function boundValueExpression(
  value: unknown,
  ids: ReadonlyMap<string, string>,
  ref: string,
): string | undefined {
  if (typeof value === 'string') return ids.get(value);
  if (value === null || typeof value !== 'object') return;
  const entries = Object.entries(value);
  const expressions = entries.map(([, item]) =>
    boundValueExpression(item, ids, ref),
  );
  if (!expressions.some((expression) => expression !== undefined)) return;
  const bound = entries.map(([key, item], index) => {
    const expression =
      expressions[index] ?? `JSON.parse(${JSON.stringify(literal(item, ref))})`;
    return Array.isArray(value)
      ? expression
      : `[${JSON.stringify(key)}, ${expression}]`;
  });
  return Array.isArray(value)
    ? `[${bound.join(', ')}]`
    : `Object.fromEntries([${bound.join(', ')}])`;
}

function responseSegments(path: string, ref: string): (string | number)[] {
  try {
    return parseResponsePath(path);
  } catch (error) {
    return unsupported(
      ref,
      error instanceof Error ? error.message : String(error),
    );
  }
}

export function responseExpression(path: string, ref: string): string {
  return (
    'res.body' +
    responseSegments(path, ref)
      .map((key) =>
        typeof key === 'string' && /^[A-Za-z_$][\w$]*$/.test(key)
          ? `?.${key}`
          : `?.[${JSON.stringify(key)}]`,
      )
      .join('')
  );
}

export function addressKey(navigation: LinkedNavigation): string {
  if (navigation.kind === 'follow-location') return 'location';
  if (navigation.kind === 'follow-template')
    return `template:${navigation.key}`;
  return `link:${JSON.stringify([navigation.rel, navigation.name])}`;
}

export function addressExpression(navigation: LinkedNavigation): string {
  if (navigation.kind === 'follow-location') return 'res.getHeader("location")';
  if (navigation.kind === 'follow-template')
    return `res.body?._templates?.[${JSON.stringify(navigation.key)}]`;
  return `res.body?._links?.[${JSON.stringify(navigation.rel)}]`;
}

export function readAddress(
  navigation: LinkedNavigation,
  variable: string,
): string[] {
  const load = `const value = bru.getVar(${JSON.stringify(variable)});`;
  if (navigation.kind === 'follow-location')
    return [load, 'const templated = false;', 'let href = value;'];
  if (navigation.kind === 'follow-template')
    return [
      load,
      'const templated = true;',
      'let href = value?.method === "POST" && value?.contentType === "application/json" ? value.target : undefined;',
    ];
  const named =
    navigation.name === undefined
      ? ''
      : ` && entry.name === ${JSON.stringify(navigation.name)}`;
  return [
    load,
    `const link = (Array.isArray(value) ? value : [value]).find(entry => typeof entry?.href === "string"${named});`,
    'const templated = link?.templated === true;',
    'let href = link?.href;',
  ];
}
