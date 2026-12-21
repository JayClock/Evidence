import {
  isRecord,
  ownerContextOf,
  entitySignature,
  isContextEntity,
  type DomainModelDocument,
} from '@evidence/schema';

/**
 * Responsibility scope, rebuilt from the single FM source.
 *
 * A scope is never persisted as a second model: it is the subset a delivery
 * consumes, derived on demand. Three rules keep it honest — a scope is always
 * whole Contexts plus real outbound dependencies, a shared Participant never
 * drags in an unrelated Contract, and an unresolved Context Role is retained
 * rather than invented.
 */

type ScopeObject = DomainModelDocument[
  | 'entities'
  | 'rules'
  | 'relationships'][number];

/** Raised when the requested scopes do not name independent Contexts. */
export class ScopeSelectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ScopeSelectionError';
  }
}

/**
 * Every `*Ref`, `*Refs`, `ref` and `basedOn` value a document cites.
 *
 * Relationships carry their endpoints, rules carry their bindings and instances
 * carry their basis, so one walk covers all of them.
 */
export const referencesOf = (
  value: unknown,
  into: Set<string> = new Set<string>(),
): Set<string> => {
  if (Array.isArray(value)) {
    value.forEach((item) => referencesOf(item, into));

    return into;
  }

  if (!isRecord(value)) {
    return into;
  }

  for (const [key, item] of Object.entries(value)) {
    // Story payloads and HTTP assertions can contain arbitrary business keys.
    if (['values', 'inputs', 'expect', 'pathParameters'].includes(key))
      continue;
    if ((key.endsWith('Ref') || key === 'ref') && typeof item === 'string') {
      into.add(item);
    } else if (
      (key.endsWith('Refs') || key === 'basedOn') &&
      Array.isArray(item)
    ) {
      item
        .filter((ref): ref is string => typeof ref === 'string')
        .forEach((ref) => into.add(ref));
    } else {
      referencesOf(item, into);
    }
  }

  return into;
};

/**
 * Every object a scope can contain, keyed by id.
 *
 * The walk treats entities, rules and relationships alike — an object's Context
 * is whichever of them owns it — so they share one map here and the typed maps
 * below only serve the projection at the end.
 */
const indexObjects = (model: DomainModelDocument): Map<string, ScopeObject> =>
  new Map(
    [...model.entities, ...model.rules, ...model.relationships].map((item) => [
      item.id,
      item,
    ]),
  );

/**
 * Keeps whole selected Contexts and their outbound dependencies.
 *
 * A single stage or Fulfillment cannot be selected to hide another obligation
 * of the same contract, and a Participant shared by two Contracts does not pull
 * the unrelated one in: only a non-Party source pulls its outbound references.
 */
export const selectScope = (
  model: DomainModelDocument,
  scopeRefs: readonly string[],
): DomainModelDocument => {
  const objects = indexObjects(model);
  const contexts = new Set<string>();
  const members = new Set<string>();

  const include = (ref: string): void => {
    const item = objects.get(ref);

    if (item === undefined) {
      return;
    }

    members.add(ref);

    const contextId = ownerContextOf(item);
    if (contextId !== undefined) contexts.add(contextId);
  };

  if (scopeRefs.length === 0 || new Set(scopeRefs).size !== scopeRefs.length) {
    throw new ScopeSelectionError(
      'scopeRefs must contain distinct independent Context IDs',
    );
  }

  for (const ref of scopeRefs) {
    const context = model.entities.find((entity) => entity.id === ref);

    if (!isContextEntity(context)) {
      throw new ScopeSelectionError(
        `scope '${ref}' must be an independent Context, not a fulfillment slice`,
      );
    }

    include(ref);
  }

  let previous: string | null = null;
  let relations: DomainModelDocument['relationships'] = [];

  for (;;) {
    const snapshot = `${[...members].sort().join(',')}|${[...contexts].sort().join(',')}`;

    if (snapshot === previous) {
      break;
    }

    previous = snapshot;

    for (const [ref, item] of objects) {
      const ownerContext = ownerContextOf(item);
      if (ownerContext !== undefined && contexts.has(ownerContext)) {
        include(ref);
      }
    }

    for (const ref of [...members]) {
      const item = objects.get(ref);

      if (item !== undefined) {
        referencesOf(item).forEach(include);
      }
    }

    relations = [];

    for (const relation of model.relationships) {
      const source = model.entities.find(
        (entity) => entity.id === relation.sourceRef,
      );
      const outgoing =
        members.has(relation.sourceRef) &&
        !(
          source !== undefined &&
          entitySignature(source) === 'participant.party'
        );
      const player =
        relation.kind === 'plays_role' && members.has(relation.targetRef);

      if (
        outgoing ||
        player ||
        (members.has(relation.sourceRef) && members.has(relation.targetRef))
      ) {
        relations.push(relation);
        include(relation.id);
        referencesOf(relation).forEach(include);
      }
    }
  }

  const eligible = new Set(
    model.stories
      .filter(
        (story) =>
          story.steps.every(
            (step) =>
              members.has(step.actorRef) &&
              members.has(step.workObjectRef) &&
              (!step.targetActorRef || members.has(step.targetActorRef)) &&
              step.observations?.every(({ observerRef }) =>
                members.has(observerRef),
              ) !== false,
          ) &&
          (story.inputs ?? []).every(({ entityRef }) =>
            members.has(entityRef),
          ) &&
          (!story.forkedFrom?.triggerRuleRef ||
            members.has(story.forkedFrom.triggerRuleRef)),
      )
      .map((story) => story.id),
  );
  // A scoped story must retain its entire source lineage.
  let count: number;
  do {
    count = eligible.size;
    for (const story of model.stories)
      if (
        (story.forkedFrom && !eligible.has(story.forkedFrom.storyId)) ||
        story.prerequisites?.some(({ storyId }) => !eligible.has(storyId))
      )
        eligible.delete(story.id);
  } while (count !== eligible.size);
  return {
    readStories: model.readStories.filter(
      (s) =>
        members.has(s.primaryContextRef) &&
        s.steps.every(
          (step) =>
            members.has(step.targetEntityRef) &&
            members.has(step.actorRef) &&
            step.deniedActorRefs?.every((id) => members.has(id)) !== false,
        ) &&
        s.prerequisites?.every((p) => eligible.has(p.storyId)) !== false,
    ),
    stories: model.stories.filter((story) => eligible.has(story.id)),
    journeys: model.journeys.filter(
      (journey) =>
        eligible.has(journey.rootStoryId) &&
        (journey.prerequisiteBindings ?? []).every(
          ({ targetRef, providerStoryId }) =>
            (!providerStoryId || eligible.has(providerStoryId)) &&
            (!targetRef.includes('#') ||
              eligible.has(targetRef.split('#')[0]!)),
        ) &&
        (journey.roleBindings ?? []).every(
          ({ slotStepRef, providerStoryId }) =>
            eligible.has(providerStoryId) &&
            (!slotStepRef.includes('#') ||
              eligible.has(slotStepRef.split('#')[0]!)),
        ),
    ),
    manifest: { ...model.manifest, entryContextRefs: [...scopeRefs] },
    entities: model.entities.filter((entity) => members.has(entity.id)),
    relationships: relations,
    rules: model.rules.filter((rule) => members.has(rule.id)),
  };
};
