import { Client, resolve } from 'ketting';
import { readResponseField as field } from '@evidence/fulfillment';
import { expandPath } from '@evidence/acceptance-compiler';
import { webUrl } from './webUrl.js';
export { webUrl } from './webUrl.js';

function isAddress(value: unknown): value is string {
  return typeof value === 'string' && value !== '' && !/[\\\s]/.test(value);
}
function entries(value: unknown): [string, unknown][] {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? Object.entries(value)
    : [];
}

const client = new Client('http://localhost');

/** Parse only navigation; Ketting never sends requests or loads embedded resources. */
export async function parseNavigation(body: unknown, base: URL) {
  const templates = new Map<string, string>();
  const links = Object.fromEntries(
    entries(field(body, '_links')).map(([rel, value]) => [
      rel,
      (Array.isArray(value) ? value : [value]).flatMap((entry) => {
        const href = field(entry, 'href');
        return isAddress(href)
          ? [
              {
                href,
                name: field(entry, 'name'),
                templated: field(entry, 'templated') === true,
              },
            ]
          : [];
      }),
    ]),
  );
  const actions = Object.fromEntries(
    entries(field(body, '_templates')).flatMap(([name, value]) => {
      const target = field(value, 'target');
      const method = field(value, 'method');
      const contentType = field(value, 'contentType');
      if (
        !isAddress(target) ||
        method !== 'POST' ||
        contentType !== 'application/json'
      )
        return [];
      templates.set(name, target);
      // Resolve the real target only after parameter substitution and URI checks.
      return [[name, { target: '/', method, contentType }]];
    }),
  );
  const state = await client.getStateForResponse(
    base.href,
    Response.json(
      { _links: links, _templates: actions },
      {
        headers: { 'content-type': 'application/prs.hal-forms+json' },
      },
    ),
  );
  return {
    listNavigation() {
      return [
        ...Object.entries(links).flatMap(([rel, candidates]) =>
          candidates.flatMap(({ name }) => {
            const link = state.links
              .getMany(rel)
              .find((entry) => entry.name === name);
            return link
              ? [
                  {
                    kind: 'link' as const,
                    rel,
                    ...(typeof name === 'string' && { name }),
                    href: link.href,
                  },
                ]
              : [];
          }),
        ),
        ...[...templates].flatMap(([key, href]) =>
          state.findAction(key)
            ? [{ kind: 'template' as const, key, href }]
            : [],
        ),
      ];
    },
    link(rel: string, name?: string) {
      const link = state.links
        .getMany(rel)
        .find((entry) => name === undefined || entry.name === name);
      return link && { href: link.href, templated: link.templated === true };
    },
    template(key: string) {
      const action = state.findAction(key);
      const target = templates.get(key);
      return action && target ? { target } : undefined;
    },
  };
}

function follow(href: string, base: URL): URL {
  // Check the original reference before a URL resolver can normalize it.
  webUrl(href, base.href);
  return webUrl(resolve(base.href, href), base.href);
}

export function followHal(
  link: { href: string; templated: boolean },
  base: URL,
  variables: ReadonlyMap<string, unknown>,
): URL {
  return follow(
    link.templated ? expandPath(link.href, variables) : link.href,
    base,
  );
}

export function followTemplate(
  template: { target: string },
  base: URL,
  variables: ReadonlyMap<string, unknown>,
): URL {
  return follow(expandPath(template.target, variables), base);
}
