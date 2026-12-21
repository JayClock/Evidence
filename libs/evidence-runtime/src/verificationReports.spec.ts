import {
  buildValidationReport,
  buildVerificationPlan,
  verificationPlanDigest,
  type ValidationEvidence,
  type ValidationItem,
  type ValidationReport,
  type VerificationPlan,
} from '@evidence/acceptance-compiler';
import { workspacePaths } from '@evidence/model-io';
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import type { AcceptanceReport } from './acceptanceReport.js';
import {
  renderVerificationReport,
  writeVerificationReports,
  type VerificationResult,
} from './verificationReports.js';

const digest = (char: string) => `sha256:${char.repeat(64)}`;
const target = 'https://example.test';
const candidate = {
  source: {
    kind: 'acceptance-suite',
    modelId: 'purchasing',
    artifactDigest: digest('a'),
    policyDigest: digest('b'),
  },
  inputDigest: digest('a'),
} as const;
const baseline = { ...candidate, inputDigest: digest('c') };
const occurrence = { flowId: 'orders', occurrenceId: 'confirm' };
const expectedPrice = 'orders/confirm/jsonpath/total';
const skippedOrder = 'orders/read/jsonpath/total';

function planFor(
  stage: VerificationPlan['data']['stage'],
  obligations: string[] = [],
) {
  const hasTarget =
    stage === 'acceptance' || stage === 'dod' || stage === 'regression';
  const base = stage === 'regression' ? baseline : undefined;
  return buildVerificationPlan(
    {
      stage,
      candidate,
      ...(base && { baseline: base }),
      baselineRequired: false,
      ...(hasTarget && { target }),
      scope: { selectionDigest: digest('d') },
      policy: {
        allowPending: stage === 'dod',
        strictDrift: true,
        concurrency: 1,
      },
    },
    {
      authorizedTargets: new Set([target]),
      candidate,
      ...(base && { baseline: base }),
      acceptanceObligations: obligations,
    },
  );
}

function resultFor(
  plan: VerificationPlan,
  items: ValidationItem[],
  options: {
    allowContinue?: boolean;
    completion?: ValidationReport['data']['completion'];
    findings?: ValidationReport['data']['findings'];
    clientEvidence?: Readonly<Record<string, ValidationEvidence['client']>>;
    reason: string;
  },
): VerificationResult {
  const runId = 'run-42';
  const planDigest = verificationPlanDigest(plan);
  const validation = buildValidationReport(plan, {
    validatorId: plan.data.stage === 'client' ? 'client.playwright' : 'fixture',
    implementationVersion: '1',
    runId,
    startedAt: '2026-01-01T00:00:00.000Z',
    endedAt: '2026-01-01T00:00:01.000Z',
    completion: options.completion ?? 'complete',
    disposition: {
      allowContinue: options.allowContinue ?? false,
      reason: options.reason,
    },
    items,
    findings: options.findings ?? [],
    evidence: items.flatMap(
      ({ evidenceId, taskId, obligationId, observation, occurrence }) =>
        !evidenceId || observation === 'missing' || observation === 'skipped'
          ? []
          : [
              {
                evidenceId,
                taskId,
                obligationId,
                observation,
                ...(occurrence && { occurrence }),
                ...(options.clientEvidence && {
                  client: options.clientEvidence[obligationId],
                }),
                planDigest,
                runId,
                executedSide:
                  plan.data.stage === 'regression' ? 'baseline' : 'candidate',
              },
            ],
    ),
  });
  return { plan, validation };
}

const failedItem: ValidationItem = {
  taskId: 'acceptance',
  obligationId: expectedPrice,
  occurrence,
  observation: 'failed',
  code: 'PRICE_MISMATCH',
  evidenceId: 'failed-price',
};
const skippedItem: ValidationItem = {
  taskId: 'acceptance',
  obligationId: skippedOrder,
  occurrence: { ...occurrence, occurrenceId: 'read' },
  observation: 'skipped',
  code: 'UPSTREAM_FAILED',
  reason: 'Confirm failed',
};

