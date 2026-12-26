import {
  isContractContext,
  type DomainModelDocument,
  type EntityAST,
} from '@evidence/schema';
import { isDomainParticipant, isStoryWorkObject } from '@evidence/model-core';
import { assertEntityPlacement, fail } from './guards.js';
import { assertRelationshipValid } from './relationshipGuards.js';

/** Check the proposed owners and their existing relationships before applying any edits. */
export function assertEntityEdits(
  document: DomainModelDocument,
  edits: readonly EntityAST[],
): void {
  if (!edits.length) return;
  const replacements = new Map(edits.map((entity) => [entity.id, entity]));
  const preview = {
    ...document,
    entities: document.entities.map(
      (entity) => replacements.get(entity.id) ?? entity,
    ),
  };
  const entityMap = new Map(
    preview.entities.map((entity) => [entity.id, entity]),
  );
  const isEdited = (ref: string | undefined) =>
    ref !== undefined && replacements.has(ref);
  const affectedContracts = new Set(
    preview.entities
      .filter(isContractContext)
      .filter(
        (context) => isEdited(context.id) || context.rootRefs?.some(isEdited),
      )
      .map(({ id }) => id),
  );
  const affected = new Set(replacements.keys());
  for (const entity of preview.entities) {
    const owner = entity.category === 'context' ? undefined : entity.contextRef;
    const changedBinding =
      entity.category === 'evidence' &&
      entity.responsibleRoleRef !== undefined &&
      owner !== undefined &&
      affectedContracts.has(owner);
    if (
      isEdited(entity.id) ||
      isEdited(owner) ||
      (entity.category === 'participant' && entity.roleRefs?.some(isEdited)) ||
      (entity.category === 'evidence' &&
        (isEdited(entity.responsibleRoleRef) ||
          entity.roleRefs?.some(isEdited) ||
          entity.callbackRoleRefs?.some(isEdited) ||
          changedBinding))
    ) {
      assertEntityPlacement(preview, entity);
      affected.add(entity.id);
    }
  }
  for (const edge of preview.relationships) {
    if (affected.has(edge.sourceRef) || affected.has(edge.targetRef))
      assertRelationshipValid(preview, edge);
  }
  for (const story of preview.stories) {
    for (const fixture of story.fixtures ?? []) {
      const ref = fixture.workObjectRef;
      if (
        affected.has(ref) &&
        !isDomainParticipant(entityMap.get(ref), entityMap)
      )
        fail(
          'entity.referenced',
          `entity '${ref}' must remain a participant owned by a Domain Context for story fixture '${story.id}#${fixture.id}'.`,
        );
    }
    for (const step of story.steps) {
      const ref = step.workObjectRef;
      if (affected.has(ref) && !isStoryWorkObject(entityMap.get(ref)))
        fail(
          'entity.referenced',
          `entity '${ref}' must remain a valid work object for story step '${story.id}#${step.id}'.`,
        );
    }
  }
}
