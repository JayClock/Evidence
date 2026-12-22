import {
  EVIDENCE_CURIE,
  HAL_MEDIA_TYPE,
  PROBLEM_MEDIA_TYPE,
} from '@evidence/api/delivery';
import type { SuiteStep } from '@evidence/acceptance-compiler';
import { boundValueExpression, responseExpression } from './expressions.js';
import { entries, literal } from './literals.js';

/** Bruno runs collection tests before request tests with sequential scripts. */
export const contractChecks = String.raw`test("Real service target (no X-Evidence-Mock)", function () {
  expect(res.getHeader("x-evidence-mock") == null).to.equal(true);
});
globalThis.evidenceChecks = {
  // The safe sandbox has no WHATWG URL. Handle conventional ASCII HTTP(S) addresses.
  httpAddress(href, base) {
    if (typeof href !== "string" || !href || /[^\x21-\x7e]|[{}\\#"<>\x60^]/.test(href))
      throw new Error("Expected a supported HTTP(S) address without a fragment");
    let address = href;
    if (base && !/^[a-z][a-z0-9+.-]*:/i.test(href)) {
      if (href.startsWith("//")) address = base.protocol + href;
      else if (href.startsWith("/")) address = base.origin + href;
      else if (href.startsWith("?")) address = base.origin + base.pathname + href;
      else address = base.origin + base.pathname.slice(0, base.pathname.lastIndexOf("/") + 1) + href;
    }
    const parts = /^(https?:)\/\/([a-z0-9_.-]+)(?::([0-9]*))?(\/[^?]*)?(\?.*)?$/i.exec(address);
    if (!parts || Number(parts[3]) > 65535)
      throw new Error("Expected an HTTP(S) authority with a valid port");
    const [, scheme, hostname, portText, path, query = ""] = parts;
    const protocol = scheme.toLowerCase();
    const host = hostname.toLowerCase();
    const labels = host.replace(/\.$/, "").split(".");
    // WHATWG treats a numeric final label as IPv4, including non-decimal forms.
    const ipv4 = /^(?:[0-9]+|0x[0-9a-f]*)$/.test(labels.at(-1));
    if (labels.some(label => label.startsWith("xn--")) || (ipv4 &&
        (labels.length !== 4 || labels.some(label => !/^(?:0|[1-9][0-9]{0,2})$/.test(label) || Number(label) > 255))))
      throw new Error("Expected an ASCII hostname or a dotted-decimal IPv4 address");
    const defaultPort = protocol === "http:" ? 80 : 443;
    const port = portText ? Number(portText) : defaultPort;
    const origin = protocol + "//" + (ipv4 ? labels.join(".") : host) + (port === defaultPort ? "" : ":" + port);
    const segments = (path || "/").slice(1).split("/");
    const normalized = [];
    for (const [index, segment] of segments.entries()) {
      const dots = segment.replace(/%2e/gi, ".");
      if (dots === "..") normalized.pop();
      if (dots === "." || dots === "..") {
        if (index === segments.length - 1) normalized.push("");
      } else normalized.push(segment);
    }
    const pathname = "/" + normalized.join("/");
    return { protocol, origin, pathname, href: origin + pathname + query.replace(/'/g, "%27") };
  },
  response(status, { strongVersion, allow, empty, cache, location, singleton, required = [], forbidden = [], curieHref, previousEtag, stale, initialEtag, conditionalEtag } = {}) {
    if (strongVersion) test("Strong aggregate version", function () { expect(res.getHeader("etag")).to.match(/^"[^"\s]+"$/); });
    if (previousEtag) {
      test("Request If-Match uses the " + (stale ? "stale" : "current") + " aggregate version", function () {
        const previous = bru.getVar(previousEtag);
        const sent = req.getHeader("If-Match");
        expect(previous).to.match(/^"[^"\s]+"$/);
        if (stale) expect(sent).to.equal('"stale"').and.not.equal(previous);
        else expect(sent).to.equal(previous);
      });
      if (status < 300) test("Aggregate version advanced", function () {
        expect(res.getHeader("etag")).not.to.equal(bru.getVar(previousEtag));
      });
    }
    if (initialEtag) test("Initial ETag is present", function () {
      expect(res.getHeader("etag")).to.be.a("string").and.not.empty;
    });
    if (conditionalEtag) test("Conditional request uses the captured ETag", function () {
      const etag = bru.getVar(conditionalEtag);
      expect(etag).to.be.a("string").and.not.empty;
      expect(req.getHeader("If-None-Match")).to.equal(etag);
    });
    if (allow) test("Allow lists available methods", function () {
      const methods = (res.getHeader("allow") || "").split(",").map(method => method.trim());
      expect(methods).to.include.members(allow.expected);
      expect(methods).not.to.include(allow.method);
    });
    if (empty) test("304 has no representation", function () { expect([undefined, null, ""]).to.include(res.body); });
    if (status >= 400 || [200, 201, 202].includes(status)) test("Response media type", function () {
      expect(res.getHeader("content-type")?.split(";")[0]?.trim().toLowerCase()).to.equal(status >= 400 ? ${JSON.stringify(PROBLEM_MEDIA_TYPE)} : ${JSON.stringify(HAL_MEDIA_TYPE)});
    });
    if (cache) test("GET cache contract", function () {
      const tokens = name => String(res.getHeader(name) ?? "").toLowerCase().split(",").map(value => value.trim());
      expect(tokens("cache-control").filter(Boolean)).to.have.members(cache.control);
      expect(tokens("vary")).to.include.members(cache.vary);
      if (cache.etag) expect(res.getHeader("etag")).to.be.a("string").and.match(/^(?:W\/)?"[^"\s]*"$/);
    });
    if (status >= 400) {
      test("Problem body status", function () { expect(res.body?.status).to.equal(status); });
      for (const field of ["type", "title", "code", "detail", "instance"])
        test("Problem body " + field, function () { expect(res.body?.[field]).to.be.a("string").and.not.empty; });
    }
    if (status === 201 || status === 202 || location) test(status + " requires a valid Location header", function () {
      evidenceChecks.httpAddress(res.getHeader("location"), evidenceChecks.httpAddress(req.getUrl()));
    });
    if (singleton !== undefined) test("Generated ID matches Location and self", function () {
      const id = res.body?.id;
      expect(id).to.be.a("string").and.not.empty;
      expect([".", ".."]).not.to.include(id);
      const value = res.body?._links?.self;
      const self = (Array.isArray(value) ? value : [value]).find(link =>
        typeof link?.href === "string" && link.href && !/[\\\s]/.test(link.href));
      expect(self?.templated).not.to.equal(true);
      const request = evidenceChecks.httpAddress(req.getUrl());
      const location = evidenceChecks.httpAddress(res.getHeader("location"), request);
      expect(evidenceChecks.httpAddress(self?.href, request).href).to.equal(location.href);
      if (singleton) expect(location.pathname).to.equal(request.pathname);
      else expect(decodeURIComponent(location.pathname.split("/").pop())).to.equal(id);
    });
    for (const rel of required) {
      test("HAL link " + rel, function () {
        const value = res.body?._links?.[rel];
        expect(rel === "curies"
          ? Array.isArray(value) && value.some(link => link?.name === ${JSON.stringify(EVIDENCE_CURIE.name)} && link?.href === curieHref && link.templated === true)
          : (Array.isArray(value) ? value : [value]).some(link => typeof link?.href === "string" && /\S/.test(link.href))).to.equal(true);
      });
    }
    for (const rel of forbidden) {
      test("HAL link " + rel + " is absent", function () {
        expect(res.body?._links?.[rel]).to.equal(undefined);
      });
    }
  },
  value(name, actual, expected, deep) {
    test(name, function () {
      const assertion = expect(actual()).to;
      if (deep) assertion.deep.equal(expected());
      else assertion.equal(expected());
    });
  },
  summary(rel, encoded) {
    test("HAL collection summaries match the published schema", function () {
      const items = res.body?._embedded?.[rel];
      expect(items).to.be.an("array").and.not.empty;
      const schema = JSON.parse(encoded);
      for (const item of items) expect(item).to.have.jsonSchema(schema, { strict: false });
    });
  }
};`;