function acceptanceFor(
  result: VerificationResult,
  steps: AcceptanceReport['suites'][number]['steps'],
): AcceptanceReport {
  const side = {
    sourceDigest: digest('e'),
    configDigest: 'f'.repeat(64),
    suiteDigest: 'a'.repeat(64),
    contractMode: 'manifest',
  } as const;
  const executedSide =
    result.plan.data.stage === 'regression' ? 'baseline' : 'current';
  const passed = result.validation.data.conclusion === 'passed';
  const counts = { passed: 0, failed: 0, skipped: 0, total: 0 };
  return {
    passed,
    pending:
      result.validation.data.conclusion === 'failed' &&
      result.validation.data.disposition.allowContinue,
    targetUrl: target,
    totalDurationMs: 27,
    input: {
      version: 1,
      current: side,
      baseline: { ...side, sourceDigest: digest('f') },
      executedSide,
      selectionDigest: 'd'.repeat(64),
    },
    suites: [
      {
        suitePath: 'acceptance fixture',
        validation: result.validation,
        targetUrl: target,
        passed,
        totalDurationMs: 27,
        steps,
        selectedFlowCount: steps.length ? 1 : 0,
        tiers: {
          smoke: counts,
          happy: counts,
          rule_counterexample: counts,
          derived_negative: counts,
        },
        ...(steps.length ? {} : { emptyReason: 'No incremental flows' }),
      },
    ],
  };
}

it('projects one DoD conclusion and keeps original failed and skipped evidence under pending', () => {
  const result = resultFor(
    planFor('dod', [expectedPrice, skippedOrder]),
    [failedItem, skippedItem],
    { allowContinue: true, reason: 'DoD work in progress' },
  );
  const failure = {
    id: 'orders/1',
    flow: 'orders',
    tier: 'smoke',
    name: 'confirm',
    occurrenceId: 'confirm',
    method: 'POST',
    url: `${target}/orders`,
    status: 422,
    durationMs: 27,
    passed: false,
    skipped: false,
    failureDetails: 'Unexpected price <100> & tax',
    assertions: [
      {
        path: '$.total',
        expected: 100,
        actual: 150,
        passed: false,
        obligationId: expectedPrice,
      },
    ],
  } as const;
  result.acceptance = acceptanceFor(result, [
    failure,
    {
      ...failure,
      id: 'orders/2',
      name: 'read',
      method: 'GET',
      skipped: true,
      skipReason: 'Confirm failed',
      assertions: [],
      failureDetails: undefined,
    },
  ]);
  const json = JSON.parse(renderVerificationReport(result, 'json'));
  expect(json).toMatchObject({
    plan: result.plan,
    validation: result.validation,
    acceptance: {
      passed: false,
      pending: true,
      input: result.acceptance.input,
      suites: [{ steps: [failure, { skipped: true }] }],
    },
    formats: {
      junit: { id: 'report.verification.junit', applicable: true },
      sarif: { applicable: false, reason: 'No located static findings' },
    },
  });
  const terminal = renderVerificationReport(result, 'terminal');
  expect(terminal).toContain('Status: PENDING');
  expect(terminal).toContain('Executed obligations: 1');
  expect(terminal).toContain('Executed HTTP steps: 1');
  expect(terminal).toContain('FAIL smoke orders / confirm [POST 422]');
  expect(terminal).toContain('Expected: 100. Received: 150');
  expect(terminal).toContain('Confirm failed');
  const markdown = renderVerificationReport(result, 'markdown');
  expect(markdown).toContain('Conclusion: failed');
  expect(markdown).toContain('Policy allows continuation: true');
  expect(markdown).toContain('Unexpected price &lt;100&gt; &amp; tax');
  const junit = renderVerificationReport(result, 'junit');
  expect(junit).toContain('tests="2" failures="1" errors="0" skipped="1"');
  expect(junit).toContain('<failure message="PRICE_MISMATCH">');
  expect(junit).toContain(
    '<skipped message="UPSTREAM_FAILED">Confirm failed</skipped>',
  );
  expect(junit).toContain('Expected: 100. Received: 150');
});

