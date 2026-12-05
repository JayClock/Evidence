import { expandPath, field } from '../pathValues.js';
export { expandPath, field, responseValue } from '../pathValues.js';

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
