import type {
  DomainModelDocument,
  EntityAST,
} from '@evidence-poc/evidence-schema';
import { assertEntityPlacement } from './guards.js';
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
  const affected = new Set(replacements.keys());
  for (const entity of preview.entities) {
    const owner =
      entity.category === 'context'
        ? entity.parentContextRef
        : entity.contextRef;
    if (
      replacements.has(entity.id) ||
      (entity.category === 'evidence' &&
        entity.anchorRef !== undefined &&
        replacements.has(entity.anchorRef)) ||
      (owner !== undefined && replacements.has(owner))
    ) {
      assertEntityPlacement(preview, entity);
      affected.add(entity.id);
    }
  }
  for (const edge of preview.relationships) {
    if (affected.has(edge.sourceRef) || affected.has(edge.targetRef))
      assertRelationshipValid(preview, edge);
  }
}
