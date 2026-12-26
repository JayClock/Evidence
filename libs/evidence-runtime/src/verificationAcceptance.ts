import { acceptanceObligationOccurrence } from '@evidence/acceptance-compiler';
import {
  buildValidationReport,
  buildVerificationPlan,
  type VerificationPlan,
} from '@evidence/acceptance-compiler/verification';
import {
  acceptanceRevision,
  BlockedAcceptance,
  MockTargetError,
  validateTargetUrl,
} from '@evidence/acceptance/runner';
import { digestOf } from '@evidence/model-core';
import {
  prepareWorkspaceAcceptance,
  type AcceptanceInput,
} from './acceptance.js';
import { acceptanceInputs, AcceptanceInputError } from './acceptanceInputs.js';
import { sampleVerificationModel } from './verificationContract.js';
import type { VerificationResult } from './verificationReports.js';

export async function verifyAcceptance(
  root: string,
  input: AcceptanceInput,
): Promise<VerificationResult> {
  const startedAt = new Date().toISOString();
  let plan: VerificationPlan | undefined;
  let bound: Awaited<ReturnType<typeof acceptanceInputs>> | undefined;
  try {
    bound = await acceptanceInputs(
      root,
      input.baselineRoot,
      input.binding,
      input.signal,
      true,
    );
    const prepared = await prepareWorkspaceAcceptance(bound, {
      ...input,
      requireExplicitTarget: true,
      gatePrerequisites: !(
        input.filter ||
        input.tags?.length ||
        input.rules?.length
      ),
      writeReports: false,
    });
    plan = prepared.plan;
    const acceptance = await prepared.execute();
    const validation = acceptance.suites[0].validation;
    const contractFuzz =
      validation.data.conclusion === 'passed' &&
      !input.scope &&
      !input.tiers?.length &&
      !input.filter &&
      !input.tags?.length &&
      !input.rules?.length &&
      input.gate !== 'dod';
    return { plan, acceptance, validation, contractFuzz };
  } catch (error) {
    input.signal?.throwIfAborted();
    const blocked = error instanceof BlockedAcceptance;
    const invalidTarget = error instanceof MockTargetError;
    const code = invalidTarget
      ? MockTargetError.code
      : blocked
        ? error.invalid
          ? 'ACCEPTANCE_INPUT_INVALID'
          : 'ACCEPTANCE_INPUT_MISSING'
        : error instanceof AcceptanceInputError
          ? error.code
          : plan
            ? 'ACCEPTANCE_EXECUTION_ERROR'
            : 'ACCEPTANCE_INPUT_INVALID';
    const reason =
      invalidTarget || blocked || error instanceof AcceptanceInputError
        ? error.message
        : plan
          ? 'Acceptance execution failed. Inspect target reachability and execution inputs before retrying.'
          : 'Invalid acceptance inputs. Check target, tiers, rules, timeout and concurrency.';
    if (blocked) plan = error.plan;
    if (!plan) {
      const stage = input.gate ?? 'acceptance';
      const policy = {
        strictDrift: !input.allowDrift,
        allowPending: !!input.allowPending,
        concurrency: input.concurrency ?? 1,
      };
      let candidate: VerificationPlan['data']['candidate'];
      if (bound) candidate = acceptanceRevision(bound.current).revision;
      else {
        const {
          model: { digest: modelDigest },
          modelId,
        } = await sampleVerificationModel(root).catch(() => {
          throw new Error(
            'ACCEPTANCE_INPUT_INVALID: Cannot identify the candidate model. Check .evidence/model/model.json.',
          );
        });
        candidate = {
          source: {
            kind: 'workspace',
            modelId,
            modelDigest,
            policyDigest: digestOf(policy),
          },
          inputDigest: modelDigest,
        };
      }
      const baseline =
        bound?.baseline &&
        bound.baseline.plan.source.modelId === candidate.source.modelId
          ? acceptanceRevision(bound.baseline).revision
          : undefined;
      let target: string | undefined;
      if (input.targetUrl) {
        try {
          target = validateTargetUrl(input.targetUrl);
        } catch {
          /* Exclude invalid URLs, including embedded credentials. */
        }
      }
      const { scope, filter, tags, tiers, rules } = input;
      plan = buildVerificationPlan(
        {
          stage,
          candidate,
          ...(target && { target }),
          ...(baseline && { baseline }),
          baselineRequired: !!input.baselineRoot,
          policy,
          scope: {
            selectionDigest: digestOf({ scope, filter, tags, tiers, rules }),
          },
        },
        {
          candidate,
          baseline,
          authorizedTargets: new Set(target ? [target] : []),
        },
      );
    }
    const task = plan.data.tasks.find(({ taskId }) => taskId === 'acceptance')!;
    const validation = buildValidationReport(plan, {
      validatorId: 'acceptance.playwright',
      implementationVersion: '1',
      runId: crypto.randomUUID(),
      startedAt,
      endedAt: new Date().toISOString(),
      completion: blocked && !error.invalid ? 'complete' : 'error',
      items: task.obligations.map((obligationId) => {
        const { flowId, occurrenceId } =
          acceptanceObligationOccurrence(obligationId)!;
        return {
          taskId: 'acceptance',
          obligationId,
          occurrence: { flowId, occurrenceId },
          code,
          reason,
          observation: 'missing',
        };
      }),
      findings: [{ code, reason, taskId: 'acceptance' }],
      evidence: [],
      disposition: { allowContinue: false, reason },
    });
    return {
      plan,
      validation,
      contractFuzz: false,
      ...(error instanceof AcceptanceInputError &&
        error.diagnosticOnly && {
          diagnosticOnly: true,
        }),
    };
  }
}
