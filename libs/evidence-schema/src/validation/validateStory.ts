import { z, type RefinementCtx } from 'zod';
import type { DomainModelDocument } from '../model/document.js';
import { isContractContext, type EntityAST } from '../model/entity.js';
import { HTTP_VALUE_SCHEMAS } from '../primitives/httpValueSchemas.js';
import { isDomainParticipant } from '../queries/domainParticipant.js';
import { isStoryWorkObject } from '../queries/storyWorkObject.js';
import { type StoryFixtureAST, type StoryStepAST } from '../model/story.js';
import {
  buildStoryDependencyGraph,
  storyLineage,
} from '../queries/storyLineage.js';
import { signingContextsOf } from './validateRelationship.js';
import {
  channelSubjectInputs,
  isChannelEvidence,
  type ChannelSubjectInput,
} from '../queries/channelNegotiation.js';
import { TimestampSchema } from '../primitives/json.js';
import type { ValidationCode } from './errors.js';

const storyValueSchemas = {
  ...HTTP_VALUE_SCHEMAS,
  date: z.iso.date(),
  timestamp: TimestampSchema,
};

type Report = (
  code: ValidationCode,
  path: (string | number)[],
  message: string,
) => void;

function validateValues(
  entity: EntityAST,
  values: StoryStepAST['values'],
  report: Report,
  subjectInputs: readonly ChannelSubjectInput[] = [],
): void {
  for (const [name, value] of Object.entries(values)) {
    const attribute = entity.attributes?.find((item) => item.name === name);
    const subject = subjectInputs.find((input) => input.name === name);
    if (
      !(
        subject &&
        storyValueSchemas[
          subject.cardinality.max === 1 ? 'id' : 'list'
        ].safeParse(value).success
      ) &&
      (!attribute ||
        !storyValueSchemas[attribute.valueType ?? 'dynamic'].safeParse(value)
          .success)
    )
      report(
        'story.value',
        ['values', name],
        `unknown or invalid attribute '${entity.id}.${name}'`,
      );
  }
}

function isEarlier(
  source: { asOf?: string },
  target: { asOf?: string },
): boolean {
  return (
    !source.asOf ||
    !target.asOf ||
    Date.parse(source.asOf) <= Date.parse(target.asOf)
  );
}

