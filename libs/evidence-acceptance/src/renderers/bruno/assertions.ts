import { EVIDENCE_CURIE } from '@evidence-poc/evidence-api/delivery';
import type { SuiteStep } from '@evidence-poc/evidence-acceptance-compiler';
import { boundValueExpression, responseExpression } from './expressions.js';
import { entries, literal } from './literals.js';

export function checks(
  step: SuiteStep,
  mediaType: string,
  ids: ReadonlyMap<string, string>,
  cache: SuiteStep['route']['cacheContract'] = step.route.cacheContract,
) {
  const assertions = [
    { name: 'res.status', value: `eq ${step.status}`, enabled: true },
  ];
  const asserted = new Set<string>();
  const tests: string[] = [];
  if ([200, 201, 202].includes(step.status)) {
    tests.push(
      'test("Response media type", function () {',
      `  expect(res.getHeader("content-type")?.split(";")[0]?.trim().toLowerCase()).to.equal(${JSON.stringify(mediaType)});`,
      '});',
    );
  }
  if (step.route.method === 'GET' && step.status === 200 && cache) {
    tests.push(
      'test("GET cache contract", function () {',
      '  const tokens = name => String(res.getHeader(name) ?? "").toLowerCase().split(",").map(value => value.trim());',
      '  const cacheControl = tokens("cache-control");',
      '  expect(cacheControl.map(token => token.split("=")[0].trim())).not.to.include("public");',
      `  expect(cacheControl).to.include.members(${JSON.stringify(cache.cacheControl.split(',').map((value) => value.trim()))});`,
      `  expect(tokens("vary")).to.include.members(${JSON.stringify(cache.vary.map((name) => name.toLowerCase()))});`,
      ...(cache.supportsEtag
        ? [
            '  expect(res.getHeader("etag")).to.be.a("string").and.match(/^(?:W\\/)?"[^"\\s]*"$/);',
          ]
        : []),
      '});',
    );
  }
  if (step.status === 202 || step.requiresLocation) {
    tests.push(
      `test("${step.status} requires a non-empty Location header", function () {`,
      '  expect(res.getHeader("location")).to.be.a("string").and.match(/\\S/);',
      '});',
    );
  }
  if (step.generatedId !== undefined) {
    tests.push(
      'test("Generated ID matches Location and self", function () {',
      '  const id = res.body?.id;',
      '  expect(id).to.be.a("string").and.not.empty;',
      '  const resourceId = href => decodeURIComponent(href.split(/[?#]/)[0].split("/").pop());',
      '  expect(resourceId(res.getHeader("location"))).to.equal(id);',
      '  expect(resourceId(res.body._links.self.href)).to.equal(id);',
      '});',
    );
  }
  for (const rel of step.requiredLinkRels) {
    tests.push(
      `test(${JSON.stringify(`HAL link ${rel}`)}, function () {`,
      `  const value = res.body?._links?.[${JSON.stringify(rel)}];`,
      rel === 'curies'
        ? `  expect(Array.isArray(value) && value.some(link => link?.name === ${JSON.stringify(EVIDENCE_CURIE.name)} && link?.href === ${JSON.stringify(EVIDENCE_CURIE.href)} && link.templated === true)).to.equal(true);`
        : '  expect((Array.isArray(value) ? value : [value]).some(link => typeof link?.href === "string" && /\\S/.test(link.href))).to.equal(true);',
      '});',
    );
  }
  for (const key of step.requiredTemplateKeys ?? []) {
    tests.push(
      `test(${JSON.stringify(`HAL-FORMS template ${key}`)}, function () {`,
      `  const template = res.body?._templates?.[${JSON.stringify(key)}];`,
      '  expect(template?.method).to.equal("POST");',
      '  expect(template?.contentType).to.equal("application/json");',
      '  expect(template?.target).to.be.a("string").and.match(/\\S/);',
      '});',
    );
  }
  for (const [path, expected] of entries(step.assertions)) {
    if (step.generatedId === expected && path === '$["id"]') continue;
    const expression = responseExpression(path, step.ref);
    const bound = boundValueExpression(expected, ids, step.ref);
    if (bound !== undefined) {
      tests.push(
        `test(${JSON.stringify(path)}, function () {`,
        `  expect(${expression}).to.deep.equal(${bound});`,
        '});',
      );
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
      tests.push(
        `test(${JSON.stringify(path)}, function () {`,
        `  expect(${expression}).to.${deep ? `deep.equal(JSON.parse(${JSON.stringify(json)}))` : `equal(${json})`};`,
        '});',
      );
    }
  }
  return { assertions, ...(tests.length && { tests: tests.join('\n') }) };
}
