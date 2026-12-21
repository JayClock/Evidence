import {
  compareText,
  escapeJsonPointerSegment,
  type DomainModelDocument,
} from '@evidence/schema';
import type { AcceptancePlanStep } from './acceptancePlanSchema.js';
import { interactionId } from './interactionContract.js';
import type { Interaction } from './interactionSpec.js';
import { implementationOccurrenceKey } from './implementationIdentity.js';
import {
  type ImplementationCase,
  type ImplementationOperation,
  type ImplementationSlice,
} from './implementationSliceSchema.js';

export function interactionPrerequisites(step: AcceptancePlanStep): string[] {
  const refs = new Set(step.dependencies);
  if (step.navigation.kind !== 'entry') refs.add(step.navigation.fromStepRef);
  if (step.ifMatchFrom) refs.add(step.ifMatchFrom);
  return [...refs];
}

/** Compile authored business actions and preserve their formal occurrences. */
export function compileInteractions(
  model: DomainModelDocument,
  data: Omit<ImplementationSlice['data'], 'interactions'>,
): Interaction[] {
  const stories = new Map(model.stories.map((story) => [story.id, story]));
  const otherStories = new Map(
    [...model.readStories, ...(model.domainStories ?? [])].map((story) => [
      story.id,
      story.steps,
    ]),
  );
  const operations = new Map(
    data.operations.map((route) => [route.routeId, route]),
  );
  const interactions = new Map<string, Interaction>();
  const byOccurrence = new Map<string, Interaction>();
  for (const { flowId, occurrenceId, origin, step } of data.cases) {
    const { provenance, actingRoleRef } = step;
    const route = operations.get(step.route.id);
    if (
      origin !== 'authored' ||
      provenance.purpose ||
      route?.contract.exposure !== 'external'
    )
      continue;

    const {
      storyId,
      stepRef,
      sourceKind,
      journeyId,
      prerequisiteAlias,
      callStack,
    } = provenance;
    const story = stories.get(storyId);
    const stepIndex =
      (story?.steps ?? otherStories.get(storyId))?.findIndex(
        ({ id }) => id === stepRef,
      ) ?? -1;
    const authored =
      story && stepIndex >= 0 ? story.steps[stepIndex] : undefined;
    const roleRefs = [
      ...new Set([
        actingRoleRef,
        ...(authored?.observations ?? []).map(({ observerRef }) => observerRef),
      ]),
    ];
    const action = route.operationId;
    const branchRef = JSON.stringify([
      storyId,
      stepRef,
      route.routeId,
      actingRoleRef,
      sourceKind ?? null,
      journeyId ?? null,
      prerequisiteAlias ?? null,
      callStack?.map(({ parentStoryId, slotStepId, roleEntityRef }) => [
        parentStoryId,
        slotStepId,
        roleEntityRef,
      ]) ?? [],
    ]);
    const id = interactionId({
      sliceKey: data.sliceKey,
      action,
      roleRefs,
      branchRef,
    });
    const prerequisites = interactionPrerequisites(step);
    const occurrence = { flowId, occurrenceId };
    const key = implementationOccurrenceKey(occurrence);
    const existing = interactions.get(id);
    if (existing) {
      existing.occurrences.push(occurrence);
      existing.prerequisites = existing.prerequisites.filter((ref) =>
        prerequisites.includes(ref),
      );
      if (!existing.outcomes.some(({ kind }) => kind === outcomeKind(step)))
        existing.outcomes.push(...interactionOutcomes(step, route));
      byOccurrence.set(key, existing);
      continue;
    }

    const storySource = {
      kind: 'story' as const,
      ref: storyId,
      ...(stepIndex >= 0 && { pointer: `#/steps/${stepIndex}` }),
    };
    const interaction: Interaction = {
      interactionId: id,
      action,
      roleRefs,
      branchRef,
      intent: authored?.narration ?? authored?.activity ?? data.summary,
      prerequisites,
      operationRefs: [route.operationId],
      occurrences: [occurrence],
      inputs: inputsOf(route),
      outcomes: interactionOutcomes(step, route),
      failures: [],
      observations: (authored?.observations ?? []).map(
        (observation, index) => ({
          observationRef: observation.id,
          observer: observation.observerRef,
          trigger: observation.trigger,
          requirement: observation.requirement,
          ...(observation.requirement === 'visible'
            ? {
                factRef: `${route.entityRef}.${observation.field}`,
                target: `/${escapeJsonPointerSegment(observation.field)}`,
              }
            : {
                factRef: action,
                expected: observation.requirement === 'available',
              }),
          sources: [
            {
              ...storySource,
              pointer: `#/steps/${stepIndex}/observations/${index}`,
            },
          ],
        }),
      ),
      sources: [
        storySource,
        { kind: 'implementation', ref: route.routeId, pointer: route.pointer },
      ],
    };
    interactions.set(id, interaction);
    byOccurrence.set(key, interaction);
  }
  for (const item of data.cases) {
    if (item.step.status < 400) continue;
    // These negative cases change the request or actor outside the authored action.
    const rule = item.derivation?.rule;
    if (
      rule === 'input.forbidden_field' ||
      rule === 'method.notAllowed' ||
      rule === 'auth.forbidden_role' ||
      rule === 'auth.foreign_instance'
    )
      continue;
    const interaction = byOccurrence.get(
      implementationOccurrenceKey(item.negativeOf ?? item),
    );
    if (!interaction) continue;
    const failure = failureOf(item);
    interaction.failures.push(failure);
    interaction.sources.push({
      kind: 'acceptance',
      ref: implementationOccurrenceKey(item),
    });
  }
  return [...interactions.values()].sort((a, b) =>
    compareText(a.interactionId, b.interactionId),
  );
}

