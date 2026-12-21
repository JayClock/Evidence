import { readAcceptanceSuite } from '../../src/suite/io.js';
import { modelDailyDeadlines } from '../support/dailyDeadlines.js';
import { withPaymentServer } from '../support/paymentServer.js';
import { runScopedStubFixture } from '../support/scopedStubFixture.js';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  prepareAcceptancePlan,
  type AcceptancePlanRunOptions,
} from '../../src/runner/index.js';
import { startChainSession } from '../../src/runner/chainSession.js';
import { Ajv2020 } from 'ajv/dist/2020.js';
import {
  afterEach,
  assert,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  initializeWorkspace,
  readModelDirectory,
  readModelRoot,
  writeDirectoryAtomically,
  writeModelDirectory,
  writeWorkspaceConfig,
} from '@evidence/model-io';
import { executeOperator } from '@evidence/model-session';
import {
  buildDelivery,
  synthesizeReadStories,
  readPublishedContract,
  assertOpenApiContract,
} from '@evidence/api';
import { pointerTarget } from '@evidence/api/delivery';
import {
  acceptanceObligationId,
  compileAcceptancePlan,
  projectAcceptanceTests,
} from '@evidence/acceptance-compiler';
import { renderCompiledAcceptancePlan } from '../../src/renderers/suiteRenderer.js';
import { projectImplementationArtifacts } from '../../src/extensions.js';
import { readPublishedImplementation } from '../../src/implementationArtifacts.js';
import {
  fixtureConfig,
  fixtureExecution,
  renderRunnerFixture,
} from '../support/renderRunnerFixture.js';

const model = fileURLToPath(
  new URL(
    '../../../evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
    import.meta.url,
  ),
);
async function writeSuite(modelDirectory: string, out: string) {
  const { document, issues } = await readModelRoot(modelDirectory);
  expect(issues).toEqual([]);
  const delivery = buildDelivery(document, fixtureConfig.delivery);
  const projection = projectAcceptanceTests(
    document,
    delivery.routes,
    undefined,
    delivery.openapi,
    { delivery, execution: fixtureExecution },
  );
  writeDirectoryAtomically(
    out,
    renderCompiledAcceptancePlan(
      compileAcceptancePlan(
        document,
        projection,
        undefined,
        fixtureConfig.delivery,
      ),
    ),
  );
}

vi.setConfig({ testTimeout: 60_000 });

