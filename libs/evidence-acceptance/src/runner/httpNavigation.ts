import { resolve } from 'ketting';
import { readResponseField as field } from '@evidence/fulfillment';
import { expandPath } from '@evidence/acceptance-compiler';
import { isRecord } from '@evidence/schema';
import { webUrl } from './webUrl.js';

export function parseNavigation(body: unknown) {
  const declared = field(body, '_links');
  const links = new Map(
    Object.entries(isRecord(declared) ? declared : {}).map(([rel, value]) => [
      rel,
      (Array.isArray(value) ? value : [value]).flatMap((entry) => {
        const href = field(entry, 'href');
        if (typeof href !== 'string' || !href || /[\\\s]/.test(href)) return [];
        return [
          {
            href,
            name: field(entry, 'name'),
            templated: field(entry, 'templated') === true,
          },
        ];
      }),
    ]),
  );
  return {
    listNavigation() {
      return [...links].flatMap(([rel, targets]) =>
        targets.map(({ name, href }) => ({
          kind: 'link' as const,
          rel,
          ...(typeof name === 'string' && { name }),
          href,
        })),
      );
    },
    link(rel: string, name?: string) {
      const link = links
        .get(rel)
        ?.find((entry) => name === undefined || entry.name === name);
      return link && { href: link.href, templated: link.templated };
    },
  };
}

export function followHal(
  link: { href: string; templated: boolean },
  base: URL,
  variables: Parameters<typeof expandPath>[1],
): URL {
  const href = link.templated ? expandPath(link.href, variables) : link.href;
  // Check the original reference before a URL resolver can normalize it.
  webUrl(href, base.href);
  return webUrl(resolve(base.href, href), base.href);
}
