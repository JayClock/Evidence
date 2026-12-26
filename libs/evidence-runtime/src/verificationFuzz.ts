import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { readPublishedOpenApi } from '@evidence/api';
import {
  MockTargetError,
  probeTarget,
  validateTargetUrl,
} from '@evidence/acceptance/runner';
import { DEFAULT_WORKSPACE_CONFIG } from '@evidence/delivery-contracts';
import {
  buildValidationReport,
  buildVerificationPlan,
  verificationPlanDigest,
  type ValidationItem,
} from '@evidence/acceptance-compiler/verification';
import { digestOf } from '@evidence/model-core';
import { sampleVerificationModel } from './verificationContract.js';
import type { VerificationResult } from './verificationReports.js';

const version = '4.35.0';
const checks =
  'not_a_server_error,status_code_conformance,content_type_conformance,response_schema_conformance';
const count = z.int().nonnegative();
const summarySchema = z.object({
  schemathesis_version: z.literal(version),
  complete: z.boolean(),
  stop_reason: z.string(),
  exit_code: count,
  operations: z.object({ tested: count, selected: count, errored: count }),
  test_cases: z.object({
    generated: count,
    without_checks: count,
    with_failures: count,
    errored: count,
  }),
  failures: z.array(
    z.object({ code: z.string(), count, operations: z.array(z.string()) }),
  ),
  errors: z.array(z.unknown()),
});
const options = z.object({
  mode: z.enum(['negative', 'all']).default('negative'),
  seed: count.optional(),
  maxExamples: z.int().positive().default(25),
});

