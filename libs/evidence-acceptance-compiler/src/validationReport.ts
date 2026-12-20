import { z } from 'zod';
import {
  contractDigestSchema as digest,
  equalJsonData,
  freezeContractData,
  generateContractSchema,
  readVersionedContract,
} from '@evidence/schema';
import {
  verificationPlanDigest,
  verificationPlanSchema,
  verificationSourceSchema,
  type VerificationPlan,
} from './verificationPlan.js';
import { acceptanceObligationOccurrence } from './acceptancePlan.js';

const id = z.string().min(1);
const observation = z.enum(['passed', 'failed', 'error', 'skipped', 'missing']);
const conclusion = z.enum(['error', 'failed', 'incomplete', 'passed']);
const side = z.enum(['candidate', 'baseline']);
const taskId =
  verificationPlanSchema.shape.data.shape.tasks.element.shape.taskId;
const coverage = z.strictObject({
  required: z.int().nonnegative(),
  executed: z.int().nonnegative(),
  passed: z.int().nonnegative(),
});
const evidence = z.strictObject({
  evidenceId: id,
  planDigest: digest,
  runId: id,
  executedSide: side,
  taskId,
  obligationId: id,
  observation: observation.exclude(['skipped', 'missing']),
  occurrence: z.strictObject({ flowId: id, occurrenceId: id }).optional(),
});
const item = z.strictObject({
  taskId,
  obligationId: id,
  observation,
  occurrence: evidence.shape.occurrence,
  code: id,
  evidenceId: id.optional(),
  reason: id.optional(),
});
export const validationReportSchema = z.strictObject({
  kind: z.literal('ValidationReport'),
  schemaVersion: z.literal(1),
  source: verificationSourceSchema,
  data: z.strictObject({
    validatorId: id,
    implementationVersion: id,
    runId: id,
    planDigest: digest,
    executedSide: side,
    target: verificationPlanSchema.shape.data.shape.target,
    scope: verificationPlanSchema.shape.data.shape.scope,
    startedAt: z.iso.datetime({ precision: 3 }),
    endedAt: z.iso.datetime({ precision: 3 }),
    completion: z.enum(['complete', 'aborted', 'error']),
    conclusion,
    items: z.array(item),
    coverage,
    findings: z.array(
      z.strictObject({
        code: id,
        taskId: taskId.optional(),
        reason: id,
        file: id.optional(),
      }),
    ),
    evidence: z.array(evidence),
    disposition: z.strictObject({ allowContinue: z.boolean(), reason: id }),
  }),
});
export type ValidationReport = z.infer<typeof validationReportSchema>;
export type ValidationItem = z.infer<typeof item>;
export type ValidationEvidence = z.infer<typeof evidence>;

function reportCoverage(
  plan: VerificationPlan,
  data: Pick<ValidationReport['data'], 'completion' | 'items'>,
) {
  const required = new Map<
    string,
    VerificationPlan['data']['tasks'][number]['taskId']
  >();
  for (const task of plan.data.tasks) {
    if (task.required && task.applicability !== 'not-applicable') {
      for (const obligation of task.obligations)
        required.set(obligation, task.taskId);
    }
  }
  const seen = new Set<string>();
  let executed = 0;
  let passed = 0;
  let failed = false;
  let errored = data.completion === 'error';
  for (const item of data.items) {
    if (
      required.get(item.obligationId) !== item.taskId ||
      seen.has(item.obligationId)
    )
      throw new Error(
        `VALIDATION_REPORT_OBLIGATION: duplicate or out-of-plan result ${item.obligationId}`,
      );
    seen.add(item.obligationId);
    if (item.observation === 'skipped' || item.observation === 'missing')
      continue;
    executed++;
    if (item.observation === 'passed') passed++;
    if (item.observation === 'failed') failed = true;
    if (item.observation === 'error') errored = true;
  }
  if (seen.size !== required.size)
    throw new Error(
      'VALIDATION_REPORT_OBLIGATION: report omitted a required obligation',
    );
  const all = required.size;
  const status = errored
    ? 'error'
    : failed
      ? 'failed'
      : !all ||
          passed !== all ||
          data.completion !== 'complete' ||
          plan.data.tasks.some(
            (task) => task.required && task.applicability === 'missing-input',
          )
        ? 'incomplete'
        : 'passed';
  return {
    coverage: { required: all, executed, passed },
    conclusion: status,
  } as const;
}

