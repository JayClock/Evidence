import { isDomainParticipant } from '../queries/domainParticipant.js';
import {
  equalJsonData,
  type DomainModelDocument,
  type StoryFixtureAST,
  type StoryStepAST,
  type EntityAST,
  type RuleAST,
} from '@evidence/schema';
import {
  isStoryWorkObject,
  isStoryEvidenceSlot,
} from '../queries/storyWorkObject.js';
import {
  storyLineage,
  storyRehearsalValues,
  type StoryCallFrame,
  buildStoryDependencyGraph,
  type StoryFactOrigin,
} from '../queries/storyLineage.js';
import { resolveJourneyLineage } from '../queries/journeyLineage.js';
import { createDomainGraph, type DomainGraph } from '../model/graph.js';
import { projectRehearsalFacts } from './rehearsalFacts.js';
import { storyStepInstanceId } from './storyStepInstanceId.js';
import { digestOf } from '../validation/modelDigest.js';
import type { FmCheckReport } from '../validation/fmCheck.js';
import type {
  FlowFixtureTrace,
  FlowScenarioTrace,
  FlowStepTrace,
  StepFingerprintInput,
} from './types.js';

export const computeStepHash = ({
  entityId,
  entityKind,
  actorRef,
  activity,
  targetActorRef,
  asOf,
  basedOn,
  values,
  derivedAssertions,
}: StepFingerprintInput): string =>
  digestOf({
    entityId,
    entityKind,
    actorRef,
    activity,
    targetActorRef,
    asOf,
    basedOn,
    values,
    derivedAssertions,
  });
export interface ResolvedStoryStep extends StoryStepAST {
  callStack?: readonly StoryCallFrame[];
  storyId: string;
  ref: string;
  origin: StoryFactOrigin;
  prerequisiteAlias?: string;
  instanceLabel?: string;
  actorInstanceName?: string;
  recipientInstanceName?: string;
}

export interface ResolvedStoryFixture extends StoryFixtureAST {
  callStack?: readonly StoryCallFrame[];
  storyId: string;
  ref: string;
  origin: StoryFactOrigin;
  prerequisiteAlias?: string;
  dependsOn: string[];
}

// Keep authored spelling and the scoped resolver off the serialized trace.
const referenceOrigins = new WeakMap<
  ResolvedStoryStep | ResolvedStoryFixture,
  {
    authored: StoryStepAST | StoryFixtureAST;
    resolve: (ref: string) => string;
  }
>();

export const storyReferenceOrigin = (
  source: ResolvedStoryStep | ResolvedStoryFixture,
) => referenceOrigins.get(source);

// Execution needs the authored inputs and captures, independently of the read projection.
const replaySteps = new WeakMap<FlowStepTrace, ResolvedStoryStep>();
const replayFixtures = new WeakMap<FlowFixtureTrace, ResolvedStoryFixture>();

export function storyReplaySource(
  trace: FlowStepTrace,
): ResolvedStoryStep | undefined;
export function storyReplaySource(
  trace: FlowFixtureTrace,
): ResolvedStoryFixture | undefined;
export function storyReplaySource(trace: FlowStepTrace | FlowFixtureTrace) {
  return 'stepId' in trace ? replaySteps.get(trace) : replayFixtures.get(trace);
}

function canonicalPathParameters(
  resolveRef: (ref: string) => string,
  pathParameters: StoryStepAST['pathParameters'],
): StoryStepAST['pathParameters'] {
  return (
    pathParameters &&
    Object.fromEntries(
      Object.entries(pathParameters).map(([name, source]) => [
        name,
        { ...source, stepRef: resolveRef(source.stepRef) },
      ]),
    )
  );
}

function replaceReplayIds(
  value: unknown,
  ids: ReadonlyMap<string, string> | undefined,
): unknown {
  if (typeof value === 'string') return ids?.get(value) ?? value;
  if (Array.isArray(value))
    return value.map((item) => replaceReplayIds(item, ids));
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        replaceReplayIds(item, ids),
      ]),
    );
  return value;
}