it('shows explicit zero execution and the baseline identity without creating a JUnit pass', () => {
  const result = resultFor(planFor('regression'), [], {
    allowContinue: true,
    reason: 'Empty scope',
  });
  result.acceptance = acceptanceFor(result, []);
  const json = JSON.parse(renderVerificationReport(result, 'json'));
  expect(json.validation.data).toMatchObject({
    conclusion: 'incomplete',
    executedSide: 'baseline',
    coverage: { executed: 0 },
  });
  expect(json.acceptance.input).toEqual(result.acceptance.input);
  expect(json.formats.junit).toMatchObject({ applicable: false });
  const terminal = renderVerificationReport(result, 'terminal');
  expect(terminal).toContain('Status: NOT RUN');
  expect(terminal).toContain('Passed: false');
  expect(terminal).toContain('Executed side: baseline');
  expect(terminal).toContain(`Selection digest: ${digest('d')}`);
  expect(terminal).toContain('No incremental flows');
  const xml = renderVerificationReport(result, 'junit');
  expect(xml).toContain('tests="0" failures="0" errors="0" skipped="0"');
  expect(xml).toContain('name="evidence.applicability" value="not applicable"');
  expect(xml).not.toContain('<testcase');
});

it('surfaces a blocking outcome even with no executed obligation', () => {
  const result = resultFor(planFor('dod'), [], {
    completion: 'error',
    reason: 'Execution transport failed',
  });
  const json = JSON.parse(renderVerificationReport(result, 'json'));
  expect(json.acceptance).toBeNull();
  const terminal = renderVerificationReport(result, 'terminal');
  expect(terminal).toContain('Status: ERROR');
  expect(terminal).not.toContain('Not applicable — no HTTP');
  expect(json.validation.data).toMatchObject({
    conclusion: 'error',
    coverage: { executed: 0 },
    disposition: { allowContinue: false },
  });
  expect(json.formats.junit.applicable).toBe(true);
  const xml = renderVerificationReport(result, 'junit');
  expect(xml).toContain('tests="1" failures="0" errors="1" skipped="0"');
  expect(xml).toContain(
    '<error message="error">Execution transport failed</error>',
  );
});

it('keeps a missing required target blocking and distinct from an inapplicable format', () => {
  const plan = buildVerificationPlan(
    {
      stage: 'dod',
      candidate,
      baselineRequired: false,
      scope: { selectionDigest: digest('d') },
      policy: { allowPending: true, strictDrift: true, concurrency: 1 },
    },
    {
      authorizedTargets: new Set(),
      candidate,
      acceptanceObligations: [expectedPrice],
    },
  );
  const result = resultFor(
    plan,
    [
      {
        taskId: 'acceptance',
        obligationId: expectedPrice,
        occurrence,
        observation: 'missing',
        code: 'TARGET_MISSING',
        reason: 'Authorized target is missing',
      },
    ],
    { reason: 'Required target missing' },
  );
  const json = JSON.parse(renderVerificationReport(result, 'json'));
  expect(json.validation.data).toMatchObject({
    conclusion: 'incomplete',
    coverage: { required: 1, executed: 0 },
    disposition: { allowContinue: false },
  });
  expect(json.formats).toMatchObject({
    junit: { applicable: true },
    sarif: { applicable: false },
  });
  expect(renderVerificationReport(result, 'junit')).toContain(
    '<error message="incomplete">Required target missing</error>',
  );
  expect(
    JSON.parse(renderVerificationReport(result, 'sarif')).runs[0],
  ).toMatchObject({
    results: [],
    properties: {
      format: { applicable: false, reason: 'No located static findings' },
    },
  });
});

function staticResult() {
  const plan = planFor('contract');
  const items = plan.data.tasks.flatMap(({ taskId, obligations, required }) =>
    required
      ? obligations.map(
          (obligationId): ValidationItem => ({
            taskId,
            obligationId,
            code: 'MODEL_DRIFT',
            evidenceId: obligationId,
            observation: taskId === 'model-check' ? 'failed' : 'passed',
          }),
        )
      : [],
  );
  return resultFor(plan, items, {
    reason: 'Static verification failed',
    findings: [
      {
        code: 'MODEL_DRIFT',
        taskId: 'model-check',
        reason: 'Invalid model reference',
        file: '.evidence/model/order facts.json',
      },
      { code: 'NO_LOCATION', reason: 'No source position was reported' },
      {
        code: 'HTTP_ONLY',
        taskId: 'acceptance',
        reason: 'HTTP returned 422',
        file: '/orders/123',
      },
      {
        code: 'NOT_A_FILE',
        taskId: 'managed-artifacts',
        reason: 'Network destination',
        file: 'https://example.test/orders',
      },
    ],
  });
}

