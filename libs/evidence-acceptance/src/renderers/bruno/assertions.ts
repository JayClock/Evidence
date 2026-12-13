import {
  EVIDENCE_CURIE,
  HAL_MEDIA_TYPE,
  PROBLEM_MEDIA_TYPE,
} from '@evidence/api/delivery';
import type { SuiteStep } from '@evidence/acceptance-compiler';
import { boundValueExpression, responseExpression } from './expressions.js';
import { entries, literal } from './literals.js';

/** Bruno runs collection tests before request tests with sequential scripts. */
export const contractChecks = String.raw`globalThis.evidenceChecks = {
  response(status, { strongVersion, allow, empty, cache, location, singleton, required = [], forbidden = [], curieHref } = {}) {
    if (strongVersion) test("Strong aggregate version", function () { expect(res.getHeader("etag")).to.match(/^"[^" ]+"$/); });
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
    if (status === 202 || location) test(status + " requires a non-empty Location header", function () {
      expect(res.getHeader("location")).to.be.a("string").and.match(/\S/);
    });
    if (singleton !== undefined) test("Generated ID matches Location and self", function () {
      const id = res.body?.id;
      expect(id).to.be.a("string").and.not.empty;
      if (singleton) {
        const path = href => href.replace(/^https?:[/][/][^/]+/i, "").split(/[?#]/)[0];
        expect(path(res.getHeader("location"))).to.equal(path(req.getUrl()));
        expect(path(res.body._links.self.href)).to.equal(path(req.getUrl()));
      } else {
        const resourceId = href => decodeURIComponent(href.split(/[?#]/)[0].split("/").pop());
        expect(resourceId(res.getHeader("location"))).to.equal(id);
        expect(resourceId(res.body._links.self.href)).to.equal(id);
      }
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
    ...(step.requiresLocation && step.status !== 202 && { location: true }),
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
