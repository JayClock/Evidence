import { uniqueId } from './uniqueId.js';
import type { z } from 'zod';
import type { FieldSourceDecisionSchema } from './batchEntities.js';
import {
  analyzeCelExpression,
  bindingsForAliases,
  collectCelCandidates,
} from '@evidence/cel';
import {
  findAttribute,
  isCapabilityRole,
  isEvidenceEntity,
  type AttributeAST,
  type DomainModelDocument,
  equalJsonData,
} from '@evidence/schema';
import {
  validateAttributeSource,
  createDomainGraph,
  analyzeTraceability,
} from '@evidence/model-core';

import { bindDerivedRuleMutator } from './derivationMutations.js';
import { addAttributeMutator } from './attributeMutations.js';
import { requireEntity, requireAttribute, fail, modelIds } from './guards.js';
import { deleteRuleMutator, updateRuleMutator } from './ruleMutations.js';
import type { OperatorResult } from './operators.js';
import { resolveEntityInDraft } from './resolveRef.js';

type FieldSourceDecision = z.output<typeof FieldSourceDecisionSchema>;

export function fieldFromCapabilityOutput(
  draft: DomainModelDocument,
  attribute: string,
  decision: FieldSourceDecision,
): AttributeAST | undefined {
  if (decision.kind !== 'direct' || !decision.createFromOutput) return;
  const { source } = decision;
  if (source.kind !== 'capability-output')
    return fail('attribute.source', '只有能力输出能提供新字段的契约。');
  const role = resolveEntityInDraft(draft, source.roleRef);
  const output =
    isCapabilityRole(role) &&
    role.capabilities
      ?.find((operation) => operation.name === source.operation)
      ?.outputs.find(({ name }) => name === source.output);
  if (!output) return fail('attribute.source', '找不到指定的能力操作输出。');
  return { ...output, name: attribute };
}

export function bindKeyDataSourceMutator(
  draft: DomainModelDocument,
  {
    evidenceRef,
    attribute,
    decision,
  }: {
    evidenceRef: string;
    attribute: string;
    decision: FieldSourceDecision;
  },
): OperatorResult {
  const evidence = requireEntity(draft, evidenceRef);
  if (!isEvidenceEntity(evidence))
    throw new Error('请选择凭证上的关键数据项。');
  const existing = findAttribute(evidence, attribute);
  const field =
    existing ??
    fieldFromCapabilityOutput(draft, attribute, decision) ??
    requireAttribute(evidence, attribute);
  if (decision.kind === 'direct') {
    const entities = new Map(
      draft.entities.map((entity) => [entity.id, entity]),
    );
    // Validate the replacement before removing any existing derivation rule.
    const issue = validateAttributeSource(
      evidence,
      {
        name: field.name,
        valueType: field.valueType,
        source: decision.source,
      },
      entities,
      draft.relationships,
    );
    if (issue !== null)
      fail('attribute.source', `${evidence.id}#${field.name}: ${issue.reason}`);
    if (!existing) addAttributeMutator(draft, evidenceRef, field);
  }

  if (decision.kind === 'unknown' || decision.kind === 'direct') {
    if (field.derivedByRuleRef !== undefined)
      deleteRuleMutator(draft, field.derivedByRuleRef, { cascade: true });
    field.keyData = true;
    if (decision.kind === 'direct') {
      if (!equalJsonData(field.source, decision.source))
        field.source = decision.source;
    } else delete field.source;
    return { createdIds: [] };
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
  // In-progress models may already owe other source decisions. Reject only errors this edit introduces.
  const existingErrors = new Set(analyzeTraceability(draft).errors);
  const createdIds: string[] = [];
  const bindRule = (
    input: Parameters<typeof bindDerivedRuleMutator>[1]['rule'],
  ) => {
    if (rule) deleteRuleMutator(draft, rule.id, { cascade: true });
    createdIds.push(
      bindDerivedRuleMutator(draft, {
        entityRef: evidenceRef,
        attribute,
        rule: input,
      }).id,
    );
  };
  field.keyData = true;
  if (decision.kind === 'derived') {
    const { id, ...metadata } = decision.rule;
    if (rule?.id === id) updateRuleMutator(draft, id, metadata);
    else bindRule(decision.rule);
  } else {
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
    if (rule)
      updateRuleMutator(draft, rule.id, { expression: decision.expression });
    else
      bindRule({
        id: uniqueId(`rule.${evidence.key}`, attribute, modelIds(draft)),
        label: `${field.label}计算`,
        description: field.meaning,
        expression: decision.expression,
        bindings: bindingsForAliases(candidates, analysis.identifiers),
        resultType: field.valueType,
      });
  }
  const errors = analyzeTraceability(draft).errors.filter(
    (error) => !existingErrors.has(error),
  );
  if (errors.length)
    fail('derivation.lineage', '派生公式未通过字段来源校验。', errors);
  return { createdIds };
}
