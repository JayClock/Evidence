import { z, type RefinementCtx } from 'zod';
import type { DomainModelDocument } from '../model/document.js';
import type { EntityAST } from '../model/entity.js';
import { HTTP_VALUE_SCHEMAS } from '../primitives/httpValueSchemas.js';
import { isCreatableDomainParticipant } from '../queries/domainParticipant.js';
import { isStoryWorkObject } from '../queries/storyWorkObject.js';
import {
  StoryTimestampSchema,
  type StoryFixtureAST,
  type StoryStepAST,
} from '../model/story.js';
import {
  canonicalStepRef,
  storyLineageFixtures,
  storyLineageSteps,
  type OwnedStoryFixture,
  type OwnedStoryStep,
} from '../queries/storyLineage.js';
import type { ValidationCode } from './errors.js';

const storyValueSchemas = {
  ...HTTP_VALUE_SCHEMAS,
  date: z.string().date(),
  timestamp: StoryTimestampSchema,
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
): void {
  for (const [name, value] of Object.entries(values)) {
    const attribute = entity.attributes?.find((item) => item.name === name);
    if (
      !attribute ||
      !storyValueSchemas[attribute.valueType ?? 'dynamic'].safeParse(value)
        .success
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
  ctx: RefinementCtx,
): void {
  const stories = new Map(document.stories.map((story) => [story.id, story]));
  const entities = new Map(
    document.entities.map((entity) => [entity.id, entity]),
  );
  const rules = new Map(document.rules.map((rule) => [rule.id, rule]));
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
    let lineage: OwnedStoryStep[];
    let fixtures: OwnedStoryFixture[];
    try {
      lineage = storyLineageSteps(stories, story.id);
      fixtures = storyLineageFixtures(stories, story.id);
    } catch (error) {
      report('story.fork', ['forkedFrom'], String(error));
      continue;
    }
    const preceding = new Map<string, StoryStepAST | StoryFixtureAST>();
    for (const { storyId, fixture } of fixtures) {
      let valid = true;
      const issue: Report = (code, path, message) => {
        valid = false;
        if (storyId === story.id)
          report(
            code,
            ['fixtures', story.fixtures!.indexOf(fixture), ...path],
            message,
          );
      };
      const entity = entities.get(fixture.workObjectRef);
      if (!isCreatableDomainParticipant(entity, entities))
        issue(
          'story.reference',
          ['workObjectRef'],
          `expected a creatable Domain participant at '${fixture.workObjectRef}'`,
        );
      else validateValues(entity, fixture.values, issue);
      if (
        fixture.actorRef &&
        entities.get(fixture.actorRef)?.category !== 'role'
      )
        issue(
          'story.reference',
          ['actorRef'],
          `expected a role at '${fixture.actorRef}'`,
        );
      const check = (ref: string, location: (string | number)[]) => {
        const source = preceding.get(canonicalStepRef(storyId, ref));
        if (!source || !isEarlier(source, fixture))
          issue(
            'story.dependency',
            location,
            `'${ref}' must reference a preceding fixture at or before this business clock`,
          );
      };
      fixture.dependsOn?.forEach((ref, i) => check(ref, ['dependsOn', i]));
      for (const [name, source] of Object.entries(fixture.pathParameters ?? {}))
        check(source.stepRef, ['pathParameters', name, 'stepRef']);
      if (valid) preceding.set(canonicalStepRef(storyId, fixture.id), fixture);
    }
    for (const { storyId, step } of lineage) {
      if (storyId === story.id) {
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
          validateValues(entity, step.values, issue);
          const rejected = step.expect?.capabilityError;
          if (rejected) {
            const role = document.entities.find(
              (e) => e.key === rejected.roleKey,
            );
            const op =
              role?.category === 'role' &&
              role.capabilities?.find((o) => o.name === rejected.operation);
            const error =
              op && op.errors.find((e) => e.code === rejected.errorCode);
            const bound = entity.attributes?.some(
              ({ source }) =>
                source?.kind === 'capability-output' &&
                source.roleRef === role?.id &&
                source.operation === rejected.operation,
            );
            if (!bound || !error || error.httpStatus !== step.expectedStatus)
              issue(
                'story.reference',
                ['expect', 'capabilityError'],
                'Expected capability error must match a bound operation, declared code and HTTP status.',
              );
          }
        }
        const check = (ref: string, location: (string | number)[]) => {
          const source = preceding.get(canonicalStepRef(storyId, ref));
          if (
            !source ||
            ('sequence' in source && (source.expectedStatus ?? 200) >= 400) ||
            !isEarlier(source, step)
          )
            issue(
              'story.dependency',
              location,
              `'${ref}' must reference a preceding fixture or successful step at or before this business clock`,
            );
        };
        step.basedOn.forEach((ref, i) => check(ref, ['basedOn', i]));
        for (const [name, source] of Object.entries(step.pathParameters ?? {}))
          check(source.stepRef, ['pathParameters', name, 'stepRef']);
      }
      preceding.set(canonicalStepRef(storyId, step.id), step);
    }
  }
}