function expand(
  lineage: ReturnType<typeof storyLineage> & { exception?: true },
  entities: ReadonlyMap<string, EntityAST>,
  rules: readonly RuleAST[],
  fixturesOnly = false,
): {
  steps: ResolvedStoryStep[];
  fixtures: ResolvedStoryFixture[];
  exception?: true;
} {
  const sharedSeeds = new Map<string, ResolvedStoryFixture>();
  const redirects = new Map<string, string>();
  const replayIdByRef = new Map<
    string,
    readonly [authored: string, replayed: string]
  >();
  const dependenciesByRef = new Map<string, readonly string[]>();
  const fixtures: ResolvedStoryFixture[] = [];
  for (const { fixture, resolveRef, ...owner } of lineage.fixtures) {
    const resolve = (ref: string) =>
      redirects.get(resolveRef(ref)) ?? resolveRef(ref);
    const seed = {
      ...structuredClone(fixture),
      ...owner,
      dependsOn: (fixture.dependsOn ?? []).map(resolve),
      ...(fixture.pathParameters && {
        pathParameters: canonicalPathParameters(
          resolve,
          fixture.pathParameters,
        ),
      }),
    };
    const authoredId = seed.values.id;
    const previous =
      typeof authoredId === 'string' ? sharedSeeds.get(authoredId) : undefined;
    if (
      previous &&
      previous.workObjectRef === seed.workObjectRef &&
      equalJsonData(seed.values, previous.values) &&
      equalJsonData(seed.dependsOn, previous.dependsOn) &&
      equalJsonData(seed.pathParameters, previous.pathParameters)
    ) {
      redirects.set(seed.ref, previous.ref);
      continue;
    }
    if (typeof authoredId === 'string') {
      if (previous && owner.prerequisiteAlias) {
        const replayId = storyStepInstanceId(seed.ref, {});
        replayIdByRef.set(seed.ref, [authoredId, replayId]);
        seed.values.id = replayId;
      } else sharedSeeds.set(authoredId, seed);
    }
    fixtures.push(seed);
    referenceOrigins.set(seed, { authored: fixture, resolve });
    dependenciesByRef.set(seed.ref, [
      ...seed.dependsOn,
      ...Object.values(seed.pathParameters ?? {}).map(({ stepRef }) => stepRef),
    ]);
  }
  if (fixturesOnly) return { steps: [], fixtures };
  // The runner binds replayed IDs to actual response IDs. Follow resolved refs
  // rather than the display alias, which is shared by nested replay instances.
  const idsFor = (ref: string, value: unknown) => {
    const ids = new Map<string, string>();
    const ambiguous = new Set<string>();
    const pending = new Set(dependenciesByRef.get(ref));
    for (const dependency of pending) {
      for (const parent of dependenciesByRef.get(dependency) ?? [])
        pending.add(parent);
      const pair = replayIdByRef.get(dependency);
      if (!pair) continue;
      const [original, replayed] = pair;
      if (ids.has(original) && ids.get(original) !== replayed)
        ambiguous.add(original);
      ids.set(original, replayed);
    }
    for (const original of ambiguous) ids.delete(original);
    if (typeof value === 'string')
      ids.set(value, replayIdByRef.get(ref)?.[1] ?? value);
    return ids;
  };
  const steps = lineage.steps.map(
    ({ step, resolveRef, rehearsal, cast, ...owner }, index) => {
      const resolve = (ref: string) =>
        redirects.get(resolveRef(ref)) ?? resolveRef(ref);
      const dependencies = (step.basedOn ?? []).map(resolve);
      const pathParameters =
        step.pathParameters &&
        canonicalPathParameters(resolve, step.pathParameters);
      dependenciesByRef.set(owner.ref, [
        ...dependencies,
        ...Object.values(pathParameters ?? {}).map(({ stepRef }) => stepRef),
      ]);
      const copy = structuredClone(step);
      const values = rehearsal
        ? structuredClone(
            storyRehearsalValues(
              { step, rehearsal },
              entities.get(step.workObjectRef),
              rules,
            ),
          )
        : (copy.values ?? {});
      if (owner.prerequisiteAlias && typeof values.id === 'string')
        replayIdByRef.set(owner.ref, [
          values.id,
          storyStepInstanceId(owner.ref, {}),
        ]);
      // Without replay identities, traversing ancestors cannot change any value.
      const ids = replayIdByRef.size ? idsFor(owner.ref, values.id) : undefined;
      const actorInstanceName = cast?.find(
        ({ roleRef }) => roleRef === step.actorRef,
      )?.name;
      const recipientInstanceName = cast?.find(
        ({ roleRef }) => roleRef === step.targetActorRef,
      )?.name;
      const result = {
        ...copy,
        ...owner,
        ...(actorInstanceName && { actorInstanceName }),
        ...(recipientInstanceName && { recipientInstanceName }),
        sequence: index + 1,
        values: replaceReplayIds(values, ids) as StoryStepAST['values'],
        basedOn: dependencies,
        ...(copy.expect && {
          expect: replaceReplayIds(copy.expect, ids) as StoryStepAST['expect'],
        }),
        ...(pathParameters && { pathParameters }),
      };
      referenceOrigins.set(result, { authored: step, resolve });
      return result;
    },
  );
  return {
    steps,
    fixtures,
    ...(lineage.exception && { exception: lineage.exception }),
  };
}

