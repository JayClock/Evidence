import { EVIDENCE_CURIE } from '@evidence-poc/evidence-api/delivery';
import type { SuiteStep } from '../../compiler/types.js';
import { responseExpression } from './expressions.js';
import { block, entries, literal } from './literals.js';

export function checks(step: SuiteStep, mediaType: string): string[] {
  const assertions = [`res.status: eq ${step.status}`];
  const asserted = new Set<string>();
  const tests: string[] = [];
  if ([200, 201, 202].includes(step.status)) {
    tests.push(
      'test("Response media type", function () {',
      `  expect(res.getHeader("content-type")?.split(";")[0]?.trim().toLowerCase()).to.equal(${JSON.stringify(mediaType)});`,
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
    const expression = responseExpression(path, step.ref);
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
      assertions.push(`${expression}: eq ${json}`);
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
  return [
    block('assert', assertions),
    ...(tests.length ? [block('tests', tests)] : []),
  ];
}
