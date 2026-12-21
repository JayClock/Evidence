import {
  AcceptancePlanError,
  consumeAcceptancePlan,
  type AcceptancePlan,
  type AcceptancePlanSource,
  type SuiteProjection,
} from '@evidence/acceptance-compiler';
import { equalJsonData, freezeContractData } from '@evidence/schema';

export const suiteManifest = 'evidence-acceptance.json';

interface ParsedAcceptancePlan {
  readonly plan: AcceptancePlan;
  readonly suite: SuiteProjection;
}
const parsedPlans = new WeakMap<AcceptancePlan, ParsedAcceptancePlan>();

export function parseSuite(text: string): AcceptancePlan {
  const parsed = consumeAcceptancePlan(JSON.parse(text));
  if (!parsed.plan.data.flows.length)
    throw new AcceptancePlanError(
      'SHAPE',
      'Acceptance plan has no executable flows',
    );
  freezeContractData(parsed.plan);
  freezeContractData(parsed.suite);
  parsedPlans.set(parsed.plan, parsed);
  return parsed.plan;
}

/** Reuse the validated executable view of an immutable disk snapshot. */
export function consumeSuitePlan(
  plan: AcceptancePlan,
  expectedSource?: AcceptancePlanSource,
): ParsedAcceptancePlan {
  const parsed = parsedPlans.get(plan);
  if (!parsed) return consumeAcceptancePlan(plan, expectedSource);
  if (expectedSource && !equalJsonData(expectedSource, plan.source))
    throw new AcceptancePlanError(
      'SNAPSHOT',
      'Plan does not match the expected model, policy or source',
    );
  return parsed;
}
