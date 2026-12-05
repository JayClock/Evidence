import {
  evaluateRuleOnExample,
  type ExampleRuleInputs,
} from '@evidence-poc/evidence-cel';
import type { RuleAST } from '@evidence-poc/evidence-schema';
import { extractRuleAttributeAccesses } from '../validation/traceability.js';
import type { DomainGraph } from '../model/graph.js';
import type {
  EvidenceFactInstance,
  FactInstance,
  RuleExecutionOutcome,
} from './types.js';

export function resolveRuleBindings(
  graph: DomainGraph,
  rule: RuleAST,
  facts: readonly Pick<FactInstance, 'entityRef' | 'values'>[],
  asOf: string,
  absentEvidenceRefs: ReadonlySet<string> = new Set(),
): ExampleRuleInputs {
  const bindings: Record<string, unknown> = {};
  for (const [alias, binding] of Object.entries(rule.bindings)) {
    if ('type' in binding) continue;
    const sources = facts
      .filter(
        (fact) =>
          fact.entityRef === binding.ref ||
          graph
            .playedEvidenceRolesOf(fact.entityRef)
            .some((role) => role.id === binding.ref),
      )
      .map((fact) => fact.values);
    if (binding.cardinality === 'many') bindings[alias] = sources;
    else if (sources.length === 1) bindings[alias] = sources[0];
    else if (!sources.length && absentEvidenceRefs.has(binding.ref))
      bindings[alias] = null;
    else
      throw new Error(
        `${rule.id}: binding '${alias}' requires one '${binding.ref}' example, found ${sources.length}.`,
      );
  }
  return { bindings, asOf, absentEvidenceRefs };
}

export function executeRule(
  graph: DomainGraph,
  rule: RuleAST,
  inputs: () => ExampleRuleInputs,
): RuleExecutionOutcome {
  const identity = { ruleRef: rule.id, label: rule.label };
  try {
    return {
      ...identity,
      value: evaluateRuleOnExample(graph.document, rule, inputs()),
    };
  } catch (error) {
    return {
      ...identity,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export function deriveValues(
  graph: DomainGraph,
  candidate: Pick<EvidenceFactInstance, 'entityRef' | 'emittedAt'>,
  facts: readonly Pick<FactInstance, 'entityRef' | 'values'>[],
  values: Record<string, unknown>,
  outcomes: RuleExecutionOutcome[],
) {
  let pending = graph
    .rules()
    .filter(
      (rule) =>
        rule.kind === 'derivation' &&
        rule.target?.entityRef === candidate.entityRef,
    );
  const targets = new Set(pending.map((rule) => rule.target!.attribute));
  const dependencies = new Map(
    pending.map((rule) => [
      rule,
      extractRuleAttributeAccesses(rule)
        .accesses.filter(
          (access) =>
            access.entityRef === candidate.entityRef &&
            targets.has(access.attribute),
        )
        .map((access) => access.attribute),
    ]),
  );
  while (pending.length) {
    const failed = new Map<RuleAST, RuleExecutionOutcome>();
    for (const rule of pending) {
      const missing = dependencies
        .get(rule)!
        .filter((attribute) => !Object.hasOwn(values, attribute));
      if (missing.length) {
        failed.set(rule, {
          ruleRef: rule.id,
          label: rule.label,
          error: `Unresolved derived fields: ${missing.join(', ')}`,
        });
        continue;
      }
      const outcome = executeRule(graph, rule, () =>
        resolveRuleBindings(graph, rule, facts, candidate.emittedAt),
      );
      if (outcome.error) failed.set(rule, outcome);
      else {
        values[rule.target!.attribute] = outcome.value;
        outcomes.push(outcome);
      }
    }
    if (failed.size === pending.length) {
      outcomes.push(...failed.values());
      return [...failed.values()][0];
    }
    pending = [...failed.keys()];
  }
  return undefined;
}
