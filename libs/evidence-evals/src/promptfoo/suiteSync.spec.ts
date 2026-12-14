import { readFileSync } from 'node:fs';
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