async function runSchemathesis(
  contract: Buffer,
  target: string,
  policy: z.output<typeof options>,
) {
  const header = process.env.EVIDENCE_FUZZ_AUTH_HEADER;
  if (header && !/^Authorization: [\x21-\x7e][\x20-\x7e]*$/.test(header))
    throw Error('Invalid Authorization header');
  const cwd = await mkdtemp(path.join(tmpdir(), 'evidence-contract-'));
  try {
    // Isolate project configuration, hooks and output. Credentials never appear in argv.
    await writeFile(path.join(cwd, 'openapi.json'), contract);
    await writeFile(
      path.join(cwd, 'schemathesis.toml'),
      header ? '[headers]\nAuthorization = "${EVIDENCE_AUTHORIZATION}"\n' : '',
    );
    // Schemathesis sees the operation responses, including paths served by
    // a different backend than the root probe. Retain only the marker.
    await writeFile(
      path.join(cwd, 'evidence_target.py'),
      `from pathlib import Path
import schemathesis

invalid_target = False

@schemathesis.hook
def before_call(ctx, case, kwargs):
    if invalid_target:
        raise RuntimeError("Invalid development mock target")

@schemathesis.hook
def after_call(ctx, case, response):
    global invalid_target
    if "x-evidence-mock" in response.headers:
        invalid_target = True
        Path("mock-target").touch()
        raise RuntimeError("Invalid development mock target")
`,
    );
    const args = [
      '--config-file',
      'schemathesis.toml',
      'run',
      'openapi.json',
      '--url',
      target,
      '--checks',
      checks,
      '--phases',
      'coverage,fuzzing',
      '--max-redirects',
      '0',
      '--mode',
      policy.mode,
      '--max-examples',
      String(policy.maxExamples),
      ...(policy.seed !== undefined ? ['--seed', String(policy.seed)] : []),
      '--report',
      'json,junit',
      '--report-json-path',
      'summary.json',
      '--report-junit-path',
      'junit.xml',
    ];
    const env = {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      HOME: cwd,
      SCHEMATHESIS_HOOKS: 'evidence_target',
      EVIDENCE_AUTHORIZATION: header?.slice(15),
    };
    const child = spawn('st', args, { cwd, stdio: 'ignore', env });
    const [exit] = await once(child, 'close');
    if (existsSync(path.join(cwd, 'mock-target'))) throw new MockTargetError();
    const native = JSON.parse(
      await readFile(path.join(cwd, 'summary.json'), 'utf8'),
    ) as unknown;
    const summary = summarySchema.parse(native);
    const junit = await readFile(path.join(cwd, 'junit.xml'), 'utf8');
    if (
      summary.exit_code !== exit ||
      !junit.includes('<testsuite ') ||
      !junit.trimEnd().endsWith('</testsuites>')
    )
      throw Error('Missing or inconsistent Schemathesis results');
    return { summary, reports: { summary: native, junit } };
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

export async function verifyContractFuzz(
  root: string,
  input: {
    mode?: string;
    seed?: number;
    maxExamples?: number;
    targetUrl?: string;
  },
): Promise<VerificationResult> {
  const startedAt = new Date().toISOString();
  const runId = crypto.randomUUID();
  const parsed = options.safeParse(input);
  if (!parsed.success)
    throw Error(
      'Expected --mode negative or all, a positive --max-examples and a nonnegative integer --seed',
    );
  const policy = parsed.data;
  const target = input.targetUrl && validateTargetUrl(input.targetUrl);
  const { model, modelId } = await sampleVerificationModel(root);
  const modelDigest = model.digest;
  let contract: ReturnType<typeof readPublishedOpenApi>;
  let invalid = model.changedDuringRead || model.issues.length > 0;
  let publicationRejection: string | undefined;
  try {
    if (!invalid) contract = readPublishedOpenApi(root, modelId);
  } catch (error) {
    invalid = true;
    if (error instanceof Error)
      publicationRejection =
        /^(OPENAPI_SPLIT_OBSOLETE|OPENAPI_INVALID|OPENAPI_BASELINE_UNOWNED):/.exec(
          error.message,
        )?.[1];
  }
  const candidate = {
    source: {
      kind: 'workspace' as const,
      modelDigest,
      modelId,
      policyDigest: digestOf(policy),
    },
    inputDigest: contract ? `sha256:${contract.digest}` : modelDigest,
  };
  const plan = buildVerificationPlan(
    {
      stage: 'contract-fuzz',
      candidate,
      baselineRequired: false,
      ...(target && { target }),
      scope: {
        selectionDigest: digestOf({ checks, version, ...policy }),
        fuzz: policy,
      },
      policy: { allowPending: false, strictDrift: true, concurrency: 1 },
    },
    { candidate, authorizedTargets: new Set(target ? [target] : []) },
  );
  const taskId = 'contract-fuzz';
  const task = plan.data.tasks.find((task) => task.taskId === taskId)!;
  const obligationId = task.obligations[0]!;
  let observation: ValidationItem['observation'] = 'missing';
  let reason = publicationRejection
    ? 'A valid, self-contained OpenAPI 3.1 publication is required. Rebuild it from the corresponding model version before running contract fuzzing.'
    : (task.reason ??
      (invalid
        ? 'The model or published OpenAPI contract is invalid. Check the workspace and run evidence export.'
        : 'The published OpenAPI contract is required'));
  let schemathesis: VerificationResult['schemathesis'];
  let invalidTarget = false;
  let executionError = invalid;
  if (task.applicability === 'applicable' && contract && target) {
    try {
      await probeTarget(target, DEFAULT_WORKSPACE_CONFIG.acceptance.timeoutMs);
      const { summary, reports } = await runSchemathesis(
        contract.bytes,
        target,
        policy,
      );
      schemathesis = reports;
      const { operations, test_cases: cases } = summary;
      const failures = summary.failures.map(
        (failure) =>
          `${failure.code} (${failure.count}) ${failure.operations.join(', ')}`,
      );
      reason = [
        `Schemathesis ${version}: ${operations.tested}/${operations.selected} operations, ${cases.generated} cases, ${cases.with_failures} failed, ${cases.without_checks} unchecked, ${cases.errored} errors`,
        ...failures,
      ].join('\n');
      if (
        !summary.complete ||
        summary.stop_reason !== 'completed' ||
        summary.errors.length ||
        operations.errored ||
        cases.errored ||
        summary.exit_code > 1
      )
        observation = 'error';
      else if (summary.exit_code || cases.with_failures || failures.length)
        observation = 'failed';
      else if (
        operations.tested &&
        operations.tested === operations.selected &&
        cases.generated > cases.without_checks
      )
        observation = 'passed';
    } catch (error) {
      if (error instanceof MockTargetError) {
        invalidTarget = true;
        reason = error.message;
      } else
        reason = `Schemathesis ${version} did not return valid JSON and JUnit results. Check st on PATH, authorization and the deployment.`;
      executionError = true;
    }
  }
  executionError ||= observation === 'error';
  const code = invalidTarget
    ? MockTargetError.code
    : (publicationRejection ??
      (executionError
        ? 'CONTRACT_FUZZ_ERROR'
        : `CONTRACT_FUZZ_${observation.toUpperCase()}`));
  const observed = observation !== 'missing';
  const validation = buildValidationReport(plan, {
    validatorId: 'cli.schemathesis',
    implementationVersion: version,
    runId,
    startedAt,
    endedAt: new Date().toISOString(),
    completion: executionError ? 'error' : 'complete',
    items: [
      {
        taskId,
        obligationId,
        observation,
        reason,
        code,
        ...(observed && { evidenceId: runId }),
      },
    ],
    findings: [{ taskId, code, reason }],
    evidence:
      observation === 'missing'
        ? []
        : [
            {
              evidenceId: runId,
              planDigest: verificationPlanDigest(plan),
              runId,
              executedSide: 'candidate',
              taskId,
              obligationId,
              observation,
            },
          ],
    disposition: { allowContinue: observation === 'passed', reason },
  });
  return { plan, validation, schemathesis };
}
