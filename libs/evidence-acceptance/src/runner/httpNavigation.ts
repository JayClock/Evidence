import { Client, resolve } from 'ketting';
import { readResponseField as field } from '@evidence/fulfillment';
import { HAL_MEDIA_TYPE } from '@evidence/api/delivery';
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
  const state = await client.getStateForResponse(
    base.href,
    Response.json(
      { _links: links },
      {
        headers: { 'content-type': HAL_MEDIA_TYPE },
      },
    ),
  );
  return {
    listNavigation() {
      return Object.keys(links).flatMap((rel) =>
        state.links.getMany(rel).map(({ name, href }) => ({
          kind: 'link' as const,
          rel,
          ...(typeof name === 'string' && { name }),
          href,
        })),
      );
    },
    link(rel: string, name?: string) {
      const link = state.links
        .getMany(rel)
        .find((entry) => name === undefined || entry.name === name);
      return link && { href: link.href, templated: link.templated === true };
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
