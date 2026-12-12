import { z, type RefinementCtx } from 'zod';
import type { DomainModelDocument } from '../model/document.js';
import {
  isContractContext,
  isEvidenceEntity,
  isFulfillmentRequest,
  isPreContractContext,
  type EntityAST,
} from '../model/entity.js';
import { HTTP_VALUE_SCHEMAS } from '../primitives/httpValueSchemas.js';
import { isDomainParticipant } from '../queries/domainParticipant.js';
import { isStoryWorkObject } from '../queries/storyWorkObject.js';
import { type StoryFixtureAST, type StoryStepAST } from '../model/story.js';
import {
  buildStoryDependencyGraph,
  findRehearsalClockConflict,
  forkClockConflict,
  isStoryRehearsalInput,
  storyLineage,
  storyRehearsalValues,
  type OwnedStoryStep,
} from '../queries/storyLineage.js';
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

export function validateStoryInstanceValues(
  steps: readonly OwnedStoryStep[],
  document: DomainModelDocument,
  entities: ReadonlyMap<string, EntityAST>,
  report: Report,
): void {
  for (const fact of steps) {
    const { ref, step, rehearsal } = fact;
    const entity = entities.get(step.workObjectRef);
    if (!rehearsal || !entity) continue;
    const reportValue: Report = (code, path, message) =>
      report(code, path, `story instance '${ref}': ${message}`);
    try {
      storyRehearsalValues(fact, entity, document.rules);
    } catch (error) {
      reportValue('story.value', ['asOf'], String(error));
    }
    const values = rehearsal.values;
    if (!values) continue;
    validateValues(entity, values, reportValue);
    for (const name of Object.keys(values)) {
      const attribute = entity.attributes?.find((item) => item.name === name);
      if (!attribute) continue;
      if (!isStoryRehearsalInput(entity, attribute, document.rules))
        reportValue(
          'story.value',
          ['values', name],
          `cannot override '${name}': expected a free input field`,
        );
    }
  }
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
  const remedySources = new Set(
    document.relationships
      .filter(
        (edge) =>
          edge.flowKind === 'breach_compensation' ||
          edge.flowKind === 'escalation',
      )
      .map((edge) => edge.sourceRef),
  );
  const dependencyGraph = buildStoryDependencyGraph(document.stories);
  for (const [position, story] of document.stories.entries()) {
    const report: Report = (code, path, message) =>
      ctx.addIssue({
        code: 'custom',
        path: ['stories', position, ...path],
        message,
        params: { validationCode: code, objectId: story.id },
      });
    for (const [index, edge] of (story.prerequisites ?? []).entries())
      if (edge.instanceOverrides)
        warn?.(
          position,
          'story.shape',
          ['prerequisites', index, 'instanceOverrides'],
          'Story instanceOverrides is deprecated. Use journey prerequisiteBindings.',
          story.id,
        );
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
    const context = entities.get(story.primaryContextRef);
    if (!isContractContext(context) && !isPreContractContext(context))
      report(
        'story.reference',
        ['primaryContextRef'],
        `expected a Contract or Pre-contract Context at '${story.primaryContextRef}'`,
      );
    const inputs = new Set<string>();
    for (const [index, input] of (story.inputs ?? []).entries()) {
      const entity = entities.get(input.entityRef);
      if (!isStoryWorkObject(entity))
        report(
          'story.reference',
          ['inputs', index, 'entityRef'],
          'expected an evidence work object for this input',
        );
      inputs.add(`${story.id}#${input.id}`);
    }
    if (story.kind === 'breach_branch' && !isContractContext(context))
      report(
        'story.fork',
        ['primaryContextRef'],
        'a breach branch requires a Contract Context',
      );
    const fork = story.forkedFrom;
    if (fork) {
      const parent = stories.get(fork.storyId);
      if (parent?.primaryContextRef !== story.primaryContextRef)
        report(
          'story.fork',
          ['forkedFrom', 'storyId'],
          'a breach branch must fork within its own context',
        );
      const anchor = parent?.steps.find((step) => step.id === fork.stepId);
      const evidence = anchor && entities.get(anchor.workObjectRef);
      if (
        anchor &&
        (!isEvidenceEntity(evidence) ||
          (!isFulfillmentRequest(evidence) && !remedySources.has(evidence.id)))
      )
        report(
          'story.fork',
          ['forkedFrom', 'stepId'],
          'expected a fulfillment request or evidence with an outgoing compensation or escalation reference',
        );
      if (fork.asOf && anchor) {
        const first = story.steps.toSorted(
          (a, b) => a.sequence - b.sequence,
        )[0];
        if (forkClockConflict(fork.asOf, anchor.asOf, first?.asOf))
          report(
            'story.fork',
            ['forkedFrom', 'asOf'],
            'forkedFrom.asOf must be between the parent anchor and the first branch step',
          );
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
    const clockConflict = findRehearsalClockConflict(lineage.steps);
    if (clockConflict)
      report('story.dependency', ['prerequisites'], clockConflict);
    validateStoryInstanceValues(
      lineage.steps,
      document,
      entities,
      (code, path, message) =>
        report(code, ['prerequisites', ...path], message),
    );
    const stepRefs = new Set(lineage.steps.map(({ ref }) => ref));
    if (story.kind === 'primary') {
      for (const [index, edge] of (story.prerequisites ?? []).entries()) {
        const upstream = stories.get(edge.storyId);
        if (
          upstream?.kind !== 'breach_branch' ||
          upstream.primaryContextRef === story.primaryContextRef
        )
          continue;
        const prefix = edge.alias ?? edge.storyId;
        const evidence = new Set(
          upstream.steps
            .filter((step) =>
              isEvidenceEntity(entities.get(step.workObjectRef)),
            )
            .map((step) => `${prefix}#${step.id}`)
            .filter((ref) => stepRefs.has(ref)),
        );
        if (
          !story.steps.some(
            (step) =>
              step.basedOn.some((ref) => evidence.has(ref)) ||
              Object.values(step.pathParameters ?? {}).some(({ stepRef }) =>
                evidence.has(stepRef),
              ),
          )
        )
          warn?.(
            position,
            'story.dependency',
            ['prerequisites', index],
            `cross-context remedy must cite evidence from breach branch '${prefix}' in basedOn or pathParameters`,
            story.id,
          );
      }
    }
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
            `expected evidence or an evidence role at '${step.workObjectRef}'`,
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
          if (entity.contextRef !== story.primaryContextRef)
            issue(
              'story.reference',
              ['workObjectRef'],
              `work object '${entity.id}' is outside the story's primary context`,
            );
        }
        const check = (ref: string, location: (string | number)[]) => {
          const resolved = resolveRef(ref);
          if (inputs.has(resolved)) return;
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
        if (entity?.category !== 'role' && !Object.keys(step.values).length)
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
