import { parseResponsePath } from '@evidence/fulfillment';
import type { StepNavigation } from '@evidence/acceptance-compiler';
import { literal, unsupported } from './literals.js';

export type LinkedNavigation = Exclude<StepNavigation, { kind: 'entry' }>;

/** A generated receipt ID can also appear in later inputs or expected results. */
export function boundValueExpression(
  value: unknown,
  ids: Pick<ReadonlyMap<string, string>, 'get'>,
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
  return `link:${JSON.stringify([navigation.rel, navigation.name])}`;
}

export function addressExpression(navigation: LinkedNavigation): string {
  if (navigation.kind === 'follow-location') return 'res.headers.location';
  return `res.body?._links?.[${JSON.stringify(navigation.rel)}]`;
}

// Bruno wraps the collection and request scripts in separate closures in the same sandbox.
export const navigationScript = String.raw`globalThis.followEvidenceLink = function (baseKey, targetKey, relation, name, parameters = {}, seeds = {}) {
  const value = bru.getVar(targetKey);
  const link = relation === null
    ? { href: value }
    : (Array.isArray(value) ? value : [value]).find(entry =>
        typeof entry?.href === "string" && (name === null || entry.name === name));
  let href = link?.href;
  if (typeof href !== "string" || !href) throw new Error("Missing " + (relation ?? "Location") + " target");
  if (link.templated === true) {
    href = href.replace(/\{([^{}]+)\}/g, (_, key) => {
      const value = Object.hasOwn(seeds, key) ? seeds[key] : bru.getVar(Object.hasOwn(parameters, key) ? parameters[key] : key);
      if (value == null || value === "" || value === "." || value === "..") throw new Error("Unbound URI variable " + key);
      return encodeURIComponent(value);
    });
  }
  const base = bru.getVar(baseKey);
  const [, origin, basePath = "/"] = /^(https?:\/\/[^/\s?#]+)([^?#]*)/i.exec(base) ?? [];
  if (!origin) throw new Error("Missing upstream request URL");
  if (/^https?:\/\//i.test(href)) req.setUrl(href);
  else if (href.startsWith("//")) req.setUrl(origin.split(":")[0] + ":" + href);
  else if (href.startsWith("/")) req.setUrl(origin + href);
  else if (/^[?#]/.test(href)) req.setUrl((href.startsWith("#") ? base.split("#", 1)[0] : origin + basePath) + href);
  else if (/^[a-z][a-z0-9+.-]*:/i.test(href)) throw new Error("Expected an HTTP(S) link");
  else req.setUrl(origin + basePath.slice(0, basePath.lastIndexOf("/") + 1) + href);
  const originOf = value => /^https?:\/\/[^/\s?#]+/i.exec(value)?.[0].toLowerCase();
  if (originOf(req.getUrl()) !== originOf(bru.getEnvVar("host"))) throw new Error("Unconfigured HTTP origin in navigation");
};`;
