import {
  AcceptancePlanError,
  consumeAcceptancePlan,
  type AcceptancePlan,
  type AcceptancePlanSource,
  type SuiteProjection,
} from '@evidence/acceptance-compiler';
import { equalJsonData, freezeContractData } from '@evidence/schema';
import { visit } from 'jsonc-parser';

export const suiteManifest = 'evidence-acceptance.json';

interface ParsedAcceptancePlan {
  readonly plan: AcceptancePlan;
  readonly suite: SuiteProjection;
}
const parsedPlans = new WeakMap<AcceptancePlan, ParsedAcceptancePlan>();

export function parseSuite(text: string): AcceptancePlan {
  const raw: unknown = JSON.parse(text);
  // JSON.parse keeps only the last member of a duplicate pair. Check decoded
  // keys on the original wire before any reader can accept that replacement.
  const objects: Set<string>[] = [];
  visit(text, {
    onObjectBegin() {
      objects.push(new Set());
    },
    onObjectProperty(key) {
      const keys = objects.at(-1)!;
      if (keys.has(key))
        throw new AcceptancePlanError(
          'SHAPE',
          'Duplicate JSON member in acceptance plan',
        );
      keys.add(key);
    },
    onObjectEnd() {
      objects.pop();
    },
  });
  const parsed = consumeAcceptancePlan(raw);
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
