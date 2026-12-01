import {
  analyzeCelExpression,
  bindingsForAliases,
  collectCelCandidates,
} from '@evidence-poc/evidence-cel';
import { uniqueId } from '@evidence-poc/evidence-ingestion';
import {
  isEvidenceEntity,
  isFulfillmentRequest,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import { createDomainGraph } from '../model/graph.js';
import { analyzeTraceability } from '../validation/traceability.js';
import { bindKeyDataSourceMutator } from './evidenceGrowth.js';
import { requireEntity, requireAttribute, fail } from './guards.js';
import { updateRuleMutator } from './ruleMutations.js';

export type FieldSourceChoice =
  | { kind: 'request-input' }
  | { kind: 'derived'; expression: string };

/** Change one field's provenance without replacing the identity or metadata of an existing formula. */
export function setFieldSourceMutator(
  draft: DomainModelDocument,
  evidenceRef: string,
  attribute: string,
  source: FieldSourceChoice,
) {
  const evidence = requireEntity(draft, evidenceRef);
  const field = requireAttribute(evidence, attribute);
  if (!isEvidenceEntity(evidence) || !field.keyData)
    throw new Error('请选择凭证上的关键数据项。');
  const graph = createDomainGraph(draft);
  const rule = graph.derivationRule(evidenceRef, attribute);
  if (
    field.derivedByRuleRef &&
    (rule?.kind !== 'derivation' ||
      rule.target?.entityRef !== evidenceRef ||
      rule.target.attribute !== attribute)
  )
    throw new Error('已有派生规则与当前字段不匹配，请先核对来源。');
  if (source.kind === 'request-input') {
    if (!isFulfillmentRequest(evidence))
      throw new Error('只有履约请求上的字段可以设为入参。');
    bindKeyDataSourceMutator(draft, {
      evidenceRef,
      attribute,
      decision: { kind: 'direct', source },
    });
    return;
  }
  if (!evidence.contextRef || !field.valueType)
    throw new Error('派生字段需要已声明的上下文和数据类型。');
  const candidates = collectCelCandidates({
    graph,
    entityRef: evidenceRef,
    ruleId: rule?.id,
  });
  const analysis = analyzeCelExpression({
    expression: source.expression,
    candidates,
  });
  if (!analysis.ok)
    throw new Error(analysis.diagnostics.map((d) => d.message).join('、'));
  // In-progress models may already owe other source decisions. Reject only errors this edit introduces.
  const existingErrors = new Set(analyzeTraceability(draft).errors);
  if (rule) {
    updateRuleMutator(draft, rule.id, { expression: source.expression });
  } else {
    const taken = new Set(
      [
        ...draft.entities,
        ...draft.relationships,
        ...draft.rules,
        ...draft.stories,
      ].map((item) => item.id),
    );
    bindKeyDataSourceMutator(draft, {
      evidenceRef,
      attribute,
      decision: {
        kind: 'derived',
        rule: {
          id: uniqueId(`rule.${evidenceRef}`, attribute, taken),
          label: `${field.label}计算`,
          description: field.meaning,
          expression: source.expression,
          bindings: bindingsForAliases(candidates, analysis.identifiers),
          resultType: field.valueType,
        },
      },
    });
  }
  const errors = analyzeTraceability(draft).errors.filter(
    (error) => !existingErrors.has(error),
  );
  if (errors.length)
    fail('derivation.lineage', '派生公式未通过字段来源校验。', errors);
}
