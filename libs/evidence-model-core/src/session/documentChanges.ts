import { jsonValuesEqual } from '@evidence-poc/evidence-cel';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';

import type { EntityIdentity } from '../mutations/entityMutations.js';

const objectsById = (document: DomainModelDocument) =>
  new Map(
    [
      ...document.entities,
      ...document.relationships,
      ...document.rules,
      ...document.stories,
    ].map((item) => [item.id, item]),
  );

/** Array shifts and IPC copies preserve object identity by ID and JSON value. */
export function documentChanges(
  before: DomainModelDocument,
  after: DomainModelDocument,
) {
  const previous = objectsById(before);
  const next = objectsById(after);
  const affectedIds = new Set<string>();
  const createdIds: string[] = [];
  for (const id of new Set([...previous.keys(), ...next.keys()])) {
    const left = previous.get(id);
    const right = next.get(id);
    if (left === right || jsonValuesEqual(left, right)) continue;
    affectedIds.add(id);
    if (!left) createdIds.push(id);
    for (const item of [left, right]) {
      if (item?.type === 'relationship') {
        affectedIds.add(item.sourceRef);
        affectedIds.add(item.targetRef);
      }
    }
  }
  const newIds = new Set(createdIds);
  const createdEntities: EntityIdentity[] = after.entities
    .filter(({ id }) => newIds.has(id))
    .map(({ id, key }) => ({ id, key }));
  return { affectedIds: [...affectedIds], createdIds, createdEntities };
}
