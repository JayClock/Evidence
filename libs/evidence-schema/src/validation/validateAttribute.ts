import type { RefinementCtx } from 'zod';
import {
  canonicalTimeAttributeName,
  canonicalTimeRoleForName,
  type EntityAST,
  type TimeRole,
} from '../model/entity.js';
import { addIssue, type ModelIndex, type Path } from './modelIndex.js';

export const validateAttributes = (
  entity: EntityAST,
  position: number,
  index: ModelIndex,
  ctx: RefinementCtx,
): void => {
  const seen = new Set<string>();
  const timeRoles = new Set<TimeRole>();
  for (const [attributeIndex, attribute] of (
    entity.attributes ?? []
  ).entries()) {
    const path = ['entities', position, 'attributes', attributeIndex] as Path;
    if (seen.has(attribute.name)) {
      addIssue(
        ctx,
        'attribute.duplicate',
        [...path, 'name'],
        `duplicate attribute name '${attribute.name}'.`,
        entity.id,
      );
    }
    seen.add(attribute.name);

    const expectedRole =
      entity.category === 'evidence'
        ? canonicalTimeRoleForName(entity.kind, attribute.name)
        : undefined;
    if (expectedRole !== undefined && attribute.timeRole !== expectedRole) {
      addIssue(
        ctx,
        'attribute.shape',
        [...path, 'timeRole'],
        `${entity.kind} attribute '${attribute.name}' must declare timeRole '${expectedRole}'.`,
        entity.id,
      );
    }
    if (attribute.timeRole !== undefined) {
      const expectedName =
        entity.category === 'evidence'
          ? canonicalTimeAttributeName(entity.kind, attribute.timeRole)
          : undefined;
      if (expectedName === undefined || timeRoles.has(attribute.timeRole)) {
        addIssue(
          ctx,
          'attribute.shape',
          [...path, 'timeRole'],
          'Business time roles must be unique and match the Evidence time shape.',
          entity.id,
        );
      }
      if (expectedName !== undefined && attribute.name !== expectedName) {
        addIssue(
          ctx,
          'attribute.time.nonCanonicalName',
          [...path, 'name'],
          `${entity.kind} timeRole '${attribute.timeRole}' must be named '${expectedName}'.`,
          entity.id,
        );
      }
      timeRoles.add(attribute.timeRole);
      if (
        attribute.valueType !== 'timestamp' ||
        attribute.required !== true ||
        attribute.keyData !== true
      ) {
        addIssue(
          ctx,
          'attribute.time.notKeyTimestamp',
          path,
          `attribute '${attribute.name}' must be a required keyData timestamp.`,
          entity.id,
        );
      }
    }

    if (
      attribute.derivedByRuleRef !== undefined &&
      !index.rules.has(attribute.derivedByRuleRef)
    ) {
      addIssue(
        ctx,
        'attribute.derivedByRuleRef.unresolved',
        [...path, 'derivedByRuleRef'],
        `unknown derivedByRuleRef '${attribute.derivedByRuleRef}'.`,
        entity.id,
      );
    }
  }
};