export const resolveStory = (model: DomainModelDocument, storyId: string) =>
  expandStory(model, storyId);

const expandStory = (
  model: DomainModelDocument,
  storyId: string,
  fixturesOnly = false,
) =>
  expand(
    storyLineage(
      new Map(model.stories.map((story) => [story.id, story])),
      storyId,
    ),
    new Map(model.entities.map((entity) => [entity.id, entity])),
    model.rules,
    fixturesOnly,
  );
export const resolveJourney = (model: DomainModelDocument, journeyId: string) =>
  expand(
    resolveJourneyLineage(model, journeyId),
    new Map(model.entities.map((entity) => [entity.id, entity])),
    model.rules,
  );
export const resolveStorySteps = (
  model: DomainModelDocument,
  storyId: string,
) => resolveStory(model, storyId).steps;
export const resolveStoryFixtures = (
  model: DomainModelDocument,
  storyId: string,
) => expandStory(model, storyId, true).fixtures;

const unique = (values: (string | undefined)[]): string[] =>
  [
    ...new Set(values.filter((value): value is string => value !== undefined)),
  ].sort();
/** Reuse findings across authored flows and repeated instances of the same work object. */
export function indexAuthoredTraceGaps(
  graph: DomainGraph,
  report?: Pick<FmCheckReport, 'gaps'>,
): (entityId: string) => readonly string[] {
  const gapsBySubject = new Map<string, string[]>();
  for (const gap of report?.gaps ?? []) {
    const subject = gap.split(':', 1)[0]!;
    const gaps = gapsBySubject.get(subject);
    if (gaps) gaps.push(gap);
    else gapsBySubject.set(subject, [gap]);
  }
  const noGaps: readonly string[] = [];
  if (!gapsBySubject.size) return () => noGaps;
  const byEntity = new Map<string, readonly string[]>();
  return (entityId) => {
    const cached = byEntity.get(entityId);
    if (cached) return cached;
    const entity = graph.getEntity(entityId);
    if (!entity || !isStoryWorkObject(entity)) return noGaps;
    const subjects = unique([
      entityId,
      entity.contextRef,
      ...(entity.attributes ?? []).map(({ name }) => `${entityId}.${name}`),
    ]);
    const gaps = unique(
      subjects.flatMap((key) => gapsBySubject.get(key) ?? []),
    );
    byEntity.set(entityId, gaps);
    return gaps;
  };
}

