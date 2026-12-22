import { deepStrictEqual, match, ok } from 'node:assert/strict';
import { patterns } from '../../libs/evidence-model-core/src/archetypes/catalog.ts';

const patternIds = new Set(patterns.map(({ patternId }) => patternId));

function readSection(pages, file, id) {
  const markdown = pages.get(file);
  const heading = markdown?.match(new RegExp(`^## .+ \\{#${id}\\}$`, 'm'));
  ok(heading, `${file}: missing section ${id}`);
  return markdown.slice(heading.index + heading[0].length).split(/^## /m)[0];
}

function readPatternEvidence(pages, file, lock) {
  const associations = new Map();
  const seen = new Set();
  const sections = readSection(pages, file, 'patterns')
    .split(/^### /m)
    .slice(1);
  for (const section of sections) {
    const [heading, ...lines] = section.split('\n');
    const id = heading.match(/ \{#([\w-]+)\}$/)?.[1];
    ok(patternIds.has(id), `${file}: unknown pattern in ${heading}`);
    ok(!seen.has(id), `${file}: duplicate pattern ${id}`);
    seen.add(id);
    const evidence = lines.filter((line) => line.startsWith('- '));
    ok(evidence.length, `${file}: missing evidence for ${id}`);
    for (const line of evidence) {
      const [, example, first, last, url] =
        line.match(/\[`([\w-]+)` · ([1-9]\d*)(?:–([1-9]\d*))?\]\(([^)]+)\)$/) ??
        [];
      ok(
        example && first && url,
        `${file}: missing example, steps or report link in ${line}`,
      );
      ok(Object.hasOwn(lock, example), `${file}: unknown example ${example}`);
      ok(
        !last || Number(last) > Number(first),
        `${file}: invalid step range in ${line}`,
      );
      const base = `https://github.com/evidence-modeling/example-${example}/blob/${lock[example]}/.evidence/stories/`;
      ok(url.startsWith(base), `${file}: report must use ${base}`);
      match(
        url.slice(base.length),
        /^(?:story\.md#story-|journeys\.md#journey-)[\w.-]+$/,
        `${file}: missing story or journey anchor`,
      );
      const key = `${example}/${id}`;
      ok(!associations.has(key), `${file}: duplicate association ${key}`);
      associations.set(key, `${first}–${last ?? first} ${url}`);
    }
  }
  ok(associations.size, `${file}: missing pattern index`);
  return associations;
}

function readExamplePatterns(pages, file, lock) {
  const associations = new Set();
  const lines = readSection(pages, file, 'patterns-by-example').split('\n');
  for (const line of lines.filter((entry) => entry.startsWith('- '))) {
    const [label, ...links] = line.split(' · ');
    const example = label.match(/^- `([\w-]+)`$/)?.[1];
    ok(
      example && Object.hasOwn(lock, example),
      `${file}: unknown example in ${line}`,
    );
    ok(links.length, `${file}: missing patterns for ${example}`);
    for (const link of links) {
      const id = link.match(
        /^\[.+\]\(\.\.\/concepts\/business-patterns#([\w-]+)\)$/,
      )?.[1];
      ok(patternIds.has(id), `${file}: unknown pattern in ${link}`);
      const key = `${example}/${id}`;
      ok(!associations.has(key), `${file}: duplicate association ${key}`);
      associations.add(key);
    }
  }
  return associations;
}

export function checkPatternIndex(pages, lock) {
  const chinese = readPatternEvidence(
    pages,
    'concepts/business-patterns.md',
    lock,
  );
  const english = readPatternEvidence(
    pages,
    'en/concepts/business-patterns.md',
    lock,
  );
  deepStrictEqual(
    english,
    chinese,
    'Pattern evidence differs between translations',
  );
  for (const prefix of ['', 'en/']) {
    const file = `${prefix}guide/examples.md`;
    deepStrictEqual(
      readExamplePatterns(pages, file, lock),
      new Set(chinese.keys()),
      `${file}: reverse index does not match evidence`,
    );
  }
}
