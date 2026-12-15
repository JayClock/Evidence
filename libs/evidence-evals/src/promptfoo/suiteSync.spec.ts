import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { parse } from 'yaml';
import { expect, it } from 'vitest';
import { EVIDENCE_PROMPT_SECTIONS } from '@evidence/agent';

function yaml(file: string) {
  return parse(
    readFileSync(
      new URL(`../../promptfoo/${file}.yaml`, import.meta.url),
      'utf8',
    ),
  );
}
it('keeps all six homepage case materials identical to the desktop presets', () => {
  const source = ts.createSourceFile(
    'presets.ts',
    readFileSync(
      new URL(
        '../../../../apps/desktop/src/renderer/components/dashboard/presets.ts',
        import.meta.url,
      ),
      'utf8',
    ),
    ts.ScriptTarget.Latest,
    true,
  );
  const presets = source.statements
    .filter(ts.isVariableStatement)
    .flatMap(({ declarationList }) => [...declarationList.declarations])
    .find(
      ({ name }) => ts.isIdentifier(name) && name.text === 'INGESTION_PRESETS',
    )?.initializer;
  if (!presets || !ts.isArrayLiteralExpression(presets))
    throw new Error('Missing INGESTION_PRESETS array');
  const textOf = (item: ts.Expression, key: string) => {
    if (!ts.isObjectLiteralExpression(item))
      throw new Error('Expected a desktop preset object');
    const value = item.properties
      .filter(ts.isPropertyAssignment)
      .find(
        ({ name }) => ts.isIdentifier(name) && name.text === key,
      )?.initializer;
    if (!value || !ts.isStringLiteralLike(value))
      throw new Error(`Missing preset literal: ${key}`);
    return value.text;
  };
  const cases = yaml('cases/homepage-presets') as {
    description: string;
    metadata: { presetId: string };
    vars: { material: string };
  }[];
  expect(cases).toHaveLength(6);
  expect(
    cases.map(({ description, metadata, vars }) => [
      description,
      metadata.presetId,
      vars.material,
    ]),
  ).toEqual(
    presets.elements.map((item, i) => [
      `HP0${i + 1} ${textOf(item, 'label')}`,
      textOf(item, 'id'),
      textOf(item, 'content'),
    ]),
  );
});

it('compares every removable section on three trials of every regression case', () => {
  const ablation = yaml('ablation');
  expect(ablation.evaluateOptions.repeat).toBe(3);
  expect(ablation.providers).toHaveLength(
    Object.keys(EVIDENCE_PROMPT_SECTIONS).length,
  );
  expect(
    ablation.providers.map(
      (p: { label: string; config: { omitPromptSections: string[] } }) => [
        p.label,
        p.config.omitPromptSections,
      ],
    ),
  ).toEqual(
    expect.arrayContaining([
      ['baseline-full', []],
      ...Object.keys(EVIDENCE_PROMPT_SECTIONS)
        .filter((key) => key !== 'role')
        .map((key) => [`omit-${key}`, [key]]),
    ]),
  );
  for (const suite of [ablation, yaml('models')])
    expect(suite.tests).toEqual(
      expect.arrayContaining(yaml('regression').tests),
    );
});
it.each([
  'regression',
  'capability',
  'homepage-presets',
  'ablation',
  'models',
  'hardening',
  'grader-calibration',
])('loads every case referenced by %s', (name) => {
  for (const ref of yaml(name).tests) {
    expect(ref).toMatch(/^file:\/\/cases\/.*\.yaml$/);
    expect(yaml(ref.slice(7, -5))).toBeInstanceOf(Array);
  }
});