let root: string, suite: string;
beforeEach(async () => {
  root = mkdtempSync(path.join(os.tmpdir(), 'evidence-backend-e2e-'));
  suite = path.join(root, 'tests');
  await writeSuite(model, suite);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

async function runPlan(options: AcceptancePlanRunOptions) {
  return (await prepareAcceptancePlan(options)).execute();
}

function execute(fault = 'none', negative = false) {
  return withPaymentServer(fault, async (host) =>
    runPlan({
      tiers: negative ? ['derived_negative'] : ['smoke', 'happy'],
      ...(negative && {
        filter: 'payment__neg__confirmed__input-forbidden-field*',
      }),
      suitePath: suite,
      current: { plan: await readAcceptanceSuite(suite) },
      targetUrl: host,
    }),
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
      const steps = report.steps.filter((s) => s.flow === 'payment');
      expect(report.selectedFlowCount).toBe(2);
      expect(
        report.steps.some(
          (s) => s.flow.startsWith('read.') && s.method === 'GET',
        ),
      ).toBe(true);
      expect(steps.map(({ method }) => method)).toEqual([
        'POST',
        'GET',
        'POST',
        'GET',
        'POST',
      ]);
      expect(steps.every((step) => !step.errored && !step.skipped)).toBe(true);
      const negative = await execute('none', true);
      expect(negative.passed, JSON.stringify(negative.steps)).toBe(true);
      expect(negative.steps.at(-1)).toMatchObject({
        status: 422,
        assertions: expect.arrayContaining([
          expect.objectContaining({ path: 'jsonpath.$.type', passed: true }),
        ]),
      });
    });
    it('runs a selected fork on a fresh service using only its own prefix captures', async () => {
      let { document } = await readModelDirectory(model);
      const parent = document.stories.find((story) => story.id === 'payment')!;
      const [agreement, request, confirmation] = parent.steps;
      document = executeOperator(document, {
        operator: 'upsert_stories',
        input: {
          stories: [
            {
              kind: 'fulfillment',
              story: {
                type: 'story',
                kind: 'breach_branch',
                ...{
                  id: 'payment-review',
                  title: '复核付款',
                  primaryContextRef: parent.primaryContextRef,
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
            },
          ],
        },
      }).document;
      const modelDirectory = path.join(root, 'model');
      await writeModelDirectory(modelDirectory, document);
      await writeSuite(modelDirectory, suite);
      const report = await withPaymentServer('none', async (targetUrl) =>
        runPlan({
          tiers: ['happy'],
          suitePath: suite,
          current: { plan: await readAcceptanceSuite(suite) },
          targetUrl,
          filter: 'payment-review',
        }),
      );
      expect(
        report.passed,
        JSON.stringify(report.steps.filter((step) => !step.passed)),
      ).toBe(true);
      expect(report.selectedFlowCount).toBe(1);
      expect(
        report.steps
          .filter(({ method }) => method === 'POST')
          .map((step) => step.name),
      ).toEqual([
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
        obligationId: acceptanceObligationId(step.flow, step.name, {
          kind: 'json-equal',
          target: '$["total_amount"]',
        }),
        path: 'jsonpath.$["total_amount"]',
        actual: 501,
        expected: 500,
        passed: false,
      });
      expect((await execute()).passed).toBe(true);
    });
    it.each([
      [
        'leaked-action',
        'payment#requested',
        '_links.ev:confirm-payment.absent',
      ],
      [
        'missing-action',
        'payment#confirmed#discover',
        '_links.ev:confirm-payment.href',
      ],
    ])(
      'fails discovery assertions for %s without falling back to POST',
      async (fault, ref, path) => {
        const report = await execute(fault);
        expect(report.passed).toBe(false);
        expect(
          report.steps.find(({ name }) => name === ref)?.assertions,
        ).toContainEqual(expect.objectContaining({ path, passed: false }));
        expect(
          report.steps.find(({ name }) => name === 'payment#confirmed')
            ?.skipped,
        ).toBe(true);
      },
    );
    it('goes red if a backend accepts caller-supplied derived fields', async () => {
      const broken = await execute('accept-derived', true);
      expect(broken.passed).toBe(false);
      const step = broken.steps.at(-1)!;
      expect(step.assertions).toContainEqual({
        obligationId: acceptanceObligationId(step.flow, step.name, {
          kind: 'status',
        }),
        path: 'res.status',
        actual: 201,
        expected: 422,
        passed: false,
      });
    });
    it.each([
      ['wrong-problem-type', 'urn:b0:wrong-problem-type'],
      ['missing-problem-type', undefined],
    ])(
      'reports an exact type failure for %s at HTTP 422',
      async (fault, actual) => {
        const report = await execute(fault, true);
        expect(report.passed).toBe(false);
        const step = report.steps.at(-1);
        assert(step);
        expect(step).toMatchObject({ status: 422, passed: false });
        const typeCheck = step.assertions.find(
          ({ path }) => path === 'jsonpath.$.type',
        );
        expect(typeCheck).toMatchObject({
          obligationId: acceptanceObligationId(step.flow, step.name, {
            kind: 'json-equal',
            target: '$.type',
          }),
          expected: 'https://evidence.local/problems/input.forbiddenField',
          passed: false,
        });
        expect(typeCheck?.actual).toBe(actual);
        if (actual !== undefined)
          expect(
            step.assertions
              .filter(({ passed }) => !passed)
              .map(({ path }) => path),
          ).toEqual(['jsonpath.$.type']);
      },
    );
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
        '../../../evidence-schema/schemas/story.schema.json',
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

it('runs HAL exports against a monolith, a split gateway, and scoped HTTP dependency stubs', async () => {
  const { document } = await readModelDirectory(model);
  const [story] = document.stories;
  const request = document.entities.find(
    ({ id }) => id === 'aff208af-3f58-5cc1-8fa6-56c6ab47c338',
  );
  if (request?.category !== 'evidence') throw new Error('Missing request');
  request.asyncAcceptance = true;
  document.relationships.find(
    ({ sourceRef, targetRef }) =>
      sourceRef === '61cc152a-7cfe-57ec-8c7c-b8e09b22707e' &&
      targetRef === 'ed7c77a1-dbb8-5462-8851-451e6cb24b07',
  )!.sourceCardinality = { min: 0, max: 'many' };
  const channel = document.entities.find(
    ({ category, kind }) => category === 'context' && kind === 'pre_contract',
  )!;
  const negotiation = {
    ...story!,
    id: 'negotiation',
    primaryContextRef: channel.id,
    steps: [] as NonNullable<typeof story>['steps'],
  };
  document.stories.push(negotiation);
  story!.prerequisites = [{ storyId: negotiation.id }];
  story!.steps[0]!.basedOn = ['negotiation#offered'];
  story!.steps[0]!.actorRef = '986bcdc0-f51d-533f-9459-786c2c857b0b';
  for (const [id, workObjectRef, actorRef, parent] of [
    [
      'opened',
      'ed7c77a1-dbb8-5462-8851-451e6cb24b07',
      '986bcdc0-f51d-533f-9459-786c2c857b0b',
      undefined,
    ],
    [
      'offered',
      '61cc152a-7cfe-57ec-8c7c-b8e09b22707e',
      '33e90670-3390-56f3-bfa9-775e1bd5086d',
      'opened',
    ],
  ] as const) {
    negotiation.steps.push({
      id,
      workObjectRef,
      actorRef,
      basedOn: parent ? [parent] : [],
      sequence: parent ? 2 : 1,
      asOf: '2026-03-31T10:00:00Z',
      activity: id,
      values: {
        id,
      },
      expect: {
        '$.started_at': '2026-03-31T10:00:00Z',
        '$.expired_at': '2026-04-01T10:00:00Z',
      },
    });
  }
  modelDailyDeadlines(document);
  const workspaceRoot = path.join(root, 'workspace');
  mkdirSync(workspaceRoot);
  document.readStories = synthesizeReadStories(document);
  const workspace = await initializeWorkspace(workspaceRoot, document);
  await writeWorkspaceConfig(workspaceRoot, fixtureConfig);
  const { files, releaseFiles, delivery, plan } = renderRunnerFixture(document);
  const implementation = projectImplementationArtifacts({
    model: document,
    delivery,
    plan,
  });
  const implementationDir = path.join(workspace.delivery, 'implementation');
  mkdirSync(path.dirname(workspace.release), { recursive: true });
  writeDirectoryAtomically(implementationDir, implementation.files);
  writeDirectoryAtomically(workspace.release, releaseFiles);
  writeDirectoryAtomically(workspace.acceptance, files);
  const published = readPublishedContract(workspaceRoot);
  await assertOpenApiContract(published);
  const topology = JSON.parse(releaseFiles['topology.json']!);
  expect(topology.asyncSeams).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: 'fulfillment',
        httpAsyncAcceptance: true,
      }),
      expect.objectContaining({
        kind: 'pre_contract',
        httpAsyncAcceptance: false,
      }),
    ]),
  );
  expect(topology.variationPoints).toContainEqual(
    expect.objectContaining({ kind: 'pre_contract_channel' }),
  );
  for (const { sliceKey } of implementation.manifest.data.slices) {
    const { data } = readPublishedImplementation(
      {
        readImplementation: (file) =>
          readFileSync(path.join(implementationDir, file)),
      },
      { sliceKey },
    );
    for (const operation of [...data.operations, ...data.supportingReads]) {
      expect(pointerTarget(published, operation.pointer)).toHaveProperty(
        'operationId',
        operation.operationId,
      );
      for (const [pointer, schema] of Object.entries(operation.references))
        expect(pointerTarget(published, pointer)).toEqual(schema);
    }
    for (const { id, source } of data.rules) {
      const definition = JSON.parse(
        readFileSync(path.join(workspace.model, source.file), 'utf8'),
      );
      const rule =
        source.pointer === '#'
          ? definition
          : pointerTarget(definition, source.pointer);
      expect(rule).toHaveProperty('id', id);
    }
    for (const { id } of data.asyncSeams)
      expect(topology.asyncSeams).toContainEqual(
        expect.objectContaining({ id }),
      );
    for (const { id } of data.variationPoints)
      expect(topology.variationPoints).toContainEqual(
        expect.objectContaining({ id }),
      );
  }
  const options = {
    suitePath: workspace.acceptance,
    current: {
      plan: await readAcceptanceSuite(workspace.acceptance),
      openApi: published,
      stubSource: {
        model: document,
        document: delivery.openapi,
        routes: delivery.routes,
        hypermedia: delivery.hypermedia,
        affordances: delivery.affordances,
      },
    },
  };
  const baseline = readFileSync(
    path.join(workspace.acceptance, 'evidence-acceptance.json'),
  );
  const verify = async (
    targetUrl: string,
    scope?: string,
    stubMap?: Record<string, string>,
  ) => {
    const report = await runPlan({
      tiers: ['smoke', 'happy', 'rule_counterexample'],
      ...options,
      targetUrl,
      ...(scope && { scope }),
      ...(stubMap && { stubMap }),
    });
    expect(
      report.passed,
      JSON.stringify(report.steps.filter((step) => !step.passed)),
    ).toBe(true);
    expect(
      report.steps.filter((s) => s.flow === 'payment').at(-1)?.assertions,
    ).toContainEqual(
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
  });
  await withPaymentServer(
    'none',
    async (host, services) => {
      const report = await verify(host);
      expect(
        report.steps.find(({ name }) => name === 'payment#signed')?.url,
      ).toContain(services.sourcing);
    },
    {
      split: true,
      asynchronous: true,
      templatedResult: true,
    },
  );
  await withPaymentServer(
    'none',
    (_host, services) =>
      verify(services.procurement, '49eed369-c00a-5d32-a50b-e138642ff58b'),
    {
      split: true,
      asynchronous: true,
      // The real procurement service cannot see the built-in sourcing stub's ledger.
      seededAgreement: {
        id: 'agreement-001',
        signed_at: story!.steps[0]!.asOf!,
      },
    },
  );
  await withPaymentServer(
    'none',
    (_host, services) =>
      verify(services.procurement, '49eed369-c00a-5d32-a50b-e138642ff58b', {
        '7729f3f7-03ac-55fe-afff-acf04129682d': services.sourcing,
      }),
    { split: true, asynchronous: true },
  );
  await withPaymentServer(
    'none',
    async (_host, services) => {
      const sliced = await runPlan({
        tiers: ['smoke', 'happy', 'rule_counterexample'],
        ...options,
        targetUrl: services.sourcing,
        scope: '7729f3f7-03ac-55fe-afff-acf04129682d',
      });
      expect(sliced.passed, JSON.stringify(sliced)).toBe(true);
      expect(
        sliced.steps
          .filter(({ method, flow }) => method === 'POST' && flow === 'payment')
          .map(({ name }) => name),
      ).toEqual([
        'negotiation#opened',
        'negotiation#offered',
        'payment#signed',
      ]);
    },
    { split: true, asynchronous: true },
  );
  await withPaymentServer(
    'none',
    async (_host, services) => {
      const { routes, openapi } = delivery;
      const projection = projectAcceptanceTests(
        document,
        routes,
        undefined,
        openapi,
        { delivery, execution: fixtureExecution },
      );
      const flow = projection.flows.find(({ id }) => id === 'payment')!;
      const session = await startChainSession(
        projection,
        {
          ...delivery,
          model: document,
          document: openapi,
          contextIds: delivery.contexts.map(({ id }) => id),
        },
        flow.id,
        {
          mode: 'backend',
          baseUrl: services.sourcing,
          stubMap: { '49eed369-c00a-5d32-a50b-e138642ff58b': null },
        },
        new AbortController().signal,
      );
      try {
        for (const [index, step] of flow.steps.entries()) {
          expect(session.snapshot().steps[index]?.url, step.ref).toBeDefined();
          const { receipt } = await session.invoke({ stepRef: step.ref });
          expect(receipt, JSON.stringify(receipt)).toMatchObject({
            passed: true,
          });
        }
      } finally {
        await session.close();
      }
    },
    { split: true, asynchronous: true, relativeContractLocation: true },
  );
  expect(
    readFileSync(path.join(workspace.acceptance, 'evidence-acceptance.json')),
  ).toEqual(baseline);
});

