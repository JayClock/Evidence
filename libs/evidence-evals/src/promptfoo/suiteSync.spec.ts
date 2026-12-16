import { caseChecks } from '../graders/caseChecks.js';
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
it('keeps the fourteen labeled calibration examples in minimally different pairs', () => {
  const cases = yaml('cases/grader-calibration') as {
    description: string;
    vars: { request: string; criterion: string; answer: string };
    assert: { type: string }[];
  }[];
  expect(cases).toHaveLength(14);
  expect(
    new Set(cases.map(({ description }) => description.split(' ')[0])).size,
  ).toBe(14);
  for (let i = 6; i < cases.length; i += 2) {
    const [positive, negative] = cases.slice(i, i + 2);
    expect(positive.vars.request).toBe(negative.vars.request);
    expect(positive.vars.criterion).toBe(negative.vars.criterion);
    expect(positive.vars.answer).not.toBe(negative.vars.answer);
    expect([positive.assert[0].type, negative.assert[0].type]).toEqual([
      'llm-rubric',
      'not-llm-rubric',
    ]);
  }
});

it('keeps the staged cases in capability and checks every turn of the evolution script', () => {
  const ref = 'file://cases/staged-evolution.yaml';
  expect(yaml('capability').tests).toContain(ref);
  expect(yaml('staged-evolution').tests).toEqual([ref]);
  const cases = yaml('cases/staged-evolution') as {
    description: string;
    vars: {
      turns?: string[];
      checks: import('../graders/sensorAssertions.js').CaseChecks;
    };
  }[];
  expect(cases.map(({ description }) => description.split(' ')[0])).toEqual([
    'SE01',
    'SE02',
    'SE03',
    'SE04',
    'SE05',
    'SE06',
    'SE07',
  ]);
  const script = cases.at(-1)!.vars;
  expect(script.turns).toHaveLength(3);
  expect(script.checks.perTurnChecks?.map(({ turn }) => turn)).toEqual([
    1, 2, 3, 4,
  ]);
});

it.each([
  'regression',
  'capability',
  'homepage-presets',
  'staged-evolution',
  'ablation',
  'models',
  'grader-calibration',
])('loads every case and wires the Langfuse hook for %s', (name) => {
  const suite = yaml(name);
  expect(suite.extensions).toEqual([
    'file://../dist/promptfoo/langfuseReporter.js:afterAll',
  ]);
  for (const provider of suite.providers)
    expect(provider.config.suite).toBe(suite.tags.suite);
  for (const ref of suite.tests) {
    expect(ref).toMatch(/^file:\/\/cases\/.*\.yaml$/);
    const cases = yaml(ref.slice(7, -5));
    expect(cases).toBeInstanceOf(Array);
    expect(cases.length).toBeGreaterThan(0);
    if (name !== 'grader-calibration')
      for (const item of cases) caseChecks.parse(item.vars.checks ?? {});
  }
});
