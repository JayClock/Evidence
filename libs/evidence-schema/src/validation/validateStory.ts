import type { DomainModelDocument } from '../model/document.js';
import {
  isContractContext,
  isEvidenceEntity,
  isFulfillmentRequest,
  isPreContractContext,
  type EntityAST,
} from '../model/entity.js';

import { isDomainParticipant } from '../queries/domainParticipant.js';
import {
  isStoryEvidenceSlot,
  isStoryWorkObject,
} from '../queries/storyWorkObject.js';
import { type StoryFixtureAST, type StoryStepAST } from '../model/story.js';
import {
  buildStoryDependencyGraph,
  missingRemedyEvidence,
  forkClockConflict,
  deriveStoryStepInputs,
  isStoryValueOfType,
  storyStepObservations,
  validateStoryStepValues,
  storyLineage,
  storyRehearsalValues,
  type OwnedStoryStep,
} from '../queries/storyLineage.js';
import type { ValidationCode } from './errors.js';
import { addIssue, type IssueContext, type ModelIndex } from './modelIndex.js';

type Report = (
  code: ValidationCode,
  path: (string | number)[],
  message: string,
) => void;

function validateFixtureValues(
  entity: EntityAST,
  values: StoryFixtureAST['values'],
  report: Report,
): void {
  for (const [name, value] of Object.entries(values)) {
    const attribute = entity.attributes?.find((item) => item.name === name);
    if (!attribute || !isStoryValueOfType(value, attribute.valueType))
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
  outgoing: ModelIndex['outgoing'],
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
    if (!rehearsal.values) continue;
    const inputs = deriveStoryStepInputs(
      entity,
      document.rules,
      outgoing.get(entity.id) ?? [],
      entities,
    );
    for (const { kind, name, message } of validateStoryStepValues(
      inputs,
      rehearsal.values,
    ))
      if (kind === 'invalid')
        reportValue('story.value', ['values', name], message);
  }
}

export function validateStories(
  document: DomainModelDocument,
  outgoing: ModelIndex['outgoing'],
  ctx: IssueContext,
  warnings?: IssueContext,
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
  const escalationSources = new Set(
    document.relationships
      .filter(
        (edge) =>
          edge.kind === 'references' &&
          edge.flowKind === 'escalation' &&
          edge.terminalRemedyKind !== undefined &&
          isFulfillmentRequest(entities.get(edge.targetRef)),
      )
      .map((edge) => edge.sourceRef),
  );
  const dependencyGraph = buildStoryDependencyGraph(document.stories);
  for (const [position, story] of document.stories.entries()) {
    const report: Report = (code, path, message) =>
      addIssue(ctx, code, ['stories', position, ...path], message, story.id);
    const warn: Report | undefined =
      warnings &&
      ((code, path, message) =>
        addIssue(
          warnings,
          code,
          ['stories', position, ...path],
          message,
          story.id,
        ));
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
    for (const [index, edge] of (story.prerequisites ?? []).entries()) {
      const error = missingRemedyEvidence(
        story,
        edge,
        stories.get(edge.storyId)!,
        entities,
      );
      if (error) report('story.dependency', ['prerequisites', index], error);
    }
    // Templates are declared through input slots or delegated evidence roles in the lineage.
    const template = lineage.steps.some(
      ({ storyId, step }) =>
        !!stories.get(storyId)?.inputs?.length ||
        isStoryEvidenceSlot(entities.get(step.workObjectRef)),
    );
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
      else validateFixtureValues(entity, fixture.values, issue);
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
        else if (
          entity.category === 'evidence' &&
          entity.kind === 'other_evidence' &&
          !escalationSources.has(entity.id)
        )
          issue(
            'story.reference',
            ['workObjectRef'],
            `other_evidence '${entity.id}' cannot be a standalone story step unless it is an escalation hand-off; model independently emitted confirmations as fulfillment_confirmation, or keep external/supporting originals as referenced evidence without a story step`,
          );
        else {
          const inputs = deriveStoryStepInputs(
            entity,
            document.rules,
            outgoing.get(entity.id) ?? [],
            entities,
          );
          const observations = storyStepObservations(entity, document.rules);
          const draft = !step.asOf && !Object.keys(step.values).length;
          for (const { kind, name, message } of validateStoryStepValues(
            inputs,
            step.values,
            observations,
          )) {
            if (kind === 'missing' && (draft || template))
              warn?.(
                'story.input.required',
                [...path, 'values', name],
                message,
              );
            else
              issue(
                kind === 'missing' ? 'story.input.required' : 'story.value',
                ['values', name],
                message,
              );
          }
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
            warn?.('story.dependency', [...path, ...location], message);
          else if (
            !source ||
            ('sequence' in source && !isEarlier(source, step))
          )
            issue('story.dependency', location, message);
        };
        if (!step.asOf)
          warn?.(
            'story.shape',
            [...path, 'asOf'],
            'business clock is not specified',
          );
        if (entity?.category !== 'role' && !Object.keys(step.values).length)
          warn?.(
            'story.value',
            [...path, 'values'],
            'no example values specified',
          );
        step.basedOn.forEach((ref, i) => check(ref, ['basedOn', i]));
        for (const [name, source] of Object.entries(step.pathParameters ?? {}))
          check(source.stepRef, ['pathParameters', name, 'stepRef']);
      }
      preceding.set(ref, step);
    }
  }
}