it('projects only located static findings into SARIF with file URIs and no invented lines', () => {
  const result = staticResult();
  const sarif = JSON.parse(renderVerificationReport(result, 'sarif'));
  expect(sarif.version).toBe('2.1.0');
  expect(sarif.runs[0].properties).toMatchObject({
    conclusion: 'failed',
    executed: result.validation.data.coverage.executed,
  });
  expect(sarif.runs[0].results).toEqual([
    {
      ruleId: 'MODEL_DRIFT',
      message: { text: 'Invalid model reference' },
      locations: [
        {
          physicalLocation: {
            artifactLocation: { uri: '.evidence/model/order%20facts.json' },
          },
        },
      ],
      properties: { taskId: 'model-check' },
    },
  ]);
  expect(renderVerificationReport(result, 'markdown')).toContain(
    'HTTP returned 422',
  );
});

it('keeps failure diagnostics while redacting credentials and excluding raw transport payloads', () => {
  const result = resultFor(planFor('dod', [expectedPrice]), [failedItem], {
    reason: 'Request failed with Bearer transport-secret',
    findings: [
      {
        code: 'BAD_VALUE',
        taskId: 'model-check',
        file: 'model.json',
        reason: 'password=static-secret',
      },
    ],
  });
  const userInfo = ['login', 'fixture-user-info'].join(':');
  const step = {
    id: 'orders/1',
    flow: 'orders',
    tier: 'smoke',
    name: 'confirm',
    method: 'POST',
    url: `https://${userInfo}@example.test/orders?private=query-secret`,
    status: 422,
    durationMs: 27,
    passed: false,
    skipped: false,
    failureDetails: 'Wrong amount\nAuthorization: Basic auth-secret',
    assertions: [
      {
        path: 'json.data',
        expected: { total: 100 },
        actual: {
          total: 150,
          apiKey: 'nested-secret',
          href: '/orders?X-Amz-Signature=query-secret',
        },
        passed: false,
      },
      {
        path: 'response.headers.authorization',
        expected: 'expected-secret',
        actual: 'actual-secret',
        passed: false,
      },
    ],
    body: { debug: 'raw-secret' },
    captures: { debug: 'capture-secret' },
  } as const;
  result.acceptance = acceptanceFor(result, [step]);
  for (const format of [
    'json',
    'markdown',
    'junit',
    'sarif',
    'terminal',
  ] as const) {
    const content = renderVerificationReport(result, format);
    expect(content).not.toMatch(
      /fixture-user-info|(?:transport|static|query|auth|nested|expected|actual|raw|capture)-secret/,
    );
    expect(content).toContain(
      format === 'markdown' ? '\\[REDACTED\\]' : '[REDACTED]',
    );
    if (format !== 'sarif') expect(content).toContain('Wrong amount');
  }
  const [reported] = JSON.parse(renderVerificationReport(result, 'json'))
    .acceptance.suites[0].steps;
  expect(reported.url).toBe(`${target}/orders`);
  expect(reported.assertions[0].actual).toEqual({
    total: 150,
    apiKey: '[REDACTED]',
    href: '/orders',
  });
});

const signing = { flowId: 'direct-order', occurrenceId: 'sign' };
const clientBuild = { id: 'purchase-web', version: '2.1', digest: digest('3') };
const clientSelection = (
  [
    ['1', 'submit-order', 'submitted-fields'],
    ['2', 'submit-order', 'visible-amount'],
    ['3', 'submit-order', 'unavailable-after-action'],
    ['4', 'other-role', 'unavailable-at-entry'],
  ] as const
).map(([hash, sceneId, observationRef]) => ({
  obligationId: `client-obligation-${hash.repeat(64)}`,
  sceneId,
  observationRef,
  occurrence: signing,
}));
const submittedFields = ['sku', 'quantity', 'unit_price_minor'];

