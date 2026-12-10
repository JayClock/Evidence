import type {
  DomainModelDocument,
  RelationshipAST,
  RelationshipFlowKind,
  RuleAST,
} from '@evidence/schema';
import { createDomainGraph } from '../model/graph.js';
import {
  executeRule,
  matchesRuleBinding,
  resolveRuleBindings,
} from './ruleEvaluation.js';
import type { FlowScenarioTrace, FlowStepTrace } from './types.js';

export interface JourneyRulePreview {
  readonly id: string;
  readonly label: string;
  readonly kind: RuleAST['kind'];
  readonly value?: unknown;
  readonly error?: string;
}

export interface JourneyStepPreview {
  readonly flowKind: RelationshipFlowKind;
  readonly triggeredRuleIds: readonly string[];
  readonly rules: readonly JourneyRulePreview[];
}

const isBranch = ({ kind, flowKind }: RelationshipAST) =>
  kind === 'references' && flowKind !== undefined && flowKind !== 'primary';

/** Evaluates only rules with all their bindings visible at this story step. */
export function previewJourneyStep(
  document: DomainModelDocument,
  flow: FlowScenarioTrace,
  step: FlowStepTrace,
): JourneyStepPreview {
  const graph = createDomainGraph(document);
  const established = new Set<string>();
  const fixtures = flow.fixtures.filter(({ ref, dependsOn }) => {
    if (!dependsOn.every((dependency) => established.has(dependency)))
      return false;
    established.add(ref);
    return true;
  });
  const prefix = flow.steps.filter(({ sequence }) => sequence <= step.sequence);
  const facts = [...fixtures, ...prefix].map(({ entityId, values }) => ({
    entityRef: entityId,
    values,
  }));
  const explicit =
    graph.getEntity(step.entityId)?.kind === 'contract'
      ? []
      : graph.outgoing(step.entityId).filter(isBranch);
  const rules: JourneyRulePreview[] = [];
  const triggeredRuleIds: string[] = [];
  const triggeredRefs = new Set<string>();
  for (const rule of graph.rules()) {
    if (!step.asOf) break;
    const inputs = resolveRuleBindings(
      graph,
      rule,
      facts,
      step.asOf,
      'preview',
    );
    if (!inputs) continue;
    const { ruleRef, ...outcome } = executeRule(graph, rule, () => inputs);
    rules.push({ id: ruleRef, kind: rule.kind, ...outcome });
    if (rule.kind !== 'breach' || outcome.value !== true) continue;
    const refs = Object.values(rule.bindings).flatMap((binding) =>
      'ref' in binding ? [binding.ref] : [],
    );
    if (
      explicit.length > 0 ||
      refs.some((ref) => matchesRuleBinding(graph, step.entityId, ref))
    ) {
      triggeredRuleIds.push(ruleRef);
      for (const ref of refs) triggeredRefs.add(ref);
    }
  }
  const isEscalation = (edge: RelationshipAST) =>
    isBranch(edge) && edge.flowKind === 'escalation';
  const flowKind =
    explicit.some(isEscalation) ||
    [...triggeredRefs].some((ref) => graph.incoming(ref).some(isEscalation))
      ? 'escalation'
      : explicit.length || triggeredRuleIds.length
        ? 'breach_compensation'
        : 'primary';
  return { flowKind, triggeredRuleIds, rules };
}
