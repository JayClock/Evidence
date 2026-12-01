import {
  analyzeCelExpression,
  bindingsForAliases,
  collectCelCandidates,
} from '@evidence-poc/evidence-cel';
import { uniqueId } from '@evidence-poc/evidence-ingestion';
import {
  isEvidenceEntity,
  isFulfillmentRequest,
  type BindKeyDataSourceInput,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import { createDomainGraph } from '../model/graph.js';
import { analyzeTraceability } from '../validation/traceability.js';
import { bindDerivedRuleMutator } from './derivationMutations.js';
import { requireEntity, requireAttribute, fail, modelIds } from './guards.js';
import { deleteRuleMutator, updateRuleMutator } from './ruleMutations.js';
import type { OperatorResult } from './operators.js';

export type FieldSourceChoice =
  | { kind: 'request-input' }
  | { kind: 'derived'; expression: string };

export function bindKeyDataSourceMutator(
  draft: DomainModelDocument,
  { evidenceRef, attribute, decision }: BindKeyDataSourceInput,
): OperatorResult {
  const evidence = requireEntity(draft, evidenceRef);
  const field = requireAttribute(evidence, attribute);
  if (!isEvidenceEntity(evidence))
    throw new Error('请选择凭证上的关键数据项。');
  if (
    decision.kind === 'direct' &&
    decision.source.kind === 'request-input' &&
    !isFulfillmentRequest(evidence)
  )
    throw new Error('只有履约请求上的字段可以设为入参。');

  if (decision.kind !== 'expression') {
    if (field.derivedByRuleRef !== undefined)
      deleteRuleMutator(draft, field.derivedByRuleRef, { cascade: true });
    field.keyData = true;
    if (decision.kind === 'direct') field.source = decision.source;
    else delete field.source;
    const created =
      decision.kind === 'derived'
        ? bindDerivedRuleMutator(draft, {
            entityRef: evidenceRef,
            attribute,
            rule: decision.rule,
          })
        : undefined;
    return { createdIds: created ? [created.id] : [] };
  }

  // A concise formula keeps the identity, bindings and metadata of a saved rule.
  const graph = createDomainGraph(draft);
  const rule = graph.derivationRule(evidenceRef, attribute);
  if (
    field.derivedByRuleRef &&
    (rule?.kind !== 'derivation' ||
      rule.target?.entityRef !== evidenceRef ||
      rule.target.attribute !== attribute)
  )
    throw new Error('已有派生规则与当前字段不匹配，请先核对来源。');
  if (!evidence.contextRef || !field.valueType)
    throw new Error('派生字段需要已声明的上下文和数据类型。');
  const candidates = collectCelCandidates({
    graph,
    entityRef: evidenceRef,
    ruleId: rule?.id,
  });
  const analysis = analyzeCelExpression({
    expression: decision.expression,
    candidates,
  });
  if (!analysis.ok)
    throw new Error(analysis.diagnostics.map((d) => d.message).join('、'));
  // In-progress models may already owe other source decisions. Reject only errors this edit introduces.
  const existingErrors = new Set(analyzeTraceability(draft).errors);
  const createdIds: string[] = [];
  field.keyData = true;
  if (rule) {
    updateRuleMutator(draft, rule.id, { expression: decision.expression });
  } else {
    const created = bindDerivedRuleMutator(draft, {
      entityRef: evidenceRef,
      attribute,
      rule: {
        id: uniqueId(`rule.${evidenceRef}`, attribute, modelIds(draft)),
        label: `${field.label}计算`,
        description: field.meaning,
        expression: decision.expression,
        bindings: bindingsForAliases(candidates, analysis.identifiers),
        resultType: field.valueType,
      },
    });
    createdIds.push(created.id);
  }
  const errors = analyzeTraceability(draft).errors.filter(
    (error) => !existingErrors.has(error),
  );
  if (errors.length)
    fail('derivation.lineage', '派生公式未通过字段来源校验。', errors);
  return { createdIds };
}

export function setFieldSourceMutator(
  draft: DomainModelDocument,
  evidenceRef: string,
  attribute: string,
  source: FieldSourceChoice,
) {
  return bindKeyDataSourceMutator(draft, {
    evidenceRef,
    attribute,
    decision:
      source.kind === 'derived'
        ? { kind: 'expression', expression: source.expression }
        : { kind: 'direct', source },
  });
}