export function validateStories(
  document: DomainModelDocument,
  ctx: Pick<RefinementCtx, 'addIssue'>,
  warn?: (
    storyIndex: number,
    code: ValidationCode,
    path: (string | number)[],
    message: string,
    storyId: string,
  ) => void,
): void {
  const stories = new Map(document.stories.map((story) => [story.id, story]));
  const entities = new Map(
    document.entities.map((entity) => [entity.id, entity]),
  );
  const rules = new Map(document.rules.map((rule) => [rule.id, rule]));
  const dependencyGraph = buildStoryDependencyGraph(document.stories);
  for (const [position, story] of document.stories.entries()) {
    const report: Report = (code, path, message) =>
      ctx.addIssue({
        code: 'custom',
        path: ['stories', position, ...path],
        message,
        params: { validationCode: code, objectId: story.id },
      });
    const trigger = story.forkedFrom?.triggerRuleRef;
    if (
      trigger &&
      !['breach', 'completion'].includes(rules.get(trigger)?.kind ?? '')
    )
      report(
        'story.fork',
        ['forkedFrom', 'triggerRuleRef'],
        `expected a breach or completion rule at '${trigger}'`,
      );
    if (!isContractContext(entities.get(story.primaryContextRef)))
      report(
        'story.reference',
        ['primaryContextRef'],
        `expected a Contract Context at '${story.primaryContextRef}'`,
      );
    const permittedContexts = new Set([story.primaryContextRef]);
    const supportingEvidence = new Set<string>();
    if (story.kind === 'primary') {
      for (const edge of document.relationships) {
        const signing = signingContextsOf(edge, (id) => entities.get(id));
        if (signing?.contractContextId === story.primaryContextRef)
          permittedContexts.add(signing.channelId);
        if (edge.kind !== 'plays_role') continue;
        const target = entities.get(edge.targetRef);
        const source = entities.get(edge.sourceRef);
        if (
          target?.category === 'role' &&
          target.kind === 'evidence' &&
          target.contextRef === story.primaryContextRef &&
          source?.category === 'evidence' &&
          source.contextRef &&
          isContractContext(entities.get(source.contextRef))
        )
          supportingEvidence.add(source.id);
      }
    }
    let lineage: ReturnType<typeof storyLineage>;
    try {
      lineage = storyLineage(stories, story.id, dependencyGraph);
    } catch (error) {
      report(
        'story.fork',
        [story.prerequisites?.length ? 'prerequisites' : 'forkedFrom'],
        String(error),
      );
      continue;
    }
    // A plays_role relationship does not license replaying the supporting
    // contract. Inline only the supplied credential and the steps it needs.
    const local = lineage.steps.filter(({ origin }) => origin === 'local');
    const byRef = new Map(local.map((fact) => [fact.ref, fact]));
    const closure = (roots: string[]) => {
      const reachable = new Set(roots);
      for (const ref of reachable) {
        const fact = byRef.get(ref);
        if (!fact) continue;
        const { step, resolveRef } = fact;
        for (const dependency of step.basedOn)
          reachable.add(resolveRef(dependency));
        for (const capture of Object.values(step.pathParameters ?? {}))
          reachable.add(resolveRef(capture.stepRef));
      }
      return reachable;
    };
    const contextOf = (id: string) => {
      const entity = entities.get(id);
      return isStoryWorkObject(entity) ? entity.contextRef : undefined;
    };
    const usedByPrimary = closure(
      local.flatMap(({ ref, step }) =>
        contextOf(step.workObjectRef) === story.primaryContextRef ? [ref] : [],
      ),
    );
    const witnesses = local.filter(
      ({ ref, step }) =>
        usedByPrimary.has(ref) && supportingEvidence.has(step.workObjectRef),
    );
    const support = new Set<string>();
    for (const witness of witnesses) {
      const context = contextOf(witness.step.workObjectRef);
      for (const ref of closure([witness.ref])) {
        const workObject = byRef.get(ref)?.step.workObjectRef;
        if (workObject && contextOf(workObject) === context) support.add(ref);
      }
    }
    const stepRefs = new Set(lineage.steps.map(({ ref }) => ref));
    const preceding = new Map<string, StoryStepAST | StoryFixtureAST>();
    for (const { origin, fixture, ref, resolveRef } of lineage.fixtures) {
      let valid = true;
      const issue: Report = (code, path, message) => {
        valid = false;
        if (origin === 'local')
          report(
            code,
            ['fixtures', story.fixtures!.indexOf(fixture), ...path],
            message,
          );
      };
      const entity = entities.get(fixture.workObjectRef);
      if (!isDomainParticipant(entity, entities))
        issue(
          'story.reference',
          ['workObjectRef'],
          `expected a participant owned by a Domain Context at '${fixture.workObjectRef}'`,
        );
      else validateValues(entity, fixture.values, issue);
      const check = (ref: string, location: (string | number)[]) => {
        const source = preceding.get(resolveRef(ref));
        if (!source)
          issue(
            'story.dependency',
            location,
            `'${ref}' must reference a preceding fixture`,
          );
      };
      fixture.dependsOn?.forEach((ref, i) => check(ref, ['dependsOn', i]));
      for (const [name, source] of Object.entries(fixture.pathParameters ?? {}))
        check(source.stepRef, ['pathParameters', name, 'stepRef']);
      if (valid) preceding.set(ref, fixture);
    }
    for (const { origin, step, ref, resolveRef } of lineage.steps) {
      if (origin === 'local') {
        const path = ['steps', story.steps.indexOf(step)];
        const issue: Report = (code, location, message) =>
          report(code, [...path, ...location], message);
        for (const field of ['actorRef', 'targetActorRef'] as const) {
          const role = step[field];
          if (role && entities.get(role)?.category !== 'role')
            issue('story.reference', [field], `expected a role at '${role}'`);
        }
        const entity = entities.get(step.workObjectRef);
        if (!isStoryWorkObject(entity))
          issue(
            'story.reference',
            ['workObjectRef'],
            `expected evidence at '${step.workObjectRef}'`,
          );
        else {
          if (warn)
            validateValues(
              entity,
              step.values,
              (code, location, message) =>
                warn(position, code, [...path, ...location], message, story.id),
              isChannelEvidence(entity)
                ? channelSubjectInputs(entity, document.relationships, entities)
                : [],
            );
          if (
            entity.contextRef &&
            story.kind === 'primary' &&
            !permittedContexts.has(entity.contextRef ?? '') &&
            !support.has(ref)
          )
            issue(
              'story.reference',
              ['workObjectRef'],
              `evidence '${entity.id}' is outside the primary contract and its signing or supporting contexts; reference an upstream story as a prerequisite`,
            );
        }
        const check = (ref: string, location: (string | number)[]) => {
          const resolved = resolveRef(ref);
          const source = preceding.get(resolved);
          const message = `'${ref}' must reference a preceding fixture or step at or before this business clock`;
          if (!source && !stepRefs.has(resolved))
            warn?.(
              position,
              'story.dependency',
              [...path, ...location],
              message,
              story.id,
            );
          else if (
            !source ||
            ('sequence' in source && !isEarlier(source, step))
          )
            issue('story.dependency', location, message);
        };
        if (!step.asOf)
          warn?.(
            position,
            'story.shape',
            [...path, 'asOf'],
            'business clock is not specified',
            story.id,
          );
        if (!Object.keys(step.values).length)
          warn?.(
            position,
            'story.value',
            [...path, 'values'],
            'no example values specified',
            story.id,
          );
        step.basedOn.forEach((ref, i) => check(ref, ['basedOn', i]));
        for (const [name, source] of Object.entries(step.pathParameters ?? {}))
          check(source.stepRef, ['pathParameters', name, 'stepRef']);
      }
      preceding.set(ref, step);
    }
  }
}
