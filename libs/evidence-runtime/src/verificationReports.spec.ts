import {
  buildValidationReport,
  buildVerificationPlan,
  verificationPlanDigest,
  type ValidationItem,
  type ValidationReport,
  type VerificationPlan,
} from '@evidence/acceptance-compiler/verification';
import { workspacePaths } from '@evidence/model-io';
import { digestOf } from '@evidence/model-core';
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
import { renderAcceptanceReportFiles } from './acceptanceReportFormats.js';
import {
  renderReportMarkdown,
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
    reason: string;
  },
): VerificationResult {
  const runId = 'run-42';
  const planDigest = verificationPlanDigest(plan);
  const validation = buildValidationReport(plan, {
    validatorId: 'fixture',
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
      baseline: {
        ...side,
        sourceDigest: digest('f'),
        suiteDigest: 'e'.repeat(64),
      },
      executedSide,
      selectionDigest: 'd'.repeat(64),
    },
    suites: [
      {
        suitePath: 'acceptance fixture',
        planDigest: executedSide === 'baseline' ? digest('e') : digest('a'),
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

it.each([
  'acceptance',
  'dod',
  'regression',
  'contract',
  'contract-fuzz',
  'implementation-assets',
] as const)(
  'rebuilds %s Markdown byte for byte from redacted JSON alone',
  async (stage) => {
    const { root, reports } = await temporaryWorkspace();
    const plan = planFor(stage, [expectedPrice]);
    const items = plan.data.tasks.flatMap(
      ({ taskId, obligations, required, applicability }) =>
        required
          ? obligations.map((obligationId): ValidationItem => {
              if (taskId === 'acceptance') return failedItem;
              if (applicability === 'missing-input')
                return {
                  taskId,
                  obligationId,
                  observation: 'missing',
                  code: 'INPUT_MISSING',
                  reason: 'Missing deployment',
                };
              return {
                taskId,
                obligationId,
                observation: 'failed',
                code: 'CHECK_FAILED',
                evidenceId: obligationId,
              };
            })
          : [],
    );
    const result = resultFor(plan, items, {
      reason: 'Failed with Bearer transport-secret',
    });
    if (stage === 'acceptance' || stage === 'dod' || stage === 'regression') {
      result.acceptance = acceptanceFor(result, [
        {
          id: 'orders/1',
          flow: 'orders',
          name: 'confirm',
          tier: 'smoke',
          method: 'POST',
          status: 201,
          url: target + '/orders?token=query-secret',
          passed: false,
          skipped: false,
          durationMs: 12,
          assertions: [
            { path: '$.total', expected: 4500, actual: 4499, passed: false },
          ],
        },
      ]);
    }
    await writeVerificationReports(root, result);
    const file = path.join(reports, stage);
    const saved = await readFile(file + '.json', 'utf8');
    const original = await readFile(file + '.md');
    await rm(root, { recursive: true });
    expect(saved).not.toMatch(/(?:transport|query)-secret/);
    const rebuilt = renderReportMarkdown(JSON.parse(saved));
    expect(Buffer.from(rebuilt)).toEqual(original);
    expect(rebuilt).not.toContain('transport-secret');
    if (result.acceptance)
      expect(rebuilt).toContain('Expected: 4500. Received: 4499');
  },
);

it('rejects damaged reports and evidence from a different plan before rendering', () => {
  const report = JSON.parse(renderVerificationReport(staticResult(), 'json'));
  const other = resultFor(planFor('dod'), [], {
    reason: 'No incremental flows',
  });
  expect(() =>
    renderReportMarkdown({ ...report, validation: other.validation }),
  ).toThrow('reportDigest');
  const { reportDigest, ...payload } = report;
  expect(reportDigest).toBe(digestOf(payload));
  const mixed = { ...payload, validation: other.validation };
  expect(() =>
    renderReportMarkdown({ ...mixed, reportDigest: digestOf(mixed) }),
  ).toThrow('verification plan digest');
  expect(() =>
    renderReportMarkdown({ ...report, reportDigest: digest('0') }),
  ).toThrow('reportDigest');
  expect(() => renderReportMarkdown({})).toThrow('REPORT_INVALID');
});

it.each(['acceptance', 'dod', 'regression'] as const)(
  'rebuilds a saved test %s report with the original validation coverage',
  (stage) => {
    const result = resultFor(planFor(stage), [], {
      allowContinue: true,
      reason: 'No changes',
    });
    const files = renderAcceptanceReportFiles({
      ...acceptanceFor(result, []),
      ...(stage !== 'acceptance' && { gate: stage }),
    });
    const saved = JSON.parse(
      files.find(({ extension }) => extension === 'json')!.content,
    );
    const rebuilt = renderReportMarkdown(saved);
    expect(rebuilt).toBe(
      files.find(({ extension }) => extension === 'md')!.content,
    );
    expect(rebuilt).toContain('Verification: incomplete');
    expect(rebuilt).toContain('Executed obligations: 0');
    expect(rebuilt).toContain(
      stage === 'regression' ? 'Input: baseline' : 'Input: current',
    );
  },
);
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
