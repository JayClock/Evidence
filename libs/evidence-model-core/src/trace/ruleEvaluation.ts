import { evaluateRuleOnExample, type ExampleRuleInputs } from '@evidence/cel';
import { isRuleClockBinding, type RuleAST } from '@evidence/schema';
import { extractRuleAttributeAccesses } from '../validation/traceability.js';
import type { DomainGraph } from '../model/graph.js';

export interface RuleFact {
  readonly entityRef: string;
  readonly values: Readonly<Record<string, unknown>>;
}

export interface RuleEvaluationContext {
  readonly entityRef: string;
  readonly emittedAt: string;
}

export interface RuleExecutionOutcome {
  ruleRef: string;
  label: string;
  value?: unknown;
  error?: string;
}

export function matchesRuleBinding(
  graph: DomainGraph,
  entityRef: string,
  bindingRef: string,
): boolean {
  return (
    entityRef === bindingRef ||
    graph.playedEvidenceRolesOf(entityRef).some(({ id }) => id === bindingRef)
  );
}

/** Preview only evaluates rules whose single facts can be resolved unambiguously. */
export function resolveRuleBindings(
  graph: DomainGraph,
  rule: RuleAST,
  facts: readonly RuleFact[],
  asOf: string,
  mode: 'preview',
): ExampleRuleInputs | undefined;
export function resolveRuleBindings(
  graph: DomainGraph,
  rule: RuleAST,
  facts: readonly RuleFact[],
  asOf: string,
  absentEvidenceRefs?: ReadonlySet<string>,
): ExampleRuleInputs;
export function resolveRuleBindings(
  graph: DomainGraph,
  rule: RuleAST,
  facts: readonly RuleFact[],
  asOf: string,
  mode: ReadonlySet<string> | 'preview' = new Set(),
): ExampleRuleInputs | undefined {
  const bindings: Record<string, unknown> = {};
  for (const [alias, binding] of Object.entries(rule.bindings)) {
    if ('type' in binding) {
      if (isRuleClockBinding(alias, binding)) bindings[alias] = asOf;
      else if (mode === 'preview') return;
      else
        throw new Error(
          `${rule.id}: binding '${alias}' requires a ${binding.type} fact, found 0 (no automatic value provider).`,
        );
      continue;
    }
    const sources = facts
      .filter(({ entityRef }) =>
        matchesRuleBinding(graph, entityRef, binding.ref),
      )
      .map((fact) => fact.values);
    if (mode === 'preview') {
      if (binding.cardinality !== 'many' && sources.length !== 1) return;
      if (!sources.length) return; // Preview skips rules not yet ready.
      bindings[alias] = binding.cardinality === 'many' ? sources : sources[0];
    } else if (binding.cardinality === 'many') bindings[alias] = sources;
    else if (sources.length === 1) bindings[alias] = sources[0];
    else if (!sources.length && mode.has(binding.ref)) bindings[alias] = null;
    else
      throw new Error(
        `${rule.id}: binding '${alias}' requires one '${binding.ref}' example, found ${sources.length}.`,
      );
  }
  return mode === 'preview'
    ? { bindings, asOf }
    : { bindings, asOf, absentEvidenceRefs: mode };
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
  candidate: RuleEvaluationContext,
  facts: readonly RuleFact[],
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