export function readValidationReport(
  input: unknown,
  plan: VerificationPlan,
): ValidationReport {
  const report = readVersionedContract(
    validationReportSchema,
    input,
    'VALIDATION_REPORT_SHAPE',
  );
  const { data } = report;
  const executedSide =
    plan.data.stage === 'regression' && plan.data.baseline
      ? 'baseline'
      : 'candidate';
  if (
    data.planDigest !== verificationPlanDigest(plan) ||
    data.executedSide !== executedSide ||
    !equalJsonData(report.source, plan.source) ||
    !equalJsonData(data.scope, plan.data.scope) ||
    data.target !== plan.data.target
  )
    throw new Error(
      'VALIDATION_REPORT_PLAN: report is from a different plan, side, scope or target',
    );
  if (data.startedAt > data.endedAt)
    throw new Error('VALIDATION_REPORT_TIME: end precedes start');
  const receipts = new Map<string, ValidationEvidence>();
  for (const receipt of data.evidence) {
    if (
      receipt.planDigest !== data.planDigest ||
      receipt.runId !== data.runId ||
      receipt.executedSide !== data.executedSide ||
      receipts.has(receipt.evidenceId)
    )
      throw new Error(
        'VALIDATION_REPORT_EVIDENCE: conflicting or cross-plan receipt',
      );
    receipts.set(receipt.evidenceId, receipt);
  }
  const tasks = new Map(plan.data.tasks.map((task) => [task.taskId, task]));
  for (const result of data.items) {
    if (result.taskId === 'acceptance') {
      const expected = acceptanceObligationOccurrence(result.obligationId);
      if (
        !expected ||
        expected.flowId !== result.occurrence?.flowId ||
        expected.occurrenceId !== result.occurrence?.occurrenceId
      )
        throw new Error(
          'VALIDATION_REPORT_OCCURRENCE: result belongs to a different occurrence',
        );
    }
    if (result.observation === 'missing' || result.observation === 'skipped') {
      if (!result.reason || result.evidenceId)
        throw new Error(
          'VALIDATION_REPORT_EVIDENCE: unexecuted item requires a reason',
        );
      continue;
    }
    const receipt = result.evidenceId && receipts.get(result.evidenceId);
    if (
      !receipt ||
      receipt.taskId !== result.taskId ||
      receipt.obligationId !== result.obligationId ||
      receipt.observation !== result.observation ||
      !equalJsonData(receipt.occurrence, result.occurrence) ||
      tasks.get(result.taskId)?.applicability !== 'applicable'
    )
      throw new Error(
        'VALIDATION_REPORT_EVIDENCE: missing or misattributed receipt',
      );
    receipts.delete(receipt.evidenceId);
  }
  if (receipts.size)
    throw new Error('VALIDATION_REPORT_EVIDENCE: unclaimed receipt');
  const summary = reportCoverage(plan, data);
  if (
    data.conclusion !== summary.conclusion ||
    !equalJsonData(data.coverage, summary.coverage)
  )
    throw new Error(
      'VALIDATION_REPORT_CONCLUSION: summary disagrees with the observed results',
    );
  if (
    data.disposition.allowContinue &&
    data.conclusion !== 'passed' &&
    (data.completion !== 'complete' ||
      plan.data.tasks.some(
        ({ applicability, required }) =>
          required && applicability === 'missing-input',
      ) ||
      data.conclusion === 'error' ||
      (data.conclusion === 'failed' && !plan.data.policy.allowPending) ||
      (data.conclusion === 'incomplete' && data.coverage.required !== 0))
  )
    throw new Error(
      'VALIDATION_REPORT_DISPOSITION: blocking result cannot continue',
    );
  return freezeContractData(report);
}

export function buildValidationReport(
  plan: VerificationPlan,
  data: Omit<
    ValidationReport['data'],
    | 'planDigest'
    | 'target'
    | 'scope'
    | 'executedSide'
    | 'coverage'
    | 'conclusion'
  >,
): ValidationReport {
  return readValidationReport(
    {
      kind: 'ValidationReport',
      schemaVersion: 1,
      source: plan.source,
      data: {
        ...data,
        planDigest: verificationPlanDigest(plan),
        ...(plan.data.target && { target: plan.data.target }),
        scope: plan.data.scope,
        executedSide:
          plan.data.stage === 'regression' && plan.data.baseline
            ? 'baseline'
            : 'candidate',
        ...reportCoverage(plan, data),
      },
    },
    plan,
  );
}

export const generateValidationReportSchema = () =>
  generateContractSchema('validation-report', validationReportSchema);
