import {
  type DomainModelDocument,
  type DomainJourneyAST,
  type JourneyPrerequisiteBinding,
  type JourneyRoleBinding,
  type StoryPrerequisite,
  canonicalStepRef,
} from '@evidence/schema';
import { isAllowedPlaysRoleEndpoints } from '../validation/validateRelationship.js';
import { storyCastBindingIssue } from './storyCast.js';
import {
  applyStoryRehearsal,
  findRehearsalClockConflict,
  forkClockConflict,
  missingRemedyEvidence,
  storyLineage,
  type OwnedStoryStep,
  type OwnedStoryFixture,
  type StoryCallFrame,
} from './storyLineage.js';
import { isStoryEvidenceSlot } from './storyWorkObject.js';

export class JourneyLineageError extends Error {
  constructor(
    readonly path: (string | number)[],
    message: string,
  ) {
    super(message);
  }
}

const after = (source: OwnedStoryStep, target: OwnedStoryStep) =>
  source.step.asOf !== undefined &&
  target.step.asOf !== undefined &&
  Date.parse(source.step.asOf) > Date.parse(target.step.asOf);

/** Instantiate each call in its own namespace; only its declared return escapes. */
export function resolveJourneyLineage(
  document: DomainModelDocument,
  journeyId: string,
) {
  const journey = document.journeys.find(({ id }) => id === journeyId);
  if (!journey)
    throw new JourneyLineageError([], `unknown journey '${journeyId}'`);
  return expandJourney(document, journey);
}