export function checks(
  step: SuiteStep,
  ids: Parameters<typeof boundValueExpression>[1],
  cache: SuiteStep['route']['cacheContract'] = step.route.cacheContract,
  curieHrefTemplate = EVIDENCE_CURIE.href,
  {
    previousEtag,
    initialEtag,
    conditionalEtag,
  }: {
    previousEtag?: string;
    initialEtag?: boolean;
    conditionalEtag?: string;
  } = {},
) {
  const assertions = [
    { name: 'res.status', value: `eq ${step.status}`, enabled: true },
  ];
  const asserted = new Set<string>();
  const required = step.requiredLinkRels;
  const response = {
    ...((step.stepKind === 'domain_write' ||
      step.stepKind === 'aggregate_read') &&
      step.status < 300 && { strongVersion: true }),
    ...(step.expectedAllow && {
      allow: { expected: step.expectedAllow, method: step.route.method },
    }),
    ...(step.conditionalGet && { empty: true }),
    ...(step.route.method === 'GET' &&
      step.status === 200 &&
      cache && {
        cache: {
          control: cache.cacheControl
            .toLowerCase()
            .split(',')
            .map((value) => value.trim()),
          vary: cache.vary.map((name) => name.toLowerCase()),
          etag: Boolean(cache.supportsEtag),
        },
      }),
    ...(step.requiresLocation && { location: true }),
    ...(previousEtag && { previousEtag, stale: step.staleIfMatch }),
    ...(initialEtag && { initialEtag }),
    ...(conditionalEtag && { conditionalEtag }),
    ...(step.generatedId !== undefined && {
      singleton: Boolean(step.singletonLocation),
    }),
    ...(required.length && { required }),
    ...(step.forbiddenLinkRels?.length && {
      forbidden: step.forbiddenLinkRels,
    }),
    ...(required.includes('curies') && { curieHref: curieHrefTemplate }),
  };
  const options = Object.keys(response).length
    ? `, ${JSON.stringify(response)}`
    : '';
  const tests =
    options || step.status >= 400 || [200, 201, 202].includes(step.status)
      ? [`evidenceChecks.response(${step.status}${options});`]
      : [];
  const checkValue = (
    path: string,
    actual: string,
    expected: string,
    deep: boolean,
  ) =>
    tests.push(
      `evidenceChecks.value(${JSON.stringify(path)}, () => ${actual}, () => ${expected}, ${deep});`,
    );
  for (const [path, expected] of entries(step.assertions)) {
    if (step.generatedId === expected && path === '$["id"]') continue;
    const expression = responseExpression(path, step.ref);
    const bound = boundValueExpression(expected, ids, step.ref);
    if (bound !== undefined) {
      checkValue(path, expression, bound, true);
      continue;
    }
    const json = literal(expected, step.ref);
    // Bru parses assert keys up to the first colon and interpolates/trim strings on
    // the RHS. Use native Chai tests for any value that isn't unambiguous there.
    const native =
      expected === null ||
      typeof expected === 'boolean' ||
      typeof expected === 'number' ||
      (typeof expected === 'string' &&
        /^[\w./:\- ]+$/.test(expected) &&
        expected.trim() === expected);
    if (native && !expression.includes(':') && !asserted.has(expression)) {
      assertions.push({ name: expression, value: `eq ${json}`, enabled: true });
      asserted.add(expression);
    } else {
      const deep = expected !== null && typeof expected === 'object';
      // JSON.parse preserves object keys such as __proto__ as data.
      checkValue(
        path,
        expression,
        deep ? `JSON.parse(${JSON.stringify(json)})` : json,
        deep,
      );
    }
  }
  return { assertions, ...(tests.length && { tests: tests.join('\n') }) };
}