it('runs commodity stories over HTTP with contextual and canonical reads', async () => {
  const example = fileURLToPath(
    new URL(
      '../../../../examples/commodity-rfp/.evidence/model',
      import.meta.url,
    ),
  );
  const { document } = await readModelDirectory(example);
  const workspace = await initializeWorkspace(root, document);
  await writeWorkspaceConfig(root, fixtureConfig);
  const { files, releaseFiles, delivery } = renderRunnerFixture(document);
  expect(delivery.routes).toHaveLength(29);
  mkdirSync(workspace.delivery, { recursive: true });
  writeDirectoryAtomically(workspace.release, releaseFiles);
  const paths = Object.entries(
    readPublishedContract(workspace.root)!.paths as Record<
      string,
      { get?: unknown; post?: unknown }
    >,
  );
  expect(paths.filter(([, operations]) => operations.post)).toHaveLength(10);
  const reads = paths.filter(([, operations]) => operations.get);
  expect(reads).toHaveLength(20);
  expect(
    paths.find(
      ([path]) => path === '/commodity-orders/{contractId}/payment',
    )?.[1],
  ).toMatchObject({ get: expect.any(Object), post: expect.any(Object) });
  expect(
    reads
      .map(([path]) => path)
      .filter((path) => !path.includes('{'))
      .sort(),
  ).toEqual(['/', '/commodity-orders', '/inquiries']);
  writeDirectoryAtomically(workspace.acceptance, files);
  const plan = await readAcceptanceSuite(workspace.acceptance);
  const steps = (
    await Promise.all(
      plan.data.flows
        .filter(({ origin }) => origin === 'authored')
        .map((flow) =>
          runScopedStubFixture(
            {
              workspaceRoot: root,
              suitePath: workspace.acceptance,
              timeoutMs: 3000,
            },
            plan,
            flow.id,
            delivery.contexts.map(({ id }) => id),
          ),
        ),
    )
  ).flatMap((report) => report.steps);
  expect(
    steps.filter(
      ({ method, flow }) => method === 'POST' && !flow.startsWith('read.'),
    ),
  ).toHaveLength(18);
  expect(steps.filter((step) => !step.passed)).toEqual([]);
});
