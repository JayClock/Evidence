import { withPaymentServer } from '../tests/support/paymentServer.js';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAcceptanceSuite } from './runner/acceptanceRunner.js';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  initializeWorkspace,
  readModelDirectory,
  writeModelDirectory,
} from '@evidence-poc/evidence-model-io';
import { executeOperator } from '@evidence-poc/evidence-model-core';
import { writeOutput } from '@evidence-poc/evidence-api';
import { renderDeliverables } from './renderDeliverables.js';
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

it.each(['hal', 'hal-forms'] as const)(
  'runs %s exports against a monolith, a split gateway, and scoped HTTP dependency stubs',
  async (hypermediaFormat) => {
    const { document } = await readModelDirectory(model);
    const [story] = document.stories;
    const request = document.entities.find(
      ({ id }) => id === '186b3e07-8be8-5cea-ad93-f899c416d066',
    );
    if (request?.category !== 'evidence') throw new Error('Missing request');
    request.asyncAcceptance = true;
    document.relationships.find(
      ({ sourceRef, targetRef }) =>
        sourceRef === '0d26abae-2c9c-5122-a989-fc0c6f98f345' &&
        targetRef === '453022f2-8c60-5ac9-aec0-e31038c1d46d',
    )!.sourceCardinality = { min: 0, max: 'many' };
    for (const step of story!.steps) step.sequence += 2;
    story!.steps[0]!.basedOn = ['offered'];
    for (const [id, workObjectRef, actorRef, parent] of [
      [
        'opened',
        '453022f2-8c60-5ac9-aec0-e31038c1d46d',
        '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
        undefined,
      ],
      [
        'offered',
        '0d26abae-2c9c-5122-a989-fc0c6f98f345',
        '7e73a427-cd5d-5a78-a3de-b2b6ca276977',
        'opened',
      ],
    ] as const) {
      story!.steps.push({
        id,
        workObjectRef,
        actorRef,
        basedOn: parent ? [parent] : [],
        sequence: parent ? 2 : 1,
        asOf: '2026-03-31T10:00:00Z',
        activity: id,
        values: {
          id,
          started_at: '2026-03-31T10:00:00Z',
          expired_at: '2026-04-01T10:00:00Z',
        },
      });
    }
    const workspaceRoot = path.join(root, 'deployment');
    mkdirSync(workspaceRoot);
    const workspace = await initializeWorkspace(workspaceRoot, document);
    const { files, serviceFiles } = await renderDeliverables(document, {
      openapi: true,
      tests: true,
      bruno: false,
      hypermediaFormat,
    });
    const { 'openapi.json': openapi, ...suiteFiles } = files;
    mkdirSync(path.dirname(workspace.release), { recursive: true });
    writeOutput(workspace.release, {
      'openapi.json': openapi!,
      ...serviceFiles,
    });
    writeOutput(workspace.acceptance, suiteFiles);
    const options = { suitePath: workspace.acceptance, workspaceRoot };
    const baseline = readFileSync(
      path.join(workspace.acceptance, 'evidence-acceptance.json'),
    );
    const verify = async (
      targetUrl: string,
      scope?: string,
      stubMap?: Record<string, string>,
    ) => {
      const report = await runAcceptanceSuite({
        ...options,
        targetUrl,
        ...(scope && { scope }),
        ...(stubMap && { stubMap }),
      });
      expect(
        report.passed,
        JSON.stringify(report.steps.filter((step) => !step.passed)),
      ).toBe(true);
      expect(report.steps.at(-1)?.assertions).toContainEqual(
        expect.objectContaining({
          path: 'result.ev:result[confirmation.payment].res.status',
          actual: 200,
          passed: true,
        }),
      );
      return report;
    };
    await withPaymentServer('none', (host) => verify(host), {
      asynchronous: true,
      hypermediaFormat,
    });
    await withPaymentServer(
      'none',
      async (host, services) => {
        const report = await verify(host);
        expect(
          report.steps.find(({ name }) => name === 'payment#signed')?.url,
        ).toContain(services.procurement);
      },
      {
        split: true,
        asynchronous: true,
        templatedResult: true,
        hypermediaFormat,
      },
    );
    await withPaymentServer(
      'none',
      (_host, services) =>
        verify(services.procurement, 'e0d0675e-06b3-5915-af89-0107287723fe'),
      { split: true, asynchronous: true, hypermediaFormat },
    );
    await withPaymentServer(
      'none',
      (_host, services) =>
        verify(services.procurement, 'e0d0675e-06b3-5915-af89-0107287723fe', {
          'service.sourcing': services.sourcing,
        }),
      { split: true, asynchronous: true, hypermediaFormat },
    );
    await withPaymentServer(
      'none',
      async (_host, services) => {
        const sliced = await runAcceptanceSuite({
          ...options,
          targetUrl: services.sourcing,
          scope: 'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
        });
        expect(sliced.passed, JSON.stringify(sliced)).toBe(true);
        expect(sliced.steps.map(({ name }) => name)).toEqual([
          'payment#opened',
          'payment#offered',
        ]);
      },
      { split: true, asynchronous: true, hypermediaFormat },
    );
    expect(
      readFileSync(path.join(workspace.acceptance, 'evidence-acceptance.json')),
    ).toEqual(baseline);
  },
);
