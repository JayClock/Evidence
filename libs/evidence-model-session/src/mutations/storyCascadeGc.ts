import { current, isDraft } from 'immer';
import { assertValidDomainModel } from '@evidence/model-core';
import {
  equalJsonData,
  isAttributeSourceReference,
  isFulfillmentRequest,
  type DomainModelDocument,
  type DomainStoryAST,
} from '@evidence/schema';
import { deleteEntitiesMutator, entityReferences } from './entityMutations.js';
import { deleteRuleMutator } from './ruleMutations.js';
import { fail } from './guards.js';

export interface StoryDeleteOptions {
  cascade?: boolean;
  recycleDomainRefs?: string[];
  deleteJourneys?: boolean;
}
const objects = (story: DomainStoryAST) =>
  [...story.steps, ...(story.fixtures ?? [])].map((s) => s.workObjectRef);
function dependsOn(story: DomainStoryAST, removed: Set<string>) {
  if (
    (story.forkedFrom && removed.has(story.forkedFrom.storyId)) ||
    story.prerequisites?.some((p) => removed.has(p.storyId))
  )
    return true;
  return [...story.steps, ...(story.fixtures ?? [])].some((step) =>
    [
      ...('basedOn' in step ? step.basedOn : (step.dependsOn ?? [])),
      ...Object.values(step.pathParameters ?? {}).map((p) => p.stepRef),
    ].some((ref) => ref.includes('#') && removed.has(ref.split('#')[0]!)),
  );
}

