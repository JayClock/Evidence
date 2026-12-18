import {
  contractSourceIssue,
  storyCapabilitySource,
  type AttributeAST,
  type AttributeSource,
  type ChannelSubjectInput,
} from '@evidence/schema';
import type { DomainGraph } from '@evidence/model-core';
import type { RouteAddress } from './routeAddressing.js';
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
  keyData?: boolean;
  timeRole?: AttributeAST['timeRole'];
  /** Operation and output that supply a service-owned field. */
  capability?: Omit<
    Extract<AttributeSource, { kind: 'capability-output' }>,
    'kind'
  >;
  /** Rule that produces the value, for a derived field. */
  ruleRef?: string;
  ruleExpression?: string;
}

export function subjectField(
  { name, targetRef, cardinality }: ChannelSubjectInput,
  graph: DomainGraph,
): DeliveryField {
  const label = graph.getEntity(targetRef)?.label ?? targetRef;
  return {
    name,
    label,
    valueType: cardinality.max === 1 ? 'id' : 'list',
    required: cardinality.min > 0,
    reason: 'caller',
    meaning: `${label}的实例 ID`,
  };
}

/** Shared by contract generation and the live inspector; no filesystem dependencies. */
export const fieldFor = (
  attribute: AttributeAST,
  graph: DomainGraph,
  entityRef: string,
  route?: Pick<RouteAddress, 'purpose'>,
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
    ...(attribute.keyData && { keyData: true }),
    ...(attribute.timeRole && { timeRole: attribute.timeRole }),
  };
  if (rule !== undefined || attribute.derivedByRuleRef !== undefined)
    return {
      ...field,
      reason: 'derived',
      ruleRef: rule?.id ?? attribute.derivedByRuleRef,
      ...(rule === undefined ? {} : { ruleExpression: rule.expression }),
    };
  const source = attribute.source;
  const owner = graph.getEntity(entityRef);
  const capability = storyCapabilitySource(owner, attribute, graph);
  if (capability) {
    const { roleRef, operation, output } = capability;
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
  const suppliedOnCreate =
    owner?.category === 'participant' &&
    route?.purpose === 'create' &&
    attribute.name !== 'id' &&
    source === undefined &&
    !!owner?.roleRefs?.length;
  const provider =
    source?.kind === 'reference'
      ? graph.getEntity(source.entityRef)
      : undefined;
  const inherited =
    provider !== undefined &&
    provider.id !== entityRef &&
    (provider.category === 'participant' || provider.category === 'evidence') &&
    (!owner ||
      contractSourceIssue(owner, source, {
        get: (id) => graph.getEntity(id),
      }) === null);
  if (
    inherited ||
    (owner?.category === 'participant' &&
      ((attribute.immutable && !suppliedOnCreate) ||
        (!owner.roleRefs?.length && source?.kind !== 'fact')))
  )
    return { ...field, reason: 'service-value' };
  return attribute.timeRole === 'start' || attribute.timeRole === 'occurrence'
    ? { ...field, reason: 'service-time' }
    : field;
};
