import {
  isAttributeSourceReference,
  validateAttributeSource,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import type { ModelAdvisory } from '../validation/lintRules.js';

const pathOf = (ref: string, attribute: string) => `${ref}#${attribute}`;

/** Unverified source declarations must not resolve lineage. */
export const inspectAttributeSources = (
  model: DomainModelDocument,
): ReadonlyMap<string, ModelAdvisory> => {
  const entities = new Map(model.entities.map((entity) => [entity.id, entity]));
  const warnings = new Map<string, ModelAdvisory>();
  const links = new Map<string, { entityId: string; providerPath: string }>();
  const warn = (path: string, entityId: string, reason: string) => {
    warnings.set(path, {
      code: 'ATTRIBUTE_SOURCE_UNVERIFIED',
      entityId,
      message: `${path}: ${reason}`,
    });
  };

  for (const entity of model.entities) {
    for (const attribute of entity.attributes ?? []) {
      const source = attribute.source;
      // Syntax errors are reported by document validation, not lineage analysis.
      if (source === null || typeof source !== 'object') continue;
      const path = pathOf(entity.id, attribute.name);
      const issue = validateAttributeSource(
        entity,
        attribute,
        entities,
        model.relationships,
      );
      if (issue !== null) warn(path, entity.id, issue.reason);
      else if (isAttributeSourceReference(source)) {
        links.set(path, {
          entityId: entity.id,
          providerPath: pathOf(source.entityRef, source.attribute),
        });
      }
    }
  }

  const checked = new Set<string>();
  for (const path of links.keys()) {
    const chain = new Set<string>();
    let cursor = path;
    while (links.has(cursor) && !checked.has(cursor) && !chain.has(cursor)) {
      chain.add(cursor);
      cursor = links.get(cursor)!.providerPath;
    }
    const reason = chain.has(cursor)
      ? `Source chain reaches a cycle at '${cursor}'.`
      : warnings.has(cursor)
        ? `Source chain reaches an unverified declaration at '${cursor}'.`
        : undefined;
    for (const member of chain) {
      checked.add(member);
      if (reason !== undefined)
        warn(member, links.get(member)!.entityId, reason);
    }
  }
  return warnings;
};
