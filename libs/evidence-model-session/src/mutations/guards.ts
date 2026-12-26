import {
  EntityIdSchema,
  equalJsonData,
  EntityKeySchema,
  type AttributeAST,
  type ContextEntityAST,
  type DomainModelDocument,
  type EntityAST,
  isContextEntity,
  isDomainId,
  isPartyRole,
  type RoleEntityAST,
} from '@evidence/schema';
import type { ToolFailureTarget } from '../toolRecovery.js';
import { entityPlacementIssues } from '@evidence/model-core';

import {
  ModelMutationError,
  type MutationErrorCode,
  type MutationIssueLocation,
} from './errors.js';

export function fail(
  code: MutationErrorCode,
  message: string,
  details: readonly string[] = [],
  location?: MutationIssueLocation | ToolFailureTarget,
): never {
  throw new ModelMutationError(code, message, details, location);
}

// A former input becomes an output assertion without discarding its observed value.
export function preserveComputedSample(
  draft: DomainModelDocument,
  entityId: string,
  name: string,
) {
  for (const story of draft.stories) {
    for (const step of story.steps) {
      if (step.workObjectRef !== entityId || !Object.hasOwn(step.values, name))
        continue;
      const path = `$.${name}`;
      if (
        step.expect &&
        Object.hasOwn(step.expect, path) &&
        !equalJsonData(step.expect[path], step.values[name])
      )
        fail(
          'attribute.source',
          `故事「${story.title}」的 ${name} 样本与预期值冲突，请先核对。`,
        );
      (step.expect ??= {})[path] = step.values[name];
      delete step.values[name];
    }
  }
}

export const assertId = (id: string): void => {
  if (!isDomainId(id)) {
    fail('id.invalid', `'${id}' does not match the FM identifier grammar.`);
  }
};

export const modelIds = (document: DomainModelDocument): Set<string> =>
  new Set(
    [
      document.entities,
      document.relationships,
      document.rules,
      document.stories,
      document.readStories,
      document.domainStories ?? [],
      document.journeys,
      document.assumptions ?? [],
      document.disputes ?? [],
    ].flatMap((items) => items.map(({ id }) => id)),
  );

export const assertUniqueId = (
  document: DomainModelDocument,
  id: string,
): void => {
  const taken =
    document.entities.some((entity) => entity.id === id) ||
    document.relationships.some((relationship) => relationship.id === id) ||
    document.rules.some((rule) => rule.id === id) ||
    document.stories.some((story) => story.id === id);

  if (taken) {
    fail('id.duplicate', `id '${id}' is already used by another model source.`);
  }
};

export const requireEntity = (
  document: DomainModelDocument,
  entityId: string,
): EntityAST => {
  const entity = document.entities.find((item) => item.id === entityId);

  return (
    entity ??
    fail('entity.notFound', `unknown entity '${entityId}'.`, [], {
      kind: 'entity',
      reference: entityId,
    })
  );
};

export const requireContext = (
  document: DomainModelDocument,
  contextId: string,
): ContextEntityAST => {
  const context = requireEntity(document, contextId);

  return isContextEntity(context)
    ? context
    : fail('context.notFound', `'${contextId}' is not a Context.`);
};

export const requireContractContext = (
  document: DomainModelDocument,
  contextId: string,
): ContextEntityAST => {
  const context = requireContext(document, contextId);

  return context.kind === 'contract'
    ? context
    : fail('context.notContract', `'${contextId}' is not a Contract Context.`);
};

export const requirePartyRole = (
  document: DomainModelDocument,
  roleId: string,
): RoleEntityAST => {
  const role = requireEntity(document, roleId);

  return isPartyRole(role)
    ? role
    : fail('role.notParty', `'${roleId}' must be a Party Role.`);
};

export const requireAttribute = (
  entity: EntityAST,
  attributeName: string,
): AttributeAST => {
  const attribute = entity.attributes?.find(
    (candidate) => candidate.name === attributeName,
  );

  return (
    attribute ??
    fail(
      'attribute.notFound',
      `entity '${entity.id}' has no attribute '${attributeName}'.`,
    )
  );
};

/** Category-specific guards that keep an inserted object well formed. */
export const assertEntityInsertable = (
  document: DomainModelDocument,
  entity: EntityAST,
): void => {
  if (!EntityIdSchema.safeParse(entity.id).success)
    fail('id.invalid', `'${entity.id}' must be a lowercase UUID.`);
  EntityKeySchema.parse(entity.key);
  assertUniqueId(document, entity.id);
  if (document.entities.some(({ key }) => key === entity.key))
    fail('key.duplicate', `entity key '${entity.key}' is already used.`);
  assertEntityPlacement(document, entity);
};

export const assertEntityPlacement = (
  document: DomainModelDocument,
  entity: EntityAST,
): void => {
  const [issue] = entityPlacementIssues(document, entity);
  if (!issue) return;
  const candidates =
    entity.category === 'evidence' && issue.path[0] === 'responsibleRoleRef'
      ? document.entities
          .filter(
            (role) =>
              isPartyRole(role) &&
              role.contextRef === entity.contextRef &&
              !entityPlacementIssues(document, {
                ...entity,
                responsibleRoleRef: role.id,
              }).some(({ path }) => path[0] === 'responsibleRoleRef'),
          )
          .map(({ key }) => key)
      : undefined;
  fail(issue.code, issue.message, [], {
    objectRef: entity.key,
    contextRef: 'contextRef' in entity ? entity.contextRef : undefined,
    field: issue.path,
    candidates,
  });
};