export function expandJourney(
  document: DomainModelDocument,
  journey: DomainJourneyAST,
) {
  const stories = new Map(document.stories.map((story) => [story.id, story]));
  const entities = new Map(
    document.entities.map((entity) => [entity.id, entity]),
  );
  const root = stories.get(journey.rootStoryId);
  if (!root)
    throw new JourneyLineageError(
      ['rootStoryId'],
      `unknown story '${journey.rootStoryId}'`,
    );

  const prerequisites = new Map<
    string,
    { binding: JourneyPrerequisiteBinding; path: (string | number)[] }
  >();
  const usedPrerequisites = new Set<string>();
  for (const [index, binding] of (
    journey.prerequisiteBindings ?? []
  ).entries()) {
    const path = ['prerequisiteBindings', index];
    const ref = canonicalStepRef(journey.rootStoryId, binding.targetRef);
    const [ownerId, key] = ref.split('#');
    const owner = stories.get(ownerId!);
    if (
      !owner?.prerequisites?.some(
        (edge) => (edge.alias ?? edge.storyId) === key,
      )
    )
      throw new JourneyLineageError(
        [...path, 'targetRef'],
        `unknown prerequisite '${ref}'. Only prerequisites can be bound, never forkedFrom`,
      );
    if (prerequisites.has(ref))
      throw new JourneyLineageError(
        [...path, 'targetRef'],
        `duplicate prerequisite binding '${ref}'`,
      );
    if (binding.providerStoryId && !stories.has(binding.providerStoryId))
      throw new JourneyLineageError(
        [...path, 'providerStoryId'],
        `unknown story '${binding.providerStoryId}'`,
      );
    prerequisites.set(ref, { binding, path });
  }
  function resolvePrerequisite(ownerId: string, edge: StoryPrerequisite) {
    const key = edge.alias ?? edge.storyId;
    const ref = canonicalStepRef(ownerId, key);
    const entry = prerequisites.get(ref);
    if (!entry) return edge;
    usedPrerequisites.add(ref);
    const {
      providerStoryId = edge.storyId,
      stepId = edge.stepId,
      instanceOverrides,
    } = entry.binding;
    const provider = stories.get(providerStoryId)!;
    if (stepId && !provider.steps.some((step) => step.id === stepId))
      throw new JourneyLineageError(
        [...entry.path, 'stepId'],
        `unknown story anchor '${providerStoryId}#${stepId}'`,
      );
    for (const [index, { roleRef }] of (
      instanceOverrides?.cast ?? []
    ).entries()) {
      const issue = storyCastBindingIssue(roleRef, provider, entities);
      if (issue)
        throw new JourneyLineageError(
          [...entry.path, 'instanceOverrides', 'cast', index, 'roleRef'],
          issue,
        );
    }
    const error = missingRemedyEvidence(
      stories.get(ownerId)!,
      edge,
      provider,
      entities,
      stepId,
    );
    if (error) throw new JourneyLineageError(entry.path, error);
    return {
      storyId: providerStoryId,
      stepId,
      alias: providerStoryId === edge.storyId ? edge.alias : key,
      instanceOverrides,
    };
  }

  const bindings = new Map<
    string,
    { binding: JourneyRoleBinding; index: number }
  >();
  for (const [index, binding] of (journey.roleBindings ?? []).entries()) {
    const ref = canonicalStepRef(root.id, binding.slotStepRef);
    const [storyId, stepId] = ref.split('#');
    const slot = stories.get(storyId!)?.steps.find(({ id }) => id === stepId);
    const role = entities.get(slot?.workObjectRef ?? '');
    const path = ['roleBindings', index];
    if (!isStoryEvidenceSlot(role) || bindings.has(ref))
      throw new JourneyLineageError(
        [...path, 'slotStepRef'],
        `expected a unique evidence role slot at '${ref}'`,
      );
    const provider = stories.get(binding.providerStoryId);
    if (!provider)
      throw new JourneyLineageError(
        [...path, 'providerStoryId'],
        `unknown story '${binding.providerStoryId}'`,
      );
    const returned = provider.steps.find(
      ({ id }) => id === binding.returnStepId,
    );
    const evidence = entities.get(returned?.workObjectRef ?? '');
    if (
      !evidence ||
      !isAllowedPlaysRoleEndpoints(evidence, role) ||
      !document.relationships.some(
        (edge) =>
          edge.kind === 'plays_role' &&
          edge.sourceRef === evidence.id &&
          edge.targetRef === role.id,
      )
    )
      throw new JourneyLineageError(
        [...path, 'returnStepId'],
        `return from '${provider.id}' must play evidence role '${role.id}'`,
      );
    const inputIds = new Set((provider.inputs ?? []).map(({ id }) => id));
    for (const key of Object.keys(binding.inputBindings ?? {}))
      if (!inputIds.has(key))
        throw new JourneyLineageError(
          [...path, 'inputBindings', key],
          `unknown provider input '${key}'`,
        );
    bindings.set(ref, { binding, index });
  }

  let exception = false;
  const steps: OwnedStoryStep[] = [];
  const fixtures: OwnedStoryFixture[] = [];
  type ProvidedFact = { actual: OwnedStoryStep; entityRef: string };
  const seen = new Map<string, ProvidedFact>();
  const namespaces = new Set<string>();
  const used = new Set<string>();
  const active = new Set<string>();
  const lineages = new Map<string, ReturnType<typeof storyLineage>>();

  function expand(
    storyId: string,
    scope: string,
    stack: readonly StoryCallFrame[],
    inputs: ReadonlyMap<string, ProvidedFact>,
    path: (string | number)[],
    timeShiftMs = 0,
    instanceLabel?: string,
    replayInputsChanged = false,
  ) {
    if (active.has(storyId))
      throw new JourneyLineageError(
        path,
        `cyclic journey delegation at '${storyId}'`,
      );
    let lineage = lineages.get(storyId);
    if (!lineage) {
      try {
        lineage = storyLineage(
          stories,
          storyId,
          undefined,
          resolvePrerequisite,
        );
      } catch (error) {
        if (error instanceof JourneyLineageError) throw error;
        throw new JourneyLineageError(
          path,
          error instanceof Error ? error.message : String(error),
        );
      }
      lineages.set(storyId, lineage);
    }
    const qualify = (ref: string) => `${scope}${ref}`;
    const redirects = new Map(
      [...inputs].map(([ref, fact]) => [qualify(ref), fact.actual.ref]),
    );
    const owner = <T extends OwnedStoryStep | OwnedStoryFixture>(fact: T) => ({
      ...fact,
      ref: qualify(fact.ref),
      ...(stack.length && {
        origin: 'delegated' as const,
        callStack: stack,
        prerequisiteAlias: fact.prerequisiteAlias ?? scope,
      }),
      resolveRef: (ref: string) => {
        const qualified = qualify(fact.resolveRef(ref));
        return redirects.get(qualified) ?? qualified;
      },
    });
    fixtures.push(...lineage.fixtures.map(owner));
    const ancestors = new Set(active);
    const checkedForks = new Set<string>();
    active.add(storyId);
    for (const original of lineage.steps) {
      let fact = original;
      if (fact.origin === 'local' && (replayInputsChanged || instanceLabel)) {
        try {
          fact = {
            ...fact,
            ...applyStoryRehearsal(
              fact.step,
              timeShiftMs,
              undefined,
              replayInputsChanged,
            ),
            instanceLabel,
          };
        } catch (error) {
          throw new JourneyLineageError(path, String(error));
        }
      }
      const owned = owner(fact);
      if (ancestors.has(fact.storyId))
        throw new JourneyLineageError(
          path,
          `cyclic journey delegation at '${fact.storyId}'`,
        );
      const template = stories.get(fact.storyId)!;
      const canonical = canonicalStepRef(fact.storyId, fact.step.id);
      const instance = fact.ref.slice(0, fact.ref.indexOf('#'));
      // Check before replacing slots, including a branch made entirely of calls.
      if (template.kind === 'breach_branch') exception = true;
      const fork = template.forkedFrom;
      if (fork?.asOf && !checkedForks.has(instance)) {
        checkedForks.add(instance);
        const anchor = seen.get(
          owned.resolveRef(canonicalStepRef(fork.storyId, fork.stepId)),
        );
        if (
          forkClockConflict(fork.asOf, anchor?.actual.step.asOf, fact.step.asOf)
        )
          throw new JourneyLineageError(
            path,
            `forkedFrom.asOf of '${template.id}' must be between the parent anchor and the first branch step after applying the rehearsal clock`,
          );
      }
      for (const input of template.inputs ?? []) {
        if (
          fact.storyId !== storyId ||
          fact.origin !== 'local' ||
          !inputs.has(canonicalStepRef(storyId, input.id))
        )
          throw new JourneyLineageError(
            path,
            `unbound input '${fact.storyId}#${input.id}'`,
          );
        const provided = inputs.get(
          canonicalStepRef(storyId, input.id),
        )!.actual;
        if (
          after(provided, fact) &&
          [
            ...fact.step.basedOn,
            ...Object.values(fact.step.pathParameters ?? {}).map(
              ({ stepRef }) => stepRef,
            ),
          ].some(
            (ref) =>
              fact.resolveRef(ref) === canonicalStepRef(storyId, input.id),
          )
        )
          throw new JourneyLineageError(
            path,
            `input '${input.id}' is later than '${canonical}'`,
          );
      }
      const entityRef = fact.step.workObjectRef;
      const entry = bindings.get(canonical);
      if (!isStoryEvidenceSlot(entities.get(entityRef))) {
        steps.push(owned);
        seen.set(owned.ref, { actual: owned, entityRef });
        continue;
      }
      if (!entry)
        throw new JourneyLineageError(
          path,
          `unbound evidence role slot '${canonical}'`,
        );
      used.add(canonical);
      const { binding, index } = entry;
      const bindingPath = ['roleBindings', index];
      const provider = stories.get(binding.providerStoryId)!;
      const inputFacts = new Map<string, ProvidedFact>();
      for (const input of provider.inputs ?? []) {
        const from = binding.inputBindings?.[input.id];
        const resolved = from && fact.resolveRef(from);
        const source = resolved
          ? (inputs.get(resolved) ?? seen.get(qualify(resolved)))
          : undefined;
        if (
          !source ||
          source.entityRef !== input.entityRef ||
          after(source.actual, fact)
        )
          throw new JourneyLineageError(
            [...bindingPath, 'inputBindings', input.id],
            `input '${input.id}' needs a preceding '${input.entityRef}' at or before '${canonical}'`,
          );
        inputFacts.set(canonicalStepRef(provider.id, input.id), source);
      }
      const namespace = `${scope}${instance}/@${binding.alias ?? fact.step.id}/`;
      if (namespaces.has(namespace))
        throw new JourneyLineageError(
          [...bindingPath, 'alias'],
          `duplicate journey call namespace '${namespace}'`,
        );
      namespaces.add(namespace);
      active.add(fact.storyId);
      expand(
        provider.id,
        namespace,
        [
          ...stack,
          {
            parentStoryId: fact.storyId,
            slotStepId: fact.step.id,
            roleEntityRef: entityRef,
          },
        ],
        inputFacts,
        bindingPath,
        fact.rehearsal?.timeShiftMs,
        fact.instanceLabel,
        fact.rehearsal !== undefined,
      );
      if (fact.storyId !== storyId) active.delete(fact.storyId);
      const returned = seen.get(
        `${namespace}${canonicalStepRef(provider.id, binding.returnStepId)}`,
      )?.actual;
      if (!returned || after(returned, fact))
        throw new JourneyLineageError(
          [...bindingPath, 'returnStepId'],
          `return must be available at or before '${canonical}'`,
        );
      redirects.set(owned.ref, returned.ref);
      seen.set(owned.ref, { actual: returned, entityRef });
    }
    active.delete(storyId);
  }

  expand(root.id, '', [], new Map(), ['rootStoryId']);
  for (const [ref, { path }] of prerequisites)
    if (!usedPrerequisites.has(ref))
      throw new JourneyLineageError(
        [...path, 'targetRef'],
        `unreachable prerequisite '${ref}'`,
      );
  const clockConflict = findRehearsalClockConflict(steps);
  if (clockConflict)
    throw new JourneyLineageError(['rootStoryId'], clockConflict);
  for (const [ref, { index }] of bindings)
    if (!used.has(ref))
      throw new JourneyLineageError(
        ['roleBindings', index, 'slotStepRef'],
        `unreachable slot '${ref}'`,
      );
  const domainPrerequisites = journey.prerequisites?.map((id, i) => {
    const story = document.domainStories?.find((story) => story.id === id);
    if (!story)
      throw new JourneyLineageError(
        ['prerequisites', i],
        `unknown domain story '${id}'`,
      );
    return story;
  });
  return {
    steps,
    fixtures,
    ...(domainPrerequisites?.length && { domainPrerequisites }),
    ...(exception ? { exception: true as const } : {}),
  };
}