function clientResult(missingInputs = false): VerificationResult {
  const clientCandidate = {
    source: {
      kind: 'workspace',
      modelId: 'purchasing',
      modelDigest: digest('a'),
      policyDigest: digest('b'),
    },
    inputDigest: digest('a'),
  } as const;
  const client = {
    specificationDigest: digest('1'),
    selection: clientSelection,
    ...(!missingInputs && { bindingDigest: digest('2'), build: clientBuild }),
  };
  const plan = buildVerificationPlan(
    {
      stage: 'client',
      candidate: clientCandidate,
      baselineRequired: false,
      ...(!missingInputs && { target }),
      scope: { selectionDigest: digest('d') },
      policy: { allowPending: false, strictDrift: true, concurrency: 1 },
      client,
    },
    {
      authorizedTargets: new Set(missingInputs ? [] : [target]),
      candidate: clientCandidate,
      client,
      executionIdentity: missingInputs ? 'missing' : 'available',
    },
  );
  const observations = [
    { fields: submittedFields, status: 201 },
    { actual: 4499 },
    { actual: false },
  ];
  const items = clientSelection.map(
    ({ obligationId, occurrence }, index): ValidationItem => {
      const base = { taskId: 'client' as const, obligationId, occurrence };
      if (missingInputs || index >= observations.length)
        return {
          ...base,
          observation: 'missing',
          code: 'CLIENT_NOT_OBSERVED',
          reason: missingInputs
            ? 'Required target and binding are missing'
            : 'Role session was unavailable',
        };
      return {
        ...base,
        evidenceId: `receipt-${index}`,
        observation: index === 1 ? 'failed' : 'passed',
        code: index === 1 ? 'CLIENT_AMOUNT_MISMATCH' : 'CLIENT_OBSERVED',
        ...(index === 1 && { reason: 'Expected 4500 minor units' }),
      };
    },
  );
  return resultFor(plan, items, {
    reason: missingInputs ? 'Preflight blocked' : 'Client observations failed',
    ...(!missingInputs && {
      clientEvidence: Object.fromEntries(
        clientSelection
          .slice(0, observations.length)
          .map(({ obligationId, sceneId, observationRef }, index) => [
            obligationId,
            {
              sceneId,
              observationRef,
              buildDigest: clientBuild.digest,
              ...observations[index],
            },
          ]),
      ),
    }),
  });
}

it('reports the client denominator, application identity, evidence and gaps consistently', () => {
  const result = clientResult();
  const json = JSON.parse(renderVerificationReport(result, 'json'));
  expect(json.plan).toEqual(result.plan);
  expect(json.validation).toEqual(result.validation);
  expect(json).toMatchObject({
    acceptance: null,
    contractFuzz: false,
    formats: { junit: { applicable: true }, sarif: { applicable: true } },
    validation: {
      data: {
        conclusion: 'failed',
        target,
        coverage: { required: 4, executed: 3, passed: 2 },
        evidence: [
          { client: { fields: submittedFields, status: 201 } },
          {
            client: {
              sceneId: 'submit-order',
              observationRef: 'visible-amount',
              buildDigest: clientBuild.digest,
              actual: 4499,
            },
          },
          { client: { actual: false } },
        ],
      },
    },
  });
  for (const format of ['markdown', 'terminal'] as const) {
    const text = renderVerificationReport(result, format);
    expect(text).toContain('Status: FAILED');
    expect(text).toContain('Required: 4');
    expect(text).toContain('Executed obligations: 3');
    expect(text).toContain('Passed obligations: 2');
    expect(text).toContain(`Target: ${target}`);
    expect(text).toContain('Client build ID: purchase-web');
    expect(text).toContain(`Client build digest: ${clientBuild.digest}`);
    expect(text).toContain('Occurrence: direct-order / sign');
    expect(text).toContain('Observation: visible-amount');
    expect(text).toContain('Actual: 4499');
    expect(text).toContain('Actual: false');
    expect(text).toContain('HTTP status: 201');
    expect(text).toContain('Role session was unavailable');
    expect(text).not.toContain('HTTP acceptance');
  }
  const junit = renderVerificationReport(result, 'junit');
  expect(junit).toContain('tests="4" failures="1" errors="0" skipped="1"');
  expect(junit).toContain('name="evidence.clientBuildVersion" value="2.1"');
  expect(junit).toContain('Expected 4500 minor units');
  expect(junit).toContain('Actual: 4499');
  expect(junit).toContain('<skipped message="CLIENT_NOT_OBSERVED">');
  const [sarif] = JSON.parse(renderVerificationReport(result, 'sarif')).runs;
  expect(sarif.properties).toMatchObject({
    conclusion: 'failed',
    executed: 3,
    required: 4,
    passedObligations: 2,
    specificationDigest: digest('1'),
    bindingDigest: digest('2'),
    clientBuildId: clientBuild.id,
    target,
  });
  expect(sarif.results).toMatchObject([
    {
      kind: 'pass',
      properties: { client: { fields: submittedFields, status: 201 } },
    },
    {
      kind: 'fail',
      ruleId: 'CLIENT_AMOUNT_MISMATCH',
      locations: [
        {
          logicalLocations: [
            { fullyQualifiedName: 'submit-order/visible-amount' },
          ],
        },
      ],
      properties: { occurrence: signing, client: { actual: 4499 } },
    },
    { kind: 'pass', properties: { client: { actual: false } } },
    {
      kind: 'open',
      properties: { sceneId: 'other-role', observation: 'missing' },
    },
  ]);
  expect(sarif.results[1].locations[0]).not.toHaveProperty('physicalLocation');
});