export function resolveStoryTraces(
  model: DomainModelDocument,
  report?: Pick<FmCheckReport, 'gaps'>,
  domainGraph = createDomainGraph(model),
): FlowScenarioTrace[] {
  const stories = new Map(model.stories.map((story) => [story.id, story]));
  const entities = new Map(model.entities.map((entity) => [entity.id, entity]));
  const stepGaps = indexAuthoredTraceGaps(domainGraph, report);
  const ordered = [...stories.values()].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
  const graph = buildStoryDependencyGraph(ordered);
  const entries = ordered.map((story) => ({
    story,
    flowId: story.id,
    title: story.title,
    journey: false,
    resolved: expand(
      storyLineage(stories, story.id, graph),
      entities,
      model.rules,
    ),
  }));
  for (const journey of model.journeys) {
    const story = stories.get(journey.rootStoryId);
    if (!story) continue;
    try {
      entries.push({
        story,
        flowId: journey.id,
        title: journey.title,
        journey: true,
        resolved: expand(
          resolveJourneyLineage(model, journey.id),
          entities,
          model.rules,
        ),
      });
    } catch {
      // Invalid drafts still expose their individual stories for editing.
    }
  }
  return entries.map(({ story, flowId, title, journey, resolved }) => {
    const rehearsal = projectRehearsalFacts(domainGraph, resolved, true);
    const fixtures = resolved.fixtures.map((fixture): FlowFixtureTrace => {
      const entity = entities.get(fixture.workObjectRef);
      if (!isDomainParticipant(entity, entities))
        throw new Error(
          `Unknown fixture work object '${fixture.workObjectRef}' at '${fixture.ref}'`,
        );
      const trace: FlowFixtureTrace = {
        storyId: fixture.storyId,
        fixtureId: fixture.id,
        ref: fixture.ref,
        origin: fixture.origin,
        prerequisiteAlias: fixture.prerequisiteAlias,
        entityId: entity.id,
        entityLabel: entity.label,
        dependsOn: [
          ...new Set([
            ...fixture.dependsOn,
            ...Object.values(fixture.pathParameters ?? {}).map(
              (p) => p.stepRef,
            ),
          ]),
        ],
        values: fixture.values,
      };
      replayFixtures.set(trace, fixture);
      return trace;
    });
    const steps = resolved.steps.map((step): FlowStepTrace => {
      const entity = entities.get(step.workObjectRef);
      if (!isStoryWorkObject(entity))
        throw new Error(
          `Unknown work object '${step.workObjectRef}' at '${step.ref}'`,
        );
      const input: StepFingerprintInput = {
        entityId: entity.id,
        entityKind: entity.kind,
        actorRef: step.actorRef,
        activity: step.activity,
        targetActorRef: step.targetActorRef,
        asOf: step.asOf,
        basedOn: [
          ...new Set([
            ...step.basedOn,
            ...Object.values(step.pathParameters ?? {}).map((p) => p.stepRef),
          ]),
        ],
        values: step.values,
        derivedAssertions: step.expect,
      };
      const { values, receiptFields } = rehearsal.get(step.ref)!;
      const { actorInstanceName, recipientInstanceName } = step;
      const trace: FlowStepTrace = {
        ...input,
        values,
        ...(receiptFields && { receiptFields }),
        sequence: step.sequence,
        storyId: step.storyId,
        stepId: step.id,
        ...(step.callStack && { callStack: step.callStack }),
        ref: step.ref,
        origin: step.origin,
        prerequisiteAlias: step.prerequisiteAlias,
        ...(step.instanceLabel && { instanceLabel: step.instanceLabel }),
        ...(actorInstanceName && { actorInstanceName }),
        ...(recipientInstanceName && { recipientInstanceName }),
        stepHash: computeStepHash(input),
        entityLabel: entity.label,
        contextRef: entity.contextRef,
        responsibleRoleRef:
          entity.category === 'evidence'
            ? entity.responsibleRoleRef
            : undefined,
        narration: step.narration,
        gaps: stepGaps(entity.id),
      };
      replaySteps.set(trace, step);
      return trace;
    });
    return {
      source: 'authored',
      flowId,
      flowTitle: title,
      ...(journey && { journey: true }),
      ...(journey && resolved.exception && { exception: true }),
      ...(!journey &&
        steps.some(
          (step) =>
            stories.get(step.storyId)?.inputs?.length ||
            isStoryEvidenceSlot(entities.get(step.entityId)),
        ) && { fragment: true }),
      kind: story.kind,
      primaryContextRef: story.primaryContextRef,
      prerequisites: story.prerequisites,
      forkedFrom: story.forkedFrom,
      involvedContextRefs: unique(steps.map((s) => s.contextRef)),
      involvedRoleRefs: unique(
        steps.flatMap((step) => [
          step.actorRef,
          step.targetActorRef,
          step.responsibleRoleRef,
        ]),
      ),
      fixtures,
      steps,
      traceDigest: digestOf({
        fixtures: fixtures.map(
          ({ storyId, fixtureId, entityId, dependsOn, values }) => [
            storyId,
            fixtureId,
            entityId,
            dependsOn,
            values,
          ],
        ),
        steps: steps.map((s) => [s.ref, s.stepHash]),
      }),
    };
  });
}
