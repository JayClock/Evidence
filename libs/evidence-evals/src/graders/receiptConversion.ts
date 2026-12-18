import {
  createDomainGraph,
  executeRule,
  extractRuleAttributeAccesses,
  resolveRuleBindings,
} from '@evidence/model-core';
import {
  findAttribute,
  isEvidenceEntity,
  type DomainModelDocument,
} from '@evidence/schema';
import type { CaseChecks } from './caseChecks.js';

/** OC02 accepts either the original amount or its reference on the statement. */
export function receiptConversionIssues(
  document: DomainModelDocument,
  expected: NonNullable<CaseChecks['evidenceTrace']>,
): string[] {
  const find = (key: string) => document.entities.find((e) => e.key === key);
  const gateway = find(expected.roleKey);
  const receipt = find(expected.supportingKey);
  const statement = find(expected.anchorKey);
  if (
    gateway?.category !== 'role' ||
    gateway.kind !== 'third_party' ||
    !isEvidenceEntity(receipt) ||
    !isEvidenceEntity(statement)
  )
    return ['missing gateway, receipt or reconciliation statement'];

  const output = gateway.capabilities
    ?.find((op) => op.name === 'read_receipt')
    ?.outputs?.find((field) => field.name === expected.supportingField);
  const amount = findAttribute(receipt, expected.supportingField);
  const source = amount?.source;
  if (
    output?.valueType !== 'int' ||
    amount?.valueType !== 'int' ||
    source?.kind !== 'capability-output' ||
    source.roleRef !== gateway.id ||
    source.operation !== 'read_receipt' ||
    source.output !== output.name
  )
    return ['receipt amount must come from the integer read_receipt output'];

  const yuan = findAttribute(statement, expected.referenceField);
  const cents = findAttribute(statement, expected.derivedField);
  if (
    ![yuan, cents].every(
      (field) => field?.valueType === 'int' && field.required && field.keyData,
    )
  )
    return ['statement amounts must be required integer key data'];
  if (
    yuan?.source?.kind !== 'reference' ||
    yuan.source.entityRef !== receipt.id ||
    yuan.source.attribute !== amount.name
  )
    return ['statement must reference the receipt amount'];
  const rule = document.rules.find((r) => r.id === cents?.derivedByRuleRef);
  if (
    rule?.kind !== 'derivation' ||
    rule.resultType !== 'int' ||
    rule.target?.entityRef !== statement.id ||
    rule.target.attribute !== expected.derivedField
  )
    return ['expected a derivation for the anchor field in cents'];

  const { accesses, errors } = extractRuleAttributeAccesses(rule);
  if (
    errors.length ||
    !accesses.length ||
    !accesses.every(
      ({ entityRef, attribute }) =>
        (entityRef === receipt.id && attribute === amount.name) ||
        (entityRef === statement.id && attribute === yuan.name),
    )
  )
    return ['cent conversion must use the received amount'];

  const graph = createDomainGraph(document);
  for (const value of [0, 1, 37, 12345]) {
    const facts = [
      { entityRef: receipt.id, values: { [amount.name]: value } },
      { entityRef: statement.id, values: { [yuan.name]: value } },
    ];
    const result = executeRule(graph, rule, () =>
      resolveRuleBindings(graph, rule, facts, '2026-01-01T00:00:00Z'),
    );
    if (result.value !== value * 100)
      return ['expected 100 cents per received yuan'];
  }
  return [];
}