it('keeps the entire client scope visible when preflight blocks execution', () => {
  const result = clientResult(true);
  const json = JSON.parse(renderVerificationReport(result, 'json'));
  expect(json.plan.data.client).toEqual({
    specificationDigest: digest('1'),
    selection: clientSelection,
  });
  expect(json.validation.data).toMatchObject({
    conclusion: 'incomplete',
    coverage: { required: 4, executed: 0, passed: 0 },
    disposition: { allowContinue: false },
    evidence: [],
  });
  const text = renderVerificationReport(result, 'terminal');
  expect(text).toContain('Status: NOT RUN');
  expect(text).toContain('Required target and binding are missing');
  expect(text).not.toContain('Client build ID');
  const junit = renderVerificationReport(result, 'junit');
  expect(junit).toContain('tests="5" failures="0" errors="1" skipped="4"');
  expect(junit).toContain(
    '<error message="incomplete">Preflight blocked</error>',
  );
  const [sarif] = JSON.parse(renderVerificationReport(result, 'sarif')).runs;
  expect(sarif.properties).toMatchObject({
    conclusion: 'incomplete',
    executed: 0,
  });
  expect(sarif.results.map(({ kind }: { kind: string }) => kind)).toEqual([
    'open',
    'open',
    'open',
    'open',
  ]);
});

it('omits client artifacts, credentials and unrelated HTTP data from every projection', () => {
  const original = clientResult();
  const { validation } = original;
  const [receipt, ...remaining] = validation.data.evidence;
  const rawReceipt = {
    ...receipt!,
    snapshot: 'snapshot-secret',
    client: { ...receipt!.client!, requestBody: 'request-secret' },
  };
  const result: VerificationResult = {
    ...original,
    contractFuzz: true,
    acceptance: {
      ...acceptanceFor(original, []),
      targetUrl: 'https://http-secret.test',
    },
    validation: {
      ...validation,
      data: {
        ...validation.data,
        evidence: [rawReceipt, ...remaining],
        findings: [
          {
            taskId: 'client',
            code: 'CLIENT_SESSION',
            file: '/private/screenshot-secret.png',
            reason:
              'Session rejected\nx-evidence-actor: actor-secret\nx-evidence-role=role-secret\nhttps://example.test/app?key=query-secret',
          },
        ],
      },
    },
  };
  for (const format of [
    'json',
    'markdown',
    'terminal',
    'junit',
    'sarif',
  ] as const) {
    const report = renderVerificationReport(result, format);
    expect(report).toContain('Session rejected');
    expect(report).not.toMatch(
      /(?:actor|role|query|snapshot|request|screenshot|http)-secret/,
    );
  }
});

