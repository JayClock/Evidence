import {
  buildValidationReport,
  verificationPlanDigest,
  type AcceptanceObligation,
  type ValidationEvidence,
  type ValidationItem,
  type VerificationPlan,
} from '@evidence/acceptance-compiler';
import type { AcceptanceRunReport } from './index.js';

interface AcceptanceObservationRun {
  readonly verificationDigest: string;
  readonly runId: string;
  readonly startedAt: string;
  readonly report: AcceptanceRunReport;
}

/** Freeze only observations attributed to an actual obligation. */
export function acceptanceValidationReport(
  plan: VerificationPlan,
  obligations: readonly AcceptanceObligation[],
  { verificationDigest, runId, startedAt, report }: AcceptanceObservationRun,
) {
  const baseline =
    plan.data.stage === 'regression' ? plan.data.baseline : undefined;
  const executedSide = baseline ? 'baseline' : 'candidate';
  const side = baseline ?? plan.data.candidate;
  if (
    verificationDigest !== verificationPlanDigest(plan) ||
    report.planDigest !== side.inputDigest ||
    report.targetUrl !== plan.data.target
  )
    throw new Error(
      'VALIDATION_REPORT_PLAN: acceptance run does not match the verification plan, selected side or target',
    );
  const byOccurrence = new Map(
    report.steps.map((step) => [
      JSON.stringify([step.flow, step.occurrenceId]),
      step,
    ]),
  );
  if (byOccurrence.size !== report.steps.length)
    throw new Error(
      'VALIDATION_REPORT_EVIDENCE: duplicate acceptance occurrence',
    );
  const assertions = new Map<string, boolean>();
  const expected = new Map(
    obligations.map((entry) => [entry.obligationId, entry]),
  );
  for (const step of report.steps) {
    for (const check of step.assertions) {
      if (!check.obligationId) continue;
      const obligation = expected.get(check.obligationId);
      if (
        !obligation ||
        obligation.flowId !== step.flow ||
        obligation.occurrenceId !==
          (check.initiatingOccurrenceId ?? step.occurrenceId)
      )
        throw new Error(
          'VALIDATION_REPORT_EVIDENCE: assertion belongs to a different occurrence',
        );
      assertions.set(
        check.obligationId,
        (assertions.get(check.obligationId) ?? true) && check.passed,
      );
    }
  }
  const evidence: ValidationEvidence[] = [];
  const items: ValidationItem[] = obligations.map(
    ({ obligationId, flowId, occurrenceId }) => {
      const occurrence = { flowId, occurrenceId };
      const taskId = 'acceptance' as const;
      const step = byOccurrence.get(JSON.stringify([flowId, occurrenceId]));
      const passed = assertions.get(obligationId);
      if (step?.skipped || passed === undefined) {
        return {
          taskId,
          obligationId,
          occurrence,
          observation: step?.skipped ? 'skipped' : 'missing',
          code: step?.skipped
            ? 'ACCEPTANCE_DEPENDENCY_SKIPPED'
            : 'ACCEPTANCE_OBSERVATION_MISSING',
          reason: step?.skipped
            ? (step.skipReason ?? 'The acceptance occurrence was skipped')
            : 'No attributed assertion was observed',
        };
      }
      const observation = passed ? 'passed' : 'failed';
      const evidenceId = obligationId;
      evidence.push({
        evidenceId,
        planDigest: verificationDigest,
        runId,
        executedSide,
        taskId,
        obligationId,
        occurrence,
        observation,
      });
      return {
        taskId,
        obligationId,
        occurrence,
        observation,
        evidenceId,
        code: passed
          ? 'ACCEPTANCE_ASSERTION_PASSED'
          : 'ACCEPTANCE_ASSERTION_FAILED',
      };
    },
  );
  const executionError = report.steps.some(({ errored }) => errored);
  const strictDrift =
    plan.data.policy.strictDrift &&
    report.steps.some(({ driftIssues }) => driftIssues?.length);
  const allPassed =
    items.length > 0 &&
    items.every(({ observation }) => observation === 'passed');
  const unaccountedFailure =
    allPassed && !report.passed && !executionError && !strictDrift;
  const canContinue =
    !executionError &&
    !strictDrift &&
    !unaccountedFailure &&
    (allPassed ||
      (!items.length && report.steps.length === 0) ||
      (plan.data.policy.allowPending &&
        items.some(({ observation }) => observation === 'failed')));
  return buildValidationReport(plan, {
    validatorId: 'acceptance.playwright',
    implementationVersion: '1',
    runId,
    startedAt,
    endedAt: new Date().toISOString(),
    completion:
      executionError || strictDrift || unaccountedFailure
        ? 'error'
        : 'complete',
    items,
    evidence,
    findings: [
      ...(executionError
        ? [
            {
              code: 'ACCEPTANCE_EXECUTION_ERROR',
              reason: 'An acceptance occurrence encountered a runtime error',
            },
          ]
        : []),
      ...(strictDrift
        ? [
            {
              code: 'ACCEPTANCE_STRICT_DRIFT',
              reason: 'Strict contract drift blocks the run',
            },
          ]
        : []),
      ...(unaccountedFailure
        ? [
            {
              code: 'ACCEPTANCE_EVIDENCE_INCOMPLETE',
              reason:
                'The observed run failed outside the attributed obligations',
            },
          ]
        : []),
    ],
    disposition: {
      allowContinue: canContinue,
      reason: canContinue
        ? allPassed
          ? 'All required evidence passed'
          : !items.length
            ? 'The selected stage has no executable obligations'
            : 'DoD policy permits pending failures'
        : 'The required verification evidence does not permit continuation',
    },
  });
}