function inputsOf({
  method,
  contract,
}: ImplementationOperation): Interaction['inputs'] {
  if (method === 'GET') return [];
  const resources = new Map(
    contract.subjectInputs?.map(({ name, targetRef }) => [name, targetRef]),
  );
  const inputs: Interaction['inputs'] = [];
  for (const { name, valueType, required } of contract.fields) {
    if (typeof name !== 'string' || typeof valueType !== 'string') continue;
    const resource = resources.get(name);
    inputs.push({
      fieldRef: name,
      source: typeof resource === 'string' ? 'resource' : 'user',
      valueType,
      required: required === true,
      writable: true,
      ...(typeof resource === 'string' && { resourceRef: resource }),
    });
  }
  const metadata = new Map(
    [
      ...contract.derived,
      ...contract.stamped,
      ...contract.serviceIds,
      ...contract.serviceValues,
    ].map((field) => [field.name, field]),
  );
  for (const { name, reason } of contract.forbiddenFields) {
    const valueType = metadata.get(name)?.valueType;
    inputs.push({
      fieldRef: name,
      source: 'service',
      valueType: typeof valueType === 'string' ? valueType : 'json',
      required: false,
      writable: false,
      forbiddenReason: reason,
    });
  }
  return inputs;
}

function outcomeKind({
  status,
}: AcceptancePlanStep): Interaction['outcomes'][number]['kind'] {
  if (status >= 400) return 'rejected';
  return status === 202 ? 'pending' : 'accepted';
}

export function interactionOutcomes(
  step: AcceptancePlanStep,
  route: ImplementationOperation,
): Interaction['outcomes'] {
  const kind = outcomeKind(step);
  const detailRefs = route.canonicalReadRouteId
    ? [route.canonicalReadRouteId]
    : [];
  const outcomes: Interaction['outcomes'] = [
    {
      kind,
      factRef: route.entityRef,
      source: 'service',
      detailRefs,
      ...(kind === 'pending' &&
        step.asyncPoll && { waitFor: `${route.entityRef}.requestState` }),
    },
  ];
  if (kind === 'accepted') {
    for (const { name } of route.contract.outputFields) {
      if (typeof name === 'string')
        outcomes.push({
          kind,
          factRef: `${route.entityRef}.${name}`,
          source: 'service',
          detailRefs,
        });
    }
  }
  return outcomes;
}

function failureOf(item: ImplementationCase): Interaction['failures'][number] {
  const code = item.derivation?.rule ?? item.counterexample?.ruleRef;
  const failure = {
    failureRef: implementationOccurrenceKey(item),
    reason: code ?? `HTTP ${item.step.status}`,
    recoveryRefs: [],
    stop: true,
  };
  if (item.derivation && code === 'input.missing_required')
    return {
      ...failure,
      kind: 'field',
      pointer: `/${escapeJsonPointerSegment(item.derivation.distinguishingKey)}`,
    };
  if (item.step.status === 401 || item.step.status === 403)
    return { ...failure, kind: 'authorization' };
  if (item.step.status === 409 || item.step.status === 412)
    return { ...failure, kind: 'conflict' };
  return { ...failure, kind: 'operation' };
}
