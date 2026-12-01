import { execFile } from 'node:child_process';
import { withPaymentServer } from '../tests/support/paymentServer.js';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { runAcceptanceSuite } from './runner/acceptanceRunner.js';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  readModelDirectory,
  writeModelDirectory,
} from '@evidence-poc/evidence-model-io';
import { executeOperator } from '@evidence-poc/evidence-model-core';
import { exportAcceptanceTests } from './exportTests.js';

const model = fileURLToPath(
  new URL(
    '../../evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
    import.meta.url,
  ),
);
let root: string, suite: string;
beforeEach(async () => {
  root = mkdtempSync(path.join(os.tmpdir(), 'evidence-backend-e2e-'));
  const out = path.join(root, 'tests');
  await exportAcceptanceTests({ modelDirectory: model, out });
  suite = out;
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function execute(fault = 'none') {
  return withPaymentServer(fault, (host) =>
    runAcceptanceSuite({ suitePath: suite, targetUrl: host }),
  );
}

describe(
  'generated acceptance against a local payment HTTP fixture',
  { timeout: 20_000 },
  () => {
    it('runs the exported Bruno collection directly without the Evidence adapter', async () => {
      const require = createRequire(import.meta.url);
      const bru = path.join(
        path.dirname(require.resolve('@usebruno/cli/package.json')),
        'bin',
        'bru.js',
      );
      const report = path.join(root, 'bruno.json');
      await withPaymentServer('none', (host) =>
        promisify(execFile)(
          process.execPath,
          [
            bru,
            'run',
            '-r',
            '--sandbox',
            'safe',
            '--bail',
            '--env',
            'test',
            '--env-var',
            `host=${host}`,
            '--reporter-json',
            report,
          ],
          { cwd: suite, timeout: 15_000 },
        ),
      );
      const [{ results }] = JSON.parse(readFileSync(report, 'utf8')) as [
        {
          results: {
            test: { filename: string };
            status: string;
            response: { status: number };
          }[];
        },
      ];
      expect(results).toHaveLength(4);
      expect(new Set(results.map(({ test }) => test.filename)).size).toBe(4);
      expect(
        results.every(
          ({ status, response }) =>
            status === 'pass' && Number.isInteger(response.status),
        ),
      ).toBe(true);
    });
    it('passes the complete positive and invalid-input flow via the official runner', async () => {
      const report = await execute();
      expect(
        report.passed,
        JSON.stringify(
          report.steps.filter((step) => !step.passed),
          null,
          2,
        ),
      ).toBe(true);
      const steps = report.steps;
      expect(report.selectedFlowCount).toBe(1);
      expect(steps).toHaveLength(4);
      expect(steps.every((step) => !step.errored && !step.skipped)).toBe(true);
      expect(
        steps.find((step) => step.name === 'payment#bad-input'),
      ).toMatchObject({ status: 422 });
    });
    it('runs a selected fork on a fresh service using only its own prefix captures', async () => {
      let { document } = await readModelDirectory(model);
      const parent = document.stories.find((story) => story.id === 'payment')!;
      const [agreement, request, , confirmation] = parent.steps;
      document = executeOperator(
        document,
        {
          operator: 'fork_story',
          input: {
            id: 'payment-review',
            title: '复核付款',
            forkedFrom: { storyId: parent.id, stepId: request!.id },
            steps: [
              {
                ...confirmation!,
                id: 'reviewed',
                sequence: 1,
                basedOn: [`${parent.id}#${request!.id}`],
              },
            ],
          },
        },
        { source: 'agent' },
      ).document;
      const modelDirectory = path.join(root, 'model');
      await writeModelDirectory(modelDirectory, document);
      await exportAcceptanceTests({ modelDirectory, out: suite });
      const report = await withPaymentServer('none', (targetUrl) =>
        runAcceptanceSuite({
          suitePath: suite,
          targetUrl,
          filter: 'payment-review',
        }),
      );
      expect(
        report.passed,
        JSON.stringify(report.steps.filter((step) => !step.passed)),
      ).toBe(true);
      expect(report.selectedFlowCount).toBe(1);
      expect(report.steps.map((step) => step.name)).toEqual([
        `${parent.id}#${agreement!.id}`,
        `${parent.id}#${request!.id}`,
        'payment-review#reviewed',
      ]);
    });
    it('goes red for an incorrect derived amount, and green again after fixing it', async () => {
      const broken = await execute('amount');
      expect(broken.passed).toBe(false);
      const step = broken.steps.find(
        (step) => step.name === 'payment#confirmed',
      )!;
      expect(step.assertions).toContainEqual({
        path: 'jsonpath.$["total_amount"]',
        actual: 501,
        expected: 500,
        passed: false,
      });
      expect((await execute()).passed).toBe(true);
    });
    it('goes red if a backend accepts caller-supplied derived fields', async () => {
      const broken = await execute('accept-derived');
      expect(broken.passed).toBe(false);
      const step = broken.steps.find(
        (step) => step.name === 'payment#bad-input',
      )!;
      expect(step.assertions).toContainEqual({
        path: 'res.status',
        actual: 201,
        expected: 422,
        passed: false,
      });
    });
    it('goes red if the backend ignores the explicit business clock', async () => {
      const broken = await execute('clock');
      expect(broken.passed).toBe(false);
      expect(broken.steps[0]?.assertions).toContainEqual(
        expect.objectContaining({
          path: 'jsonpath.$["signed_at"]',
          passed: false,
        }),
      );
    });
    it('goes red for a response that violates the projected JSON Schema', async () => {
      const broken = await execute('extra-field');
      expect(broken.passed).toBe(false);
      expect(broken.steps[0]?.assertions).toContainEqual(
        expect.objectContaining({ path: 'schema', passed: false }),
      );
    });
    it('keeps the distributed story JSON Schema aligned with authored steps', async () => {
      const schemaPath = new URL(
        '../../evidence-schema/schemas/story.schema.json',
        import.meta.url,
      );
      const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
      const validate = new Ajv2020({
        strict: false,
        validateFormats: false,
      }).compile(schema);
      const { document, issues } = await readModelDirectory(model);
      expect(issues).toEqual([]);
      for (const story of document.stories)
        expect(validate(story), JSON.stringify(validate.errors)).toBe(true);
      const story = document.stories[0]!;
      const invalid = { ...story, steps: [{ ...story.steps[0], inputs: {} }] };
      expect(validate(invalid)).toBe(false);
    });
  },
);
