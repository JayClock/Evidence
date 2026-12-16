import {
  ownerContextOf,
  isContextEntity,
  timeAttributeOf,
  canonicalTimeAttributeName,
  evidenceTimeRolesOf,
  type DomainModelDocument,
  type EntityAST,
  type RuleAST,
} from '@evidence/schema';

import { createRuleMutator } from './ruleMutations.js';
import { fail, requireAttribute, requireEntity } from './guards.js';
export interface BindDerivedRuleInput {
  entityRef: string;
  attribute: string;
  rule: Omit<
    Extract<RuleAST, { kind: 'derivation' }>,
    'type' | 'kind' | 'contextRef' | 'target'
  >;
}

export const bindDerivedRuleMutator = (
  draft: DomainModelDocument,
  input: BindDerivedRuleInput,
): RuleAST => {
  const entity = requireEntity(draft, input.entityRef);
  const attribute = requireAttribute(entity, input.attribute);

  if (attribute.derivedByRuleRef !== undefined) {
    fail(
      'derivation.alreadyBound',
      `'${entity.id}.${attribute.name}' is already derived by '${attribute.derivedByRuleRef}'.`,
    );
  }

  const contextRef = isContextEntity(entity)
    ? undefined
    : ownerContextOf(entity);

  if (contextRef === undefined) {
    fail(
      'rule.context',
      `entity '${entity.id}' has no Context, so it cannot own a derivation rule.`,
    );
  }

  const rule: RuleAST = {
    ...input.rule,
    type: 'rule',
    kind: 'derivation',
    contextRef,
    target: { entityRef: entity.id, attribute: attribute.name },
  };
  return createRuleMutator(draft, rule);
};

/** Attributes whose business time a modeled moment must declare. */
export const assertMandatoryTime = (
  moment: 'request' | 'confirmation',
  entity: Pick<EntityAST, 'id' | 'attributes'>,
): void => {
  const kind =
    moment === 'request' ? 'fulfillment_request' : 'fulfillment_confirmation';
  for (const role of evidenceTimeRolesOf({ kind })) {
    const attribute = timeAttributeOf(entity, role);
    const name = canonicalTimeAttributeName(kind, role);
    if (attribute === undefined || attribute.name !== name) {
      fail(
        'attribute.time.missing',
        `${moment} '${entity.id}' requires business time role '${role}' on '${name}'.`,
      );
    }

    if (
      attribute.valueType !== 'timestamp' ||
      attribute.required !== true ||
      attribute.keyData !== true
    ) {
      fail(
        'attribute.time.missing',
        `${moment} '${entity.id}' attribute '${attribute.name}' must be a required keyData timestamp.`,
      );
    }
  }
};
