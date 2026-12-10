import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parseBlueprint } from './blueprintParser.js';
import { annotateContractClauses } from './contractAnnotator.js';

const sample = (file: string) =>
  readFileSync(
    new URL(
      `../../../examples/workflows/ingestion-playground/${file}`,
      import.meta.url,
    ),
    'utf8',
  );

it('retains the public FAR text and distinguishes acceptance, payment and legal clauses', () => {
  const source = sample('contract-clauses.md');
  const { clauses } = annotateContractClauses(source);
  expect(
    clauses.find(({ text }) => text.startsWith('(a) Inspection/Acceptance.'))
      ?.category,
  ).toBe('business');
  expect(
    clauses.find(({ text }) => text.startsWith('(i) Payment.'))?.category,
  ).toBe('business');
  expect(
    clauses.find(({ text }) => text.startsWith('(d) Disputes.'))?.category,
  ).toBe('boilerplate');
  expect(
    clauses.some(
      ({ text, computesValue }) =>
        text.includes('multiplying the number of direct labor hours') &&
        computesValue,
    ),
  ).toBe(true);
  expect(
    clauses.some(({ text }) => text.startsWith('Alternate I (Nov 2021)')),
  ).toBe(true);
});

it('parses the service blueprint as a staged draft and keeps system names out of evidence', () => {
  const result = parseBlueprint(sample('service-blueprint.md'));
  expect(result.success).toBe(true);
  if (!result.success) return;
  const draft = JSON.stringify(result.draft);
  expect(draft).toContain('维修服务单');
  expect(draft).toContain('检修报告');
  expect(draft).toContain('签收回执');
  expect(draft).not.toContain('工单系统');
});
