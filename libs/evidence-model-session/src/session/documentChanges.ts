import { equalJsonData, type DomainModelDocument } from '@evidence/schema';

import type { EntityIdentity } from '../mutations/entityMutations.js';

const objectsById = (document: DomainModelDocument) =>
  new Map(
    [
      ...document.entities,
      ...document.relationships,
      ...document.rules,
      ...document.stories,
      ...document.readStories,
      ...(document.domainStories ?? []),
      ...document.journeys,
      ...(document.assumptions ?? []),
      ...(document.disputes ?? []),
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
    if (equalJsonData(left, right)) continue;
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
  const changedFlows = (
    items: DomainModelDocument['stories'] | DomainModelDocument['journeys'],
  ) =>
    items
      .filter(({ id }) => affectedIds.has(id) && !newIds.has(id))
      .map(({ id }) => id);
  const addedFlows = (
    items: DomainModelDocument['stories'] | DomainModelDocument['journeys'],
  ) => items.filter(({ id }) => newIds.has(id)).map(({ id }) => id);
  const assumptions = new Map(
    (before.assumptions ?? []).map((item) => [item.id, item]),
  );
  const assumptionDelta = (after.assumptions ?? []).flatMap((item) => {
    const prior = assumptions.get(item.id);
    return equalJsonData(prior, item)
      ? []
      : [
          {
            id: item.id,
            before: prior?.status,
            after: item.status,
            choice: item.currentChoice,
          },
        ];
  });
  return {
    assumptionDelta,
    affectedIds: [...affectedIds],
    createdIds,
    createdEntities,
    addedStoryIds: addedFlows(after.stories),
    modifiedStoryIds: changedFlows(after.stories),
    addedJourneyIds: addedFlows(after.journeys),
    modifiedJourneyIds: changedFlows(after.journeys),
  };
}
