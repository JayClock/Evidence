import type { AcceptanceExecutionObligation } from '@evidence/acceptance-compiler';
import type {
  ExtensionCapabilityError,
  Validator,
} from '@evidence/acceptance-compiler/extensions';
import {
  buildValidationReport,
  verificationPlanDigest,
  type ValidationEvidence,
  type ValidationItem,
  type VerificationPlan,
} from '@evidence/acceptance-compiler/verification';
import type { AcceptanceRunReport, StepExecutionResult } from './index.js';

// Advisory drift can leave a transport step green while its schema obligation failed.
export function failedPrerequisite(step: StepExecutionResult) {
  return !step.passed || step.assertions.some((assertion) => !assertion.passed);
}

export const playwrightValidatorId = 'acceptance.playwright';
export const playwrightStateGroup = 'acceptance-runtime';

// This adapter depends on the host's observation callback, with no eager HTTP imports.
interface NativeAcceptanceValidationInput {
  readonly obligations: readonly AcceptanceExecutionObligation[];
  readonly startedAt: string;
  observe(): Promise<AcceptanceRunReport>;
}

const exercisedCapabilities = [
  'response.status',
  'response.json.equal',
  'response.hypermedia',
  'response.problem',
  'response.schema',
  'response.location',
  'response.identity',
  'response.allow',
  'response.etag',
  'request.if-match',
  'request.conditional-get',
  'request.idempotency',
  'request.concurrent',
  'response.poll',
];

export const nativeAcceptanceValidator: Validator<NativeAcceptanceValidationInput> =
  {
    descriptor: {
      kind: 'validator',
      id: playwrightValidatorId,
      implementationVersion: '1',
      input: { kind: 'NativeAcceptanceObservation' },
      output: { kind: 'ValidationReport' },
      capabilities: exercisedCapabilities,
      capabilityEvidence: exercisedCapabilities.map((capability) => ({
        capability,
        fixtureId: 'native-playwright-acceptance-v1',
        fixtureVersion: '1',
      })),
      dependencies: [],
      outputPaths: [],
      stateGroups: [playwrightStateGroup],
      environments: [
        { kind: 'node', versions: ['runtime'], capabilities: ['playwright'] },
      ],
      requiresAuthorization: true,
    },
    async validate(input, context, { plan, runId }) {
      context.signal.throwIfAborted();
      const report = await input.observe();
      return acceptanceValidationReport(plan, input.obligations, {
        verificationDigest: context.input.digest,
        runId,
        startedAt: input.startedAt,
        report,
      });
    },
  };

export function missingAcceptanceCapabilities(
  plan: VerificationPlan,
  obligations: readonly AcceptanceExecutionObligation[],
  runId: string,
  startedAt: string,
  error: ExtensionCapabilityError,
) {
  const affected = new Set(error.affectedObligationIds);
  const reason = `Missing required capabilities: ${error.missingCapabilities.join(', ')}`;
  return buildValidationReport(plan, {
    validatorId: playwrightValidatorId,
    implementationVersion: '1',
    runId,
    startedAt,
    endedAt: new Date().toISOString(),
    completion: 'complete',
    items: obligations.map(({ obligationId, flowId, occurrenceId }) => ({
      taskId: 'acceptance',
      obligationId,
      occurrence: { flowId, occurrenceId },
      observation: 'missing',
      code: affected.has(obligationId)
        ? 'EXTENSION_CAPABILITY'
        : 'ACCEPTANCE_PREFLIGHT_BLOCKED',
      reason: affected.has(obligationId)
        ? reason
        : 'The acceptance run was blocked during capability preflight',
    })),
    evidence: [],
    findings: [{ code: 'EXTENSION_CAPABILITY', reason, taskId: 'acceptance' }],
    disposition: { allowContinue: false, reason },
  });
}

interface AcceptanceObservationRun {
  readonly verificationDigest: string;
  readonly runId: string;
  readonly startedAt: string;
  readonly report: AcceptanceRunReport;
}

/** Freeze only observations attributed to an actual obligation. */
export function acceptanceValidationReport(
  plan: VerificationPlan,
  obligations: readonly AcceptanceExecutionObligation[],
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
  const prerequisiteFailed =
    plan.data.policy.gatePrerequisites &&
    plan.data.stage === 'dod' &&
    report.steps.some(
      (step) => step.tier === 'smoke' && failedPrerequisite(step),
    );
  const allPassed =
    items.length > 0 &&
    items.every(({ observation }) => observation === 'passed');
  const unaccountedFailure =
    allPassed && !report.passed && !executionError && !strictDrift;
  const canContinue =
    !executionError &&
    !strictDrift &&
    !unaccountedFailure &&
    !prerequisiteFailed &&
    (allPassed ||
      (!items.length && report.steps.length === 0) ||
      (plan.data.policy.allowPending &&
        items.some(({ observation }) => observation === 'failed')));
  return buildValidationReport(plan, {
    validatorId: playwrightValidatorId,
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
