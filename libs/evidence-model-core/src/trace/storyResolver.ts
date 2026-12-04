import {
  canonicalStepRef,
  isCreatableDomainParticipant,
  isStoryWorkObject,
  storyLineageFixtures,
  storyLineageSteps,
  type DomainModelDocument,
  type DomainStoryAST,
  type StoryKind,
  type StoryFixtureAST,
  type StoryStepAST,
} from '@evidence-poc/evidence-schema';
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
  expectedStatus,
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
    expectedStatus,
  });
export interface ResolvedStoryStep extends StoryStepAST {
  storyId: string;
  ref: string;
  inherited: boolean;
}

export interface ResolvedStoryFixture extends StoryFixtureAST {
  storyId: string;
  ref: string;
  inherited: boolean;
  dependsOn: string[];
}

function canonicalPathParameters(
  storyId: string,
  pathParameters: StoryStepAST['pathParameters'],
): StoryStepAST['pathParameters'] {
  return (
    pathParameters &&
    Object.fromEntries(
      Object.entries(pathParameters).map(([name, source]) => [
        name,
        { ...source, stepRef: canonicalStepRef(storyId, source.stepRef) },
      ]),
    )
  );
}

function expand(
  stories: ReadonlyMap<string, DomainStoryAST>,
  id: string,
): ResolvedStoryStep[] {
  return storyLineageSteps(stories, id).map(({ storyId, step }, index) => ({
    ...structuredClone(step),
    storyId,
    ref: canonicalStepRef(storyId, step.id),
    inherited: storyId !== id,
    sequence: index + 1,
    basedOn: (step.basedOn ?? []).map((ref) => canonicalStepRef(storyId, ref)),
    ...(step.pathParameters && {
      pathParameters: canonicalPathParameters(storyId, step.pathParameters),
    }),
  }));
}

export const resolveStorySteps = (
  model: DomainModelDocument,
  storyId: string,
) => expand(new Map(model.stories.map((story) => [story.id, story])), storyId);

export function resolveStoryFixtures(
  model: DomainModelDocument,
  id: string,
): ResolvedStoryFixture[] {
  const stories = new Map(model.stories.map((story) => [story.id, story]));
  return storyLineageFixtures(stories, id).map(({ storyId, fixture }) => ({
    ...structuredClone(fixture),
    storyId,
    ref: canonicalStepRef(storyId, fixture.id),
    inherited: storyId !== id,
    dependsOn: (fixture.dependsOn ?? []).map((ref) =>
      canonicalStepRef(storyId, ref),
    ),
    ...(fixture.pathParameters && {
      pathParameters: canonicalPathParameters(storyId, fixture.pathParameters),
    }),
  }));
}

export const isBusinessStory = (story: { kind: StoryKind }) =>
  story.kind !== 'negative';

export const isBusinessStep = (step: Pick<StoryStepAST, 'expectedStatus'>) =>
  (step.expectedStatus ?? 200) < 400;

/** A rejected attempt creates no business facts. Keep authored refs, but number only
 * the steps that can be visited on the business canvas and in its script. */
export function businessStorySteps(
  steps: readonly ResolvedStoryStep[],
  stories: readonly DomainStoryAST[],
) {
  const excluded = new Set(
    stories.filter((s) => !isBusinessStory(s)).map((s) => s.id),
  );
  return steps
    .filter((step) => isBusinessStep(step) && !excluded.has(step.storyId))
    .map((step, i) => ({ ...step, sequence: i + 1 }));
}

const unique = (values: (string | undefined)[]): string[] =>
  [
    ...new Set(values.filter((value): value is string => value !== undefined)),
  ].sort();
export function resolveStoryTraces(
  model: DomainModelDocument,
  report?: Pick<FmCheckReport, 'gaps'>,
  scope: 'all' | 'business' = 'all',
): FlowScenarioTrace[] {
  const stories = new Map(model.stories.map((story) => [story.id, story]));
  const entities = new Map(model.entities.map((entity) => [entity.id, entity]));
  const gapsBySubject = new Map<string, string[]>();
  for (const gap of report?.gaps ?? []) {
    const subject = gap.split(':', 1)[0];
    gapsBySubject.set(subject, [...(gapsBySubject.get(subject) ?? []), gap]);
  }
  const ordered = [...stories.values()].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
  const visible =
    scope === 'business' ? ordered.filter(isBusinessStory) : ordered;
  return visible.map((story) => {
    const flowId = story.id;
    const fixtures = resolveStoryFixtures(model, flowId).map(
      (fixture): FlowFixtureTrace => {
        const entity = entities.get(fixture.workObjectRef);
        if (!isCreatableDomainParticipant(entity, entities))
          throw new Error(
            `Unknown fixture work object '${fixture.workObjectRef}' at '${fixture.ref}'`,
          );
        return {
          storyId: fixture.storyId,
          fixtureId: fixture.id,
          ref: fixture.ref,
          inherited: fixture.inherited,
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
          actorRef: fixture.actorRef,
          asOf: fixture.asOf,
          values: fixture.values,
        };
      },
    );
    const resolved = expand(stories, flowId);
    const visits =
      scope === 'business'
        ? businessStorySteps(resolved, model.stories)
        : resolved;
    const steps = visits.map((step): FlowStepTrace => {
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
        expectedStatus: step.expectedStatus,
      };
      const subjects = unique([
        entity.id,
        entity.contextRef,
        ...(entity.attributes ?? []).map((a) => `${entity.id}.${a.name}`),
      ]);
      return {
        ...input,
        sequence: step.sequence,
        storyId: step.storyId,
        stepId: step.id,
        inherited: step.inherited,
        stepHash: computeStepHash(input),
        entityLabel: entity.label,
        contextRef: entity.contextRef,
        responsibleRoleRef: entity.responsibleRoleRef,
        narration: step.narration,
        gaps: unique(subjects.flatMap((key) => gapsBySubject.get(key) ?? [])),
      };
    });
    return {
      flowId,
      flowTitle: story.title,
      kind: story.kind,
      forkedFrom: story.forkedFrom,
      involvedContextRefs: unique(steps.map((s) => s.contextRef)),
      involvedRoleRefs: unique(
        steps.flatMap((s) => [
          s.actorRef,
          s.targetActorRef,
          s.responsibleRoleRef,
        ]),
      ),
      fixtures,
      steps,
      traceDigest: digestOf({
        fixtures: fixtures.map(
          ({ storyId, fixtureId, entityId, asOf, dependsOn, values }) => [
            storyId,
            fixtureId,
            entityId,
            asOf,
            dependsOn,
            values,
          ],
        ),
        steps: steps.map((s) => [s.storyId, s.stepId, s.stepHash]),
      }),
    };
  });
}
