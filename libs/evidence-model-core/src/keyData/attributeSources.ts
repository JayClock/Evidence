import {
  isAttributeSourceReference,
  isCapabilityRole,
  type DomainModelDocument,
  type RelationshipAST,
} from '@evidence/schema';
import { validateAttributeSource } from '../validation/validateAttributeSource.js';
import type { ModelAdvisory } from '../validation/lintRules.js';

const pathOf = (ref: string, attribute: string) => `${ref}#${attribute}`;

function hasRepeatedName(
  items: readonly { name: string }[] | undefined,
  name: string,
): boolean {
  if (!items) return false;
  const first = items.findIndex((item) => item.name === name);
  return (
    first !== -1 && items.findLastIndex((item) => item.name === name) !== first
  );
}

/** Unverified source declarations must not resolve lineage. */
export const inspectAttributeSources = (model: DomainModelDocument) => {
  const entities = new Map<string, DomainModelDocument['entities'][number]>();
  const repeatedEntities = new Set<string>();
  for (const entity of model.entities) {
    if (entities.has(entity.id)) repeatedEntities.add(entity.id);
    entities.set(entity.id, entity);
  }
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
      if (source.kind === 'reference') {
        const provider = entities.get(source.entityRef);
        if (
          repeatedEntities.has(source.entityRef) ||
          hasRepeatedName(provider?.attributes, source.attribute)
        ) {
          warn(
            path,
            entity.id,
            `Source attribute '${pathOf(source.entityRef, source.attribute)}' is ambiguous.`,
          );
          continue;
        }
      } else if (source.kind === 'capability-output') {
        const role = entities.get(source.roleRef);
        const operations = isCapabilityRole(role)
          ? role.capabilities
          : undefined;
        if (
          repeatedEntities.has(source.roleRef) ||
          hasRepeatedName(operations, source.operation) ||
          hasRepeatedName(
            operations?.find(({ name }) => name === source.operation)?.outputs,
            source.output,
          )
        ) {
          warn(
            path,
            entity.id,
            `Capability output '${source.roleRef}.${source.operation}.${source.output}' is ambiguous.`,
          );
          continue;
        }
      }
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
