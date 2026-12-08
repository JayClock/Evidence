import type {
  AttributeAST,
  AttributeSource,
} from '@evidence-poc/evidence-schema';
import type { DomainGraph } from '@evidence-poc/evidence-model-core';
/** Why an attribute is or is not part of the request body. */
export type DeliveryFieldReason =
  | 'caller'
  | 'derived'
  | 'service-time'
  | 'service-id'
  | 'service-value';

/** One attribute as the contract describes it. */
export interface DeliveryField {
  name: string;
  label: string;
  valueType: string;
  required: boolean;
  reason: DeliveryFieldReason;
  meaning: string;
  /** Operation and output that supply a service-owned field. */
  capability?: Omit<
    Extract<AttributeSource, { kind: 'capability-output' }>,
    'kind'
  >;
  /** Rule that produces the value, for a derived field. */
  ruleRef?: string;
  ruleExpression?: string;
}

/** Shared by contract generation and the live inspector; no filesystem dependencies. */
export const fieldFor = (
  attribute: AttributeAST,
  graph: DomainGraph,
  entityRef: string,
): DeliveryField => {
  const rule =
    graph.derivationRule(entityRef, attribute.name) ??
    graph
      .rules()
      .find(
        (rule) =>
          rule.kind === 'derivation' &&
          rule.target?.entityRef === entityRef &&
          rule.target.attribute === attribute.name,
      );
  const field: DeliveryField = {
    name: attribute.name,
    label: attribute.label,
    valueType: attribute.valueType ?? 'string',
    required: attribute.required === true,
    reason: 'caller',
    meaning: attribute.meaning,
  };
  if (rule !== undefined || attribute.derivedByRuleRef !== undefined)
    return {
      ...field,
      reason: 'derived',
      ruleRef: rule?.id ?? attribute.derivedByRuleRef,
      ...(rule === undefined ? {} : { ruleExpression: rule.expression }),
    };
  if (attribute.source?.kind === 'capability-output') {
    const { roleRef, operation, output } = attribute.source;
    return {
      ...field,
      reason: 'service-value',
      capability: { roleRef, operation, output },
    };
  }
  if (
    attribute.name === 'id' &&
    attribute.valueType === 'id' &&
    attribute.source === undefined
  )
    return { ...field, reason: 'service-id', required: true };
  if (
    attribute.source?.kind === 'domain-source' ||
    (graph.getEntity(entityRef)?.category === 'participant' &&
      attribute.source?.kind !== 'request-input')
  )
    return { ...field, reason: 'service-value' };
  return attribute.timeRole !== undefined
    ? { ...field, reason: 'service-time' }
    : field;
};
