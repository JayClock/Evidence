import {
  isAttributeSourceReference,
  validateAttributeSource,
  type DomainModelDocument,
  type RelationshipAST,
} from '@evidence/schema';
import type { ModelAdvisory } from '../validation/lintRules.js';

const pathOf = (ref: string, attribute: string) => `${ref}#${attribute}`;

/** Unverified source declarations must not resolve lineage. */
export const inspectAttributeSources = (model: DomainModelDocument) => {
  const entities = new Map(model.entities.map((entity) => [entity.id, entity]));
  let outgoing: Map<string, RelationshipAST[]> | undefined;
  const outgoingOf = (ref: string) =>
    (outgoing ??= Map.groupBy(
      model.relationships,
      ({ sourceRef }) => sourceRef,
    )).get(ref) ?? [];
  const warnings = new Map<string, ModelAdvisory>();
  const links = new Map<string, { entityId: string; provider: string }>();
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
      const outgoing =
        source.kind === 'capability-output' ? outgoingOf(entity.id) : undefined;
      const issue = validateAttributeSource(
        entity,
        attribute,
        entities,
        outgoing,
      );
      if (issue !== null) warn(path, entity.id, issue.reason);
      else if (isAttributeSourceReference(source)) {
        links.set(path, {
          entityId: entity.id,
          provider: pathOf(source.entityRef, source.attribute),
        });
      }
    }
  }

  const checked = new Set<string>();
  for (const path of links.keys()) {
    const chain = new Set<string>();
    let current = path;
    while (!checked.has(current) && links.has(current)) {
      chain.add(current);
      const { provider } = links.get(current)!;
      const reason = chain.has(provider)
        ? `Source chain reaches a cycle at '${provider}'.`
        : warnings.has(provider)
          ? `Source chain reaches an unverified declaration at '${provider}'.`
          : undefined;
      if (reason) {
        for (const item of [...chain].reverse())
          warn(item, links.get(item)!.entityId, reason);
        break;
      }
      current = provider;
    }
    for (const item of chain) checked.add(item);
  }
  return { warnings };
};
