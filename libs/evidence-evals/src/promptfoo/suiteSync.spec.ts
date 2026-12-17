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
it('checks calibration and independent holdout IDs, polarity and production inputs', () => {
  type Case = {
    description: string;
    vars: {
      request: string;
      criterion: string;
      turns?: string[];
      answer: string;
    };
    assert: { type: string; value: string; threshold?: number }[];
  };
  const production = new Map<string, Case>();
  for (const file of [
    'storming',
    'second-example-variation',
    'homepage-presets',
  ]) {
    for (const item of yaml('cases/' + file) as Case[])
      production.set(item.description.split(' ')[0]!, item);
  }
  const answers = new Set<string>();
  const targets = ['V01', 'S02', 'HP06', 'S06'];
  for (const [suite, prefix, offset, count] of [
    ['grader-calibration', 'G', 6, 22],
    ['grader-holdout', 'H', 0, 8],
  ] as const) {
    const cases = yaml('cases/' + suite) as Case[];
    expect(cases).toHaveLength(count);
    for (const [i, item] of cases.entries()) {
      const [id, target] = item.description.split(' ');
      expect(id).toBe(prefix + String(i + 1).padStart(2, '0'));
      expect(item.assert).toEqual([
        i % 2 === 0
          ? { type: 'llm-rubric', value: '{{criterion}}', threshold: 1 }
          : { type: 'not-llm-rubric', value: '{{criterion}}' },
      ]);
      const { answer, criterion, request, turns } = item.vars;
      expect(answer.trim()).toBeTruthy();
      expect(answers.has(answer)).toBe(false);
      answers.add(answer);
      if (i < offset) continue;
      expect(target).toBe(
        targets[Math.floor((i - offset) / 2) % targets.length],
      );
      const original = production.get(target!)!.vars;
      expect({ criterion, request, turns }).toEqual({
        criterion: original.criterion,
        request: original.request,
        turns: original.turns,
      });
      expect(criterion).toBe('file://criteria/' + target + '.txt');
      expect(
        readFileSync(
          new URL('../../promptfoo/' + criterion.slice(7), import.meta.url),
          'utf8',
        ).trim(),
      ).toBeTruthy();
    }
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
  'grader-holdout',
])('loads every case and checks the reporting policy for %s', (name) => {
  const suite = yaml(name);
  if (name === 'grader-holdout') expect(suite.extensions).toBeUndefined();
  else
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
    if (!name.startsWith('grader-'))
      for (const item of cases) caseChecks.parse(item.vars.checks ?? {});
  }
});