/** Compute the full proposed transaction, even when it requires explicit consent. */
function simulate(
  input: DomainModelDocument,
  storyId: string,
  options: StoryDeleteOptions,
) {
  const draft = structuredClone(isDraft(input) ? current(input) : input);
  const stories = [
    ...draft.stories,
    ...draft.readStories,
    ...(draft.domainStories ?? []),
  ];
  if (!stories.some((s) => s.id === storyId))
    fail('story.notFound', `Unknown story '${storyId}'`, [], {
      kind: 'story',
      reference: storyId,
    });
  const removed = new Set([storyId]),
    entities = new Set<string>(),
    blockers = new Set<string>();
  const byId = new Map(draft.entities.map((e) => [e.id, e]));
  const include = (id: string, dependent = true) => {
    if (!removed.has(id) && dependent) blockers.add(id);
    removed.add(id);
  };
  const optionalRecycle: string[] = [];
  // A dependent can own another request or a whole contract. Close over both
  // story dependencies and structural ownership before touching any edges.
  let size: number;
  do {
    size = removed.size + entities.size;
    for (const s of draft.stories) if (dependsOn(s, removed)) include(s.id);
    const live = new Set(
      draft.stories.filter((s) => !removed.has(s.id)).flatMap(objects),
    );
    for (const s of draft.stories.filter((s) => removed.has(s.id)))
      for (const id of objects(s)) {
        const entity = byId.get(id);
        if (!live.has(id) && entity?.category === 'evidence') entities.add(id);
      }
    for (const id of entities) {
      const e = byId.get(id);
      if (e?.category === 'evidence' && e.kind === 'contract') {
        entities.add(e.contextRef);
        for (const child of draft.entities)
          if ('contextRef' in child && child.contextRef === e.contextRef) {
            if (child.category === 'evidence' && !entities.has(child.id))
              blockers.add(child.id);
            entities.add(child.id);
          }
      }
      if (e && isFulfillmentRequest(e))
        for (const edge of draft.relationships) {
          if (
            edge.kind !== 'references' ||
            edge.targetRef !== id ||
            entities.has(edge.sourceRef)
          )
            continue;
          const source = byId.get(edge.sourceRef);
          if (
            source?.category === 'evidence' &&
            (source.kind === 'fulfillment_confirmation' ||
              edge.flowKind === 'breach_compensation' ||
              edge.flowKind === 'escalation')
          ) {
            blockers.add(source.id);
            entities.add(source.id);
          }
        }
    }
    for (const s of draft.stories)
      if (
        entities.has(s.primaryContextRef) ||
        objects(s).some((id) => entities.has(id)) ||
        s.inputs?.some((i) => entities.has(i.entityRef))
      )
        include(s.id);
    for (const s of draft.readStories)
      if (
        s.prerequisites?.some((p) => removed.has(p.storyId)) ||
        entities.has(s.primaryContextRef) ||
        s.steps.some((step) => entities.has(step.targetEntityRef))
      )
        include(s.id, s.origin === 'authored');
  } while (size !== removed.size + entities.size);
  draft.stories = draft.stories.filter((s) => !removed.has(s.id));
  for (const context of draft.entities) {
    if (context.category !== 'context' || context.kind !== 'domain') continue;
    const local = new Set(
      draft.entities
        .filter((e) => 'contextRef' in e && e.contextRef === context.id)
        .map((e) => e.id),
    );
    const consumers = draft.relationships
      .filter((edge) => local.has(edge.sourceRef) !== local.has(edge.targetRef))
      .map((edge) =>
        local.has(edge.sourceRef) ? edge.targetRef : edge.sourceRef,
      );
    if (
      !consumers.some((id) => entities.has(id)) ||
      consumers.some((id) => !entities.has(id)) ||
      draft.stories.some((s) => objects(s).some((id) => local.has(id)))
    )
      continue;
    optionalRecycle.push(context.id);
    if (!options.recycleDomainRefs?.includes(context.id)) continue;
    entities.add(context.id);
    for (const id of local) entities.add(id);
    for (const story of draft.domainStories ?? [])
      if (story.contextRef === context.id) include(story.id, false);
  }
  if (draft.domainStories)
    draft.domainStories = draft.domainStories.filter((s) => !removed.has(s.id));
  const rebind: string[] = [];
  draft.journeys = draft.journeys.filter((j) => {
    if (removed.has(j.rootStoryId)) {
      removed.add(j.id);
      return false;
    }
    const lost = (ref: string) =>
      ref.includes('#') && removed.has(ref.split('#')[0]!);
    const previous = structuredClone(j);
    if (j.prerequisites)
      j.prerequisites = j.prerequisites.filter((id) => !removed.has(id));
    j.roleBindings = j.roleBindings.filter(
      (b) =>
        !removed.has(b.providerStoryId) &&
        !lost(b.slotStepRef) &&
        !Object.values(b.inputBindings).some(lost),
    );
    j.prerequisiteBindings = j.prerequisiteBindings.filter(
      (b) =>
        !(b.providerStoryId && removed.has(b.providerStoryId)) &&
        !lost(b.targetRef),
    );
    if (!equalJsonData(previous, j)) {
      if (options.deleteJourneys) {
        removed.add(j.id);
        return false;
      }
      j.status = 'NEEDS_REBIND';
      rebind.push(j.id);
    }
    return true;
  });
  draft.readStories = draft.readStories.filter((s) => {
    if (
      s.prerequisites?.some(
        (p) => removed.has(p.storyId) || rebind.includes(p.storyId),
      ) ||
      s.steps.some((step) => entities.has(step.targetEntityRef))
    )
      include(s.id, s.origin === 'authored');
    return !removed.has(s.id);
  });
  for (const rule of draft.rules)
    if (rule.counterexamples)
      rule.counterexamples = rule.counterexamples.filter(
        (ex) => !removed.has(ex.storyId) && !rebind.includes(ex.storyId),
      );
  draft.manifest.entryContextRefs = draft.manifest.entryContextRefs.filter(
    (id) => !entities.has(id),
  );
  const survivors = () => ({
    ...draft,
    entities: draft.entities.filter((e) => !entities.has(e.id)),
  });
  const touched = new Set(
    draft.entities
      .filter((e) => entities.has(e.id) && 'contextRef' in e)
      .map((e) => ('contextRef' in e ? e.contextRef : undefined)),
  );
  for (const role of draft.entities)
    if (
      role.category === 'role' &&
      touched.has(role.contextRef) &&
      !entities.has(role.id) &&
      !entityReferences(survivors(), role.id).some(
        (r) =>
          !r.removable ||
          draft.relationships.some(
            (edge) =>
              edge.id === r.id &&
              edge.kind !== 'plays_role' &&
              !entities.has(edge.sourceRef) &&
              !entities.has(edge.targetRef),
          ),
      )
    )
      entities.add(role.id);
  const refs = [...entities].flatMap((id) => entityReferences(survivors(), id));
  const recycled = new Set([
    ...entities,
    ...refs.filter((r) => r.removable).map((r) => r.id),
  ]);
  for (const ref of refs) {
    if (ref.removable || recycled.has(ref.id)) continue;
    if (draft.rules.some((rule) => rule.id === ref.id)) {
      blockers.add(ref.description);
      if (!draft.stories.some((s) => s.forkedFrom?.triggerRuleRef === ref.id)) {
        deleteRuleMutator(draft, ref.id, { cascade: true });
        recycled.add(ref.id);
      }
    }
  }
  for (const e of survivors().entities)
    for (const a of e.attributes ?? [])
      if (
        isAttributeSourceReference(a.source) &&
        entities.has(a.source.entityRef)
      ) {
        blockers.add(`${e.label}.${a.name}`);
        delete a.source;
      }
  if (draft.assumptions)
    draft.assumptions = draft.assumptions.filter((a) => {
      a.targetRefs = a.targetRefs.filter(
        (t) =>
          !removed.has(t.storyId) &&
          !t.entityIds?.some((id) => entities.has(id)) &&
          !t.ruleIds?.some((id) => recycled.has(id)),
      );
      if (!a.targetRefs.length) recycled.add(a.id);
      return a.targetRefs.length > 0;
    });
  for (const s of draft.stories)
    if (s.assumptionRefs)
      s.assumptionRefs = s.assumptionRefs.filter((id) => !recycled.has(id));
  if (draft.disputes)
    draft.disputes = draft.disputes.filter((d) => {
      if (
        (d.fieldTarget && removed.has(d.fieldTarget.targetStepRef.storyId)) ||
        d.evidenceChain.some((e) => removed.has(e.stepRef.storyId))
      ) {
        recycled.add(d.id);
        return false;
      }
      return true;
    });
  let validationError: string | undefined;
  try {
    deleteEntitiesMutator(draft, [...entities], { cascade: true });
    assertValidDomainModel(draft);
  } catch (error) {
    validationError = error instanceof Error ? error.message : String(error);
    blockers.add(validationError);
  }
  return {
    draft,
    impact: {
      storyId,
      removedIds: [...removed],
      entityIds: [...entities],
      hardBlockers: [...blockers],
      autoRecycle: [...recycled],
      optionalRecycle,
      rebind,
      validationError,
    },
  };
}
export const analyzeStoryDeleteImpact = (
  model: DomainModelDocument,
  id: string,
  options: StoryDeleteOptions = {},
) => simulate(model, id, options).impact;
export function deleteStoryWithCascadeMutator(
  model: DomainModelDocument,
  id: string,
  options: StoryDeleteOptions = {},
) {
  const { draft, impact } = simulate(model, id, options);
  if (
    impact.validationError ||
    (impact.hardBlockers.length && !options.cascade)
  )
    throw new Error(
      `无法删除故事 ${id}，请核对依赖 ${impact.hardBlockers.join('、')}`,
    );
  for (const key of Object.keys(draft) as (keyof DomainModelDocument)[])
    if (!equalJsonData(model[key], draft[key]))
      Object.assign(model, { [key]: draft[key] });
}
