import { evaluateRuleOnExample } from '@evidence-poc/evidence-cel';
import {
  type FlowScenarioTrace,
  type FlowStepTrace,
} from '@evidence-poc/evidence-model-core';
import type {
  DomainModelDocument,
  RelationshipFlowKind,
} from '@evidence-poc/evidence-schema';

export interface JourneyRulePreview {
  id: string;
  label: string;
  kind: string;
  value?: unknown;
  error?: string;
}

/** Preview CEL rules from facts visible through this story step.
 * Missing bindings remain unknown and evaluation errors stay visible.
 */
export const previewJourneyStep = (
  document: DomainModelDocument,
  flow: FlowScenarioTrace,
  step: FlowStepTrace,
) => {
  const prefix = flow.steps.filter(
    (s) => s.sequence <= step.sequence && (s.expectedStatus ?? 200) < 400,
  );
  const clock = Date.parse(step.asOf);
  const established = new Set<string>();
  const fixtures = flow.fixtures.filter(({ ref, dependsOn, asOf }) => {
    if (asOf !== undefined && Date.parse(asOf) > clock) return false;
    if (!dependsOn.every((dependency) => established.has(dependency)))
      return false;
    established.add(ref);
    return true;
  });
  const values = new Map<string, Readonly<Record<string, unknown>>[]>();
  for (const fact of [...fixtures, ...prefix]) {
    const list = values.get(fact.entityId);
    if (list) list.push(fact.values);
    else values.set(fact.entityId, [fact.values]);
  }
  const rules: JourneyRulePreview[] = [];
  for (const rule of document.rules) {
    const bindings: Record<string, unknown> = {};
    let complete = true;
    for (const [alias, binding] of Object.entries(rule.bindings)) {
      if ('type' in binding) {
        if (
          (alias === 'asOf' || alias === 'now') &&
          binding.type === 'timestamp'
        )
          bindings[alias] = step.asOf;
        else complete = false;
        continue;
      }
      const candidates = values.get(binding.ref);
      if (candidates)
        bindings[alias] =
          binding.cardinality === 'many' ? candidates : candidates.at(-1);
      else complete = false;
    }
    if (!complete) continue;
    try {
      rules.push({
        id: rule.id,
        label: rule.label,
        kind: rule.kind,
        value: evaluateRuleOnExample(document, rule, {
          bindings,
          asOf: step.asOf,
        }),
      });
    } catch (error) {
      rules.push({
        id: rule.id,
        label: rule.label,
        kind: rule.kind,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  const active = document.entities.find((e) => e.id === step.entityId);
  const branches = document.relationships.filter(
    (r) => r.kind === 'references' && r.flowKind && r.flowKind !== 'primary',
  );
  const explicit =
    active?.kind === 'contract'
      ? []
      : branches.filter((r) => r.sourceRef === step.entityId);
  const triggeredRules = document.rules.filter(
    (r) =>
      r.kind === 'breach' &&
      rules.some((p) => p.id === r.id && p.value === true) &&
      (explicit.length > 0 ||
        Object.values(r.bindings).some(
          (b) => 'ref' in b && b.ref === step.entityId,
        )),
  );
  const triggeredRefs = new Set(
    triggeredRules.flatMap((r) =>
      Object.values(r.bindings).flatMap((b) => ('ref' in b ? [b.ref] : [])),
    ),
  );
  const flowKind: RelationshipFlowKind =
    explicit.some((r) => r.flowKind === 'escalation') ||
    branches.some(
      (r) => r.flowKind === 'escalation' && triggeredRefs.has(r.targetRef),
    )
      ? 'escalation'
      : explicit.length || triggeredRules.length
        ? 'breach_compensation'
        : 'primary';
  return {
    flowKind,
    triggeredRuleIds: triggeredRules.map((r) => r.id),
    rules,
  };
};
