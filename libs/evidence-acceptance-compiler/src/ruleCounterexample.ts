import { problemAssertions } from './problemAssertions.js';
import { problemBody } from '@evidence/api/delivery';
import {
  readResponsePath,
  type AggregateResult,
  type DispatchResult,
} from '@evidence/fulfillment';
import {
  equalJsonData,
  ruleRejectionContract,
  type DomainModelDocument,
  type RuleCounterexample,
  type RuleRejectionContract,
} from '@evidence/schema';
import { compilerFail } from './storyCompiler.js';
import type { AcceptanceStep } from './types.js';

export interface RuleCase {
  ruleRef: string;
  example: RuleCounterexample;
  rejection: RuleRejectionContract;
}

export function ruleCases(model: DomainModelDocument): RuleCase[] {
  return model.rules.flatMap(({ id, kind, counterexamples }) => {
    const rejection = ruleRejectionContract(kind);
    if (!rejection || !counterexamples) return [];
    return counterexamples.map((example) => ({
      ruleRef: id,
      example,
      rejection,
    }));
  });
}

const slug = (value: string) => encodeURIComponent(value).replace(/_/g, '%5F');

/** A counterexample proves the named rule rejects the write at the selected prefix. */
export function compileRuleRejection(
  { ruleRef, example, rejection }: RuleCase,
  source: AcceptanceStep,
  result: DispatchResult | AggregateResult,
) {
  const { status, code } = rejection;
  const ref = `${ruleRef}/${example.id}`;
  if (!source.route.responses.some((response) => response.status === status))
    compilerFail(ref, `status ${status} is not declared by ${source.route.id}`);
  if (result.ok)
    return compilerFail(ref, 'runtime accepted the counterexample');
  if (
    result.status !== status ||
    result.code !== code ||
    result.failedRuleRef !== ruleRef
  )
    compilerFail(
      ref,
      `runtime returned ${result.status} ${result.code}${result.failedRuleRef ? ` (${result.failedRuleRef})` : ''}, expected ${status} ${code} (${ruleRef})`,
    );
  if (example.expect) {
    const response = problemBody(
      result.status,
      result.code,
      source.route.path,
      {
        failedRuleRef: result.failedRuleRef,
        detail: 'message' in result ? result.message : undefined,
      },
    );
    for (const [path, expected] of Object.entries(example.expect))
      if (!equalJsonData(readResponsePath(response, path), expected))
        compilerFail(
          ref,
          `runtime response disagrees with assertion '${path}'`,
        );
  }
  return {
    id: `rule__${slug(ruleRef)}__${slug(example.id)}`,
    counterexample: {
      ruleRef,
      counterexampleId: example.id,
      title: example.title,
      sourceFlowId: example.storyId,
      sourceStepRef: source.ref,
    },
    status,
    assertions: {
      ...example.expect,
      ...problemAssertions({ ...rejection, failedRuleRef: ruleRef }),
    },
  };
}