const workspaces: string[] = [];
async function temporaryWorkspace() {
  const root = await mkdtemp(path.join(tmpdir(), 'verification-reports-'));
  workspaces.push(root);
  return workspacePaths(root);
}
afterEach(async () => {
  await Promise.all(
    workspaces
      .splice(0)
      .map((root) => rm(root, { recursive: true, force: true })),
  );
});

it('writes the default set and retires stale optional formats only for the requested name', async () => {
  const { root, reports } = await temporaryWorkspace();
  const result = staticResult();
  await writeVerificationReports(root, result);
  expect((await readdir(reports)).sort()).toEqual([
    'contract.json',
    'contract.md',
    'contract.sarif',
    'contract.xml',
  ]);
  for (const [format, extension] of [
    ['json', 'json'],
    ['markdown', 'md'],
    ['junit', 'xml'],
    ['sarif', 'sarif'],
  ] as const) {
    expect(
      await readFile(path.join(reports, `contract.${extension}`), 'utf8'),
    ).toBe(renderVerificationReport(result, format) + '\n');
  }
  await writeVerificationReports(root, result, 'dod-smoke');
  const zero = resultFor(planFor('dod'), [], {
    allowContinue: true,
    reason: 'No incremental flows',
  });
  await writeVerificationReports(root, zero, 'dod-smoke');
  expect((await readdir(reports)).sort()).toEqual([
    'contract.json',
    'contract.md',
    'contract.sarif',
    'contract.xml',
    'dod-smoke.json',
    'dod-smoke.md',
  ]);
  const report = JSON.parse(
    await readFile(path.join(reports, 'dod-smoke.json'), 'utf8'),
  );
  expect(report.formats).toMatchObject({
    junit: { applicable: false },
    sarif: { applicable: false },
  });
  expect(report.validation.data.coverage.executed).toBe(0);
});

it('writes client formats independently and leaves service report bytes intact', async () => {
  const { root, reports } = await temporaryWorkspace();
  const http = resultFor(
    planFor('acceptance', [expectedPrice]),
    [{ ...failedItem, observation: 'passed', code: 'PRICE_MATCHED' }],
    { allowContinue: true, reason: 'HTTP observations passed' },
  );
  await writeVerificationReports(root, http);
  const httpPath = path.join(reports, 'acceptance.json');
  const httpReport = await readFile(httpPath, 'utf8');
  expect(JSON.parse(httpReport).validation.data.conclusion).toBe('passed');
  const result = clientResult();
  await expect(
    writeVerificationReports(root, result, 'dod-smoke'),
  ).rejects.toThrow('Invalid verification report name');
  await writeVerificationReports(root, result);
  expect(
    (await readdir(reports))
      .filter((file) => file.startsWith('client.'))
      .sort(),
  ).toEqual(['client.json', 'client.md', 'client.sarif', 'client.xml']);
  for (const [format, extension] of [
    ['json', 'json'],
    ['markdown', 'md'],
    ['junit', 'xml'],
    ['sarif', 'sarif'],
  ] as const) {
    expect(
      await readFile(path.join(reports, `client.${extension}`), 'utf8'),
    ).toBe(renderVerificationReport(result, format) + '\n');
  }
  await writeVerificationReports(root, clientResult(true));
  const json = JSON.parse(
    await readFile(path.join(reports, 'client.json'), 'utf8'),
  );
  expect(json.validation.data.coverage.executed).toBe(0);
  expect(await readFile(httpPath, 'utf8')).toBe(httpReport);
});

it('rejects report names outside the stage and refuses a symlink even for an obsolete format', async () => {
  const { root, reports } = await temporaryWorkspace();
  const result = resultFor(planFor('dod'), [], {
    allowContinue: true,
    reason: 'No incremental flows',
  });
  await expect(
    writeVerificationReports(root, result, '../unrelated'),
  ).rejects.toThrow('Invalid verification report name');
  await mkdir(reports, { recursive: true });
  const outside = path.join(root, 'unrelated.txt');
  await writeFile(outside, 'external data');
  await symlink(outside, path.join(reports, 'dod.sarif'));
  await expect(writeVerificationReports(root, result)).rejects.toThrow(
    'WORKSPACE_UNSAFE_PATH',
  );
  expect(await readdir(reports)).toEqual(['dod.sarif']);
  expect(await readFile(outside, 'utf8')).toBe('external data');
});
