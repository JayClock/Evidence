import { parseResponsePath } from '@evidence-poc/evidence-api/delivery';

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

export interface HalLink {
  href: string;
  templated: boolean;
}

function isAddress(value: unknown): value is string {
  return typeof value === 'string' && value !== '' && !/[\\\s]/.test(value);
}

export function halLink(
  body: unknown,
  rel: string,
  name?: string,
): HalLink | undefined {
  const value = field(field(body, '_links'), rel);
  const links = Array.isArray(value) ? value : [value];
  for (const link of links) {
    if (name !== undefined && field(link, 'name') !== name) continue;
    const href = field(link, 'href');
    if (isAddress(href))
      return { href, templated: field(link, 'templated') === true };
  }
  return undefined;
}

interface HalTemplate {
  target: string;
  contentType: 'application/json';
}

export function halTemplate(
  body: unknown,
  key: string,
): HalTemplate | undefined {
  const template = field(field(body, '_templates'), key);
  const target = field(template, 'target');
  const contentType = field(template, 'contentType');
  if (
    field(template, 'method') === 'POST' &&
    contentType === 'application/json' &&
    isAddress(target)
  )
    return { target, contentType };
  return undefined;
}

export function expandPath(
  template: string,
  variables: ReadonlyMap<string, unknown>,
): string {
  return template.replace(/\{([^{}]+)\}/g, (_, name: string) => {
    const value = variables.get(name);
    if (
      (typeof value !== 'string' && typeof value !== 'number') ||
      !String(value) ||
      value === '.' ||
      value === '..'
    )
      throw new Error(`Missing or invalid URI variable '${name}'`);
    return encodeURIComponent(value);
  });
}

export function webUrl(href: string, base?: string): URL {
  const url = new URL(href, base);
  if (
    /[{}\\\s]/.test(href) ||
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.hash
  )
    throw new Error('Expected an HTTP(S) URI without credentials or fragment');
  return url;
}

export function followHal(
  link: HalLink,
  base: URL,
  variables: ReadonlyMap<string, unknown>,
): URL {
  return webUrl(
    link.templated ? expandPath(link.href, variables) : link.href,
    base.href,
  );
}

export function followTemplate(
  template: HalTemplate,
  base: URL,
  variables: ReadonlyMap<string, unknown>,
): URL {
  return webUrl(expandPath(template.target, variables), base.href);
}
