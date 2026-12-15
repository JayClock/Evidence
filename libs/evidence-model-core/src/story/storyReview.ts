import {
  canonicalStepRef,
  equalJsonData,
  type Assumption,
  type DisputePlayback,
  type DomainModelDocument,
} from '@evidence/schema';
import { createDomainGraph } from '../model/graph.js';
import { digestOf } from '../validation/modelDigest.js';

export type StepHardeningStatus =
  | 'awaiting_decision'
  | 'pending'
  | 'stale'
  | 'ready';

export const isBlockingAssumption = ({ impact, status }: Assumption) =>
  impact === 'high' && status === 'ai_assumed';

export function pendingAssumptionsOf(model: DomainModelDocument) {
  return (model.assumptions ?? [])
    .filter(({ status }) => status === 'ai_assumed')
    .map(({ id, summary, impact, targetRefs }) => ({
      id,
      summary,
      impact,
      storyIds: [
        ...new Set([
          ...targetRefs.map(({ storyId }) => storyId),
          ...model.stories
            .filter(({ assumptionRefs }) => assumptionRefs?.includes(id))
            .map(({ id }) => id),
        ]),
      ].sort(),
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export type PendingAssumption = ReturnType<typeof pendingAssumptionsOf>[number];

/** Indexes the review records against authored facts, before journey expansion. */
export function indexStoryReview(
  model: DomainModelDocument,
  graph = createDomainGraph(model),
) {
  const stories = new Map(model.stories.map((story) => [story.id, story]));
  const steps = new Map(
    model.stories.flatMap((story) =>
      story.steps.map(
        (step) =>
          [canonicalStepRef(story.id, step.id), { story, step }] as const,
      ),
    ),
  );
  const fixtures = new Map(
    model.stories.flatMap((story) =>
      (story.fixtures ?? []).map(
        (fixture) =>
          [canonicalStepRef(story.id, fixture.id), { story, fixture }] as const,
      ),
    ),
  );
  const byStory = new Map<string, Assumption[]>();
  for (const assumption of model.assumptions ?? []) {
    const targetIds = new Set(
      assumption.targetRefs.map(({ storyId }) => storyId),
    );
    for (const story of model.stories) {
      if (
        !targetIds.has(story.id) &&
        !story.assumptionRefs?.includes(assumption.id)
      )
        continue;
      const records = byStory.get(story.id) ?? [];
      records.push(assumption);
      byStory.set(story.id, records);
    }
  }
  const rulesOf = (entityId: string) => graph.rulesAffecting(entityId);
  const ownAssumptions = (
    storyId: string,
    stepId: string,
  ): readonly Assumption[] => {
    const fact = steps.get(canonicalStepRef(storyId, stepId));
    if (!fact) return [];
    const entityId = fact.step.workObjectRef;
    return (byStory.get(storyId) ?? []).filter((assumption) => {
      const targets = assumption.targetRefs.filter(
        (target) => target.storyId === storyId,
      );
      return (
        targets.length === 0 ||
        targets.some((target) => {
          if (target.stepId !== undefined) return target.stepId === stepId;
          if (!target.entityIds?.length && !target.ruleIds?.length) return true;
          return (
            target.entityIds?.includes(entityId) ||
            rulesOf(entityId).some(({ id }) => target.ruleIds?.includes(id))
          );
        })
      );
    });
  };
  return { graph, stories, steps, fixtures, ownAssumptions };
}

type ReviewIndex = ReturnType<typeof indexStoryReview>;

/** The facts, evidence references and affected rules read when hardening one step. */
export function computeSubgraphDependencyClosure(
  index: ReviewIndex,
  storyId: string,
  stepId: string,
) {
  const { graph, steps, fixtures } = index;
  const fact = steps.get(canonicalStepRef(storyId, stepId));
  if (!fact) return undefined;
  const factRefs = new Set([canonicalStepRef(storyId, stepId)]);
  const entityIds = new Set<string>();
  const ruleIds = new Set<string>();
  const relationshipIds = new Set<string>();
  const assumptions = new Map<string, Assumption>();
  const authoredFacts = [];
  for (const ref of factRefs) {
    const source = steps.get(ref);
    const seed = fixtures.get(ref);
    if (source) {
      const { story, step } = source;
      authoredFacts.push({ storyId: story.id, step });
      entityIds.add(step.workObjectRef);
      entityIds.add(step.actorRef);
      if (step.targetActorRef) entityIds.add(step.targetActorRef);
      for (const assumption of index.ownAssumptions(story.id, step.id))
        assumptions.set(assumption.id, assumption);
      for (const dependency of [
        ...step.basedOn,
        ...Object.values(step.pathParameters ?? {}).map(
          ({ stepRef }) => stepRef,
        ),
      ]) {
        let canonical = canonicalStepRef(story.id, dependency);
        if (dependency.includes('#')) {
          const [alias, id] = dependency.split('#');
          const provider = story.prerequisites?.find(
            (item) => item.alias === alias,
          );
          if (provider) canonical = canonicalStepRef(provider.storyId, id!);
        }
        factRefs.add(canonical);
      }
    } else if (seed) {
      entityIds.add(seed.fixture.workObjectRef);
      authoredFacts.push({ storyId: seed.story.id, fixture: seed.fixture });
      for (const ref of [
        ...(seed.fixture.dependsOn ?? []),
        ...Object.values(seed.fixture.pathParameters ?? {}).map(
          ({ stepRef }) => stepRef,
        ),
      ])
        factRefs.add(canonicalStepRef(seed.story.id, ref));
    }
  }
  const directEntities = new Set(entityIds);
  for (const assumption of assumptions.values()) {
    for (const target of assumption.targetRefs) {
      if (
        ![...factRefs].some((ref) =>
          target.stepId
            ? ref === canonicalStepRef(target.storyId, target.stepId)
            : ref.startsWith(`${target.storyId}#`),
        )
      )
        continue;
      for (const id of target.entityIds ?? []) directEntities.add(id);
      for (const id of target.ruleIds ?? []) ruleIds.add(id);
    }
  }
  for (const id of directEntities) {
    entityIds.add(id);
    for (const rule of graph.rulesAffecting(id)) ruleIds.add(rule.id);
    for (const edge of graph.incoming(id)) {
      if (edge.kind === 'references') relationshipIds.add(edge.id);
    }
  }
  const rules = [...ruleIds].sort().map((id) => graph.getRule(id));
  for (const rule of rules) {
    for (const binding of Object.values(rule?.bindings ?? {}))
      if ('ref' in binding) entityIds.add(binding.ref);
  }
  for (const id of entityIds) {
    const entity = graph.getEntity(id);
    if (entity && 'contextRef' in entity && entity.contextRef)
      entityIds.add(entity.contextRef);
    if (entity?.category === 'context') {
      for (const rootRef of entity.rootRefs ?? []) entityIds.add(rootRef);
    }
    if (entity?.category === 'evidence') {
      if (entity.responsibleRoleRef) entityIds.add(entity.responsibleRoleRef);
      for (const role of [
        ...(entity.roleRefs ?? []),
        ...(entity.callbackRoleRefs ?? []),
      ])
        entityIds.add(role);
      for (const field of entity.attributes ?? []) {
        if (field.source?.kind === 'capability-output')
          entityIds.add(field.source.roleRef);
        if (field.source?.kind === 'reference')
          entityIds.add(field.source.entityRef);
      }
    }
    for (const edge of graph.outgoing(id)) {
      relationshipIds.add(edge.id);
      entityIds.add(edge.targetRef);
    }
  }
  // References may bring in supporting evidence. Include its approval in the
  // revision, but preserve step-specific approvals on reused receipt types.
  const supporting = new Set(
    [...entityIds].filter((id) => !directEntities.has(id)),
  );
  for (const { story, step } of steps.values()) {
    if (!supporting.has(step.workObjectRef)) continue;
    if (
      story.id !== storyId &&
      story.primaryContextRef === fact.story.primaryContextRef
    )
      continue;
    for (const assumption of index.ownAssumptions(story.id, step.id))
      assumptions.set(assumption.id, assumption);
  }
  const review = [...assumptions.values()].sort((a, b) =>
    a.id.localeCompare(b.id),
  );
  const revision = digestOf({
    authoredFacts,
    story: {
      context: fact.story.primaryContextRef,
      prerequisites: fact.story.prerequisites,
      fork: fact.story.forkedFrom,
    },
    // Parsing a saved model fills in keyData. Omission and false must hash alike.
    entities: [...entityIds].sort().map((id) => {
      const entity = graph.getEntity(id);
      if (!entity?.attributes) return entity;
      return {
        ...entity,
        attributes: entity.attributes.map((field) => ({
          ...field,
          keyData: field.keyData ?? false,
        })),
      };
    }),
    rules,
    relationships: [...relationshipIds]
      .sort()
      .map((id) => graph.getRelationship(id)),
    assumptions: review,
  });
  return {
    entityIds,
    ruleIds,
    stepRefs: factRefs,
    assumptions: review,
    revision,
  };
}

/** Read the proof value from the actual rehearsal receipt. */
export function projectDisputeEvidenceChain(
  index: ReviewIndex,
  dispute: DisputePlayback,
) {
  return dispute.evidenceChain.map((item) => {
    const fact = index.steps.get(
      canonicalStepRef(item.stepRef.storyId, item.stepRef.stepId),
    );
    const value =
      item.proofField === 'asOf'
        ? fact?.step.asOf
        : fact?.step.values[item.proofField];
    return {
      ...item,
      value,
      status:
        value === undefined
          ? ('missing' as const)
          : item.proofValue === undefined ||
              equalJsonData(value, item.proofValue)
            ? ('supported' as const)
            : ('different' as const),
    };
  });
}
