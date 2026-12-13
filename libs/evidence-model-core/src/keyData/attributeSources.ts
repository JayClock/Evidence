import {
  channelSigningBases,
  isAttributeSourceReference,
  validateAttributeSource,
  type AttributeSource,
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
  const providerRefs = (
    consumerRef: string,
    source: Extract<AttributeSource, { entityRef: string }>,
  ) => {
    const provider = entities.get(source.entityRef);
    return source.kind === 'preceding-evidence' &&
      provider?.category === 'context' &&
      provider.kind === 'pre_contract'
      ? channelSigningBases(
          consumerRef,
          provider.id,
          outgoingOf(consumerRef),
          (id) => entities.get(id),
        ).map(({ id }) => id)
      : [source.entityRef];
  };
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
      const outgoing =
        source.kind === 'capability-output' ||
        source.kind === 'preceding-evidence'
          ? outgoingOf(entity.id)
          : undefined;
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
          providers: providerRefs(entity.id, source).map((ref) =>
            pathOf(ref, source.attribute),
          ),
        });
      }
    }
  }

  const checked = new Set<string>();
  const active = new Set<string>();
  for (const path of links.keys()) {
    if (checked.has(path) || warnings.has(path)) continue;
    active.add(path);
    const stack = [frame(path, links.get(path)!)];
    while (stack.length) {
      const top = stack.at(-1)!;
      const { value: provider, done } = top.providers.next();
      if (done) {
        active.delete(top.path);
        checked.add(top.path);
        stack.pop();
        continue;
      }
      const reason = active.has(provider)
        ? `Source chain reaches a cycle at '${provider}'.`
        : warnings.has(provider)
          ? `Source chain reaches an unverified declaration at '${provider}'.`
          : undefined;
      if (reason !== undefined) {
        // The first failed provider ends the current chain, deepest frame first.
        for (const { path, entityId } of stack.reverse()) {
          checked.add(path);
          warn(path, entityId, reason);
        }
        active.clear();
        break;
      }
      const link = links.get(provider);
      if (!link || checked.has(provider)) continue;
      active.add(provider);
      stack.push(frame(provider, link));
    }
  }
  return { providerRefs, warnings };
};

function frame(
  path: string,
  { entityId, providers }: { entityId: string; providers: readonly string[] },
) {
  return { path, entityId, providers: providers.values() };
}
