import {
  channelSigningBases,
  isAttributeSourceReference,
  validateAttributeSource,
  type AttributeSource,
  type DomainModelDocument,
  type EntityAST,
  type RelationshipAST,
} from '@evidence/schema';
import type { ModelAdvisory } from '../validation/lintRules.js';

const pathOf = (ref: string, attribute: string) => `${ref}#${attribute}`;

/** Expand a channel source to the concrete attributes a signing route can inherit. */
export function sourceProviderRefs(
  consumerRef: string,
  source: Extract<AttributeSource, { entityRef: string }>,
  relationships: readonly RelationshipAST[],
  entities: ReadonlyMap<string, EntityAST>,
): readonly string[] {
  const provider = entities.get(source.entityRef);
  return source.kind === 'preceding-evidence' &&
    provider?.category === 'context' &&
    provider.kind === 'pre_contract'
    ? channelSigningBases(consumerRef, provider.id, relationships, (id) =>
        entities.get(id),
      ).map(({ id }) => id)
    : [source.entityRef];
}

/** Unverified source declarations must not resolve lineage. */
export const inspectAttributeSources = (
  model: DomainModelDocument,
): ReadonlyMap<string, ModelAdvisory> => {
  const entities = new Map(model.entities.map((entity) => [entity.id, entity]));
  const warnings = new Map<string, ModelAdvisory>();
  const links = new Map<
    string,
    { entityId: string; providers: readonly string[] }
  >();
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
          providers: sourceProviderRefs(
            entity.id,
            source,
            model.relationships,
            entities,
          ).map((ref) => pathOf(ref, source.attribute)),
        });
      }
    }
  }

  const checked = new Set<string>();
  const active = new Set<string>();
  function verify(path: string): string | undefined {
    if (active.has(path)) return `Source chain reaches a cycle at '${path}'.`;
    if (warnings.has(path))
      return `Source chain reaches an unverified declaration at '${path}'.`;
    const link = links.get(path);
    if (!link || checked.has(path)) return;
    active.add(path);
    let reason: string | undefined;
    for (const provider of link.providers) {
      reason = verify(provider);
      if (reason !== undefined) break;
    }
    active.delete(path);
    checked.add(path);
    if (reason !== undefined) warn(path, link.entityId, reason);
    return reason;
  }
  for (const path of links.keys()) verify(path);
  return warnings;
};
