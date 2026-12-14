import type { DomainModelDocument } from '@evidence/schema';

/**
 * The model as one sorted document.
 *
 * Downstream stages read a compiled representation rather than the authoring
 * tree: every collection is ordered by id, so two runs that read the same model
 * hand the next stage the same arrays and a diff only shows real changes.
 */
export interface CompiledModelDocument {
  model: DomainModelDocument['manifest'];
  entities: DomainModelDocument['entities'];
  relationships: DomainModelDocument['relationships'];
  rules: DomainModelDocument['rules'];
  stories: DomainModelDocument['stories'];
  readStories: DomainModelDocument['readStories'];
  domainStories?: DomainModelDocument['domainStories'];
  journeys: DomainModelDocument['journeys'];
  assumptions?: DomainModelDocument['assumptions'];
  disputes?: DomainModelDocument['disputes'];
}

const byId = <TItem extends { id: string }>(items: readonly TItem[]): TItem[] =>
  [...items].sort((left, right) =>
    left.id < right.id ? -1 : left.id > right.id ? 1 : 0,
  );

/** Sorts every collection of a model document by id. */
export const compiledDocument = (
  model: DomainModelDocument,
): CompiledModelDocument => ({
  model: model.manifest,
  entities: byId(model.entities),
  relationships: byId(model.relationships),
  rules: byId(model.rules),
  stories: byId(model.stories),
  readStories: byId(model.readStories),
  ...(model.domainStories?.length && {
    domainStories: byId(model.domainStories),
  }),
  journeys: byId(model.journeys),
  ...(model.assumptions?.length && { assumptions: byId(model.assumptions) }),
  ...(model.disputes?.length && { disputes: byId(model.disputes) }),
});
