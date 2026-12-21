import type { DomainModelDocument } from '../model/document.js';
import {
  isContractContext,
  isEvidenceEntity,
  isFulfillmentRequest,
  isPreContractContext,
  timeAttributeOf,
  type EntityAST,
} from '../model/entity.js';

import {
  decisionRequestRef,
  isRuleClockBinding,
  type RuleAST,
} from '../model/rule.js';
import { isTimestampText } from '../primitives/json.js';
import { isDomainParticipant } from '../queries/domainParticipant.js';
import {
  isStoryEvidenceSlot,
  isTerminalHandoff,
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

function validateStoryObservations(
  step: StoryStepAST,
  entity: EntityAST | undefined,
  entities: ReadonlyMap<string, EntityAST>,
  report: Report,
): void {
  if (!step.observations) return;
  for (const [index, observation] of step.observations.entries()) {
    if (entities.get(observation.observerRef)?.category !== 'role')
      report(
        'story.reference',
        ['observations', index, 'observerRef'],
        `expected a role at '${observation.observerRef}'`,
      );
    if (
      observation.requirement === 'visible' &&
      !entity?.attributes?.some(({ name }) => name === observation.field)
    )
      report(
        'story.shape',
        ['observations', index, 'field'],
        `expected a field on story step object '${step.workObjectRef}' at '${observation.field}'`,
      );
  }
}

const observationGraph = (
  entities: ReadonlyMap<string, EntityAST>,
  outgoing: ModelIndex['outgoing'],
) => ({
  getEntity: (id: string) => entities.get(id),
  outgoing: (id: string) => outgoing.get(id) ?? [],
});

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
      storyStepObservations(
        entity,
        document.rules,
        observationGraph(entities, outgoing),
      ),
    ))
      if (kind === 'invalid')
        reportValue('story.value', ['values', name], message);
  }
}

function validateRemedyCause(
  fact: OwnedStoryStep,
  preceding: ReadonlyMap<string, OwnedStoryStep>,
  targets: ReadonlyMap<string, readonly (string | undefined)[]>,
  rules: ReadonlyMap<string, RuleAST>,
  entities: ReadonlyMap<string, EntityAST>,
  triggerRef: string | undefined,
  report: Report,
): boolean {
  if (!targets.size) return false;
  const causes = ({ step, resolveRef }: OwnedStoryStep) =>
    [
      ...step.basedOn,
      ...Object.values(step.pathParameters ?? {}).map(({ stepRef }) => stepRef),
    ].map(resolveRef);
  const requests: OwnedStoryStep[] = [];
  for (const ref of new Set(causes(fact))) {
    // The ancestry below handles a confirmation or other intermediate evidence.
    if (targets.has(preceding.get(ref)?.step.workObjectRef ?? ''))
      requests.push(preceding.get(ref)!);
  }
  if (!requests.length) {
    const pending = new Set(causes(fact));
    for (const ref of pending) {
      const parent = preceding.get(ref);
      if (!parent) continue;
      if (targets.has(parent.step.workObjectRef)) requests.push(parent);
      else for (const ancestor of causes(parent)) pending.add(ancestor);
    }
  }
  if (requests.length !== 1) return false;
  const request = requests[0]!;
  const requestRef = request.step.workObjectRef;
  const linked = targets
    .get(requestRef)
    ?.filter((ref): ref is string => ref !== undefined);
  const candidates = [...rules.values()].filter(
    (rule) => rule.kind === 'breach' && decisionRequestRef(rule) === requestRef,
  );
  if (
    !candidates.length ||
    (triggerRef &&
      (!candidates.some(({ id }) => id === triggerRef) ||
        (linked?.length && !linked.includes(triggerRef))))
  ) {
    report(
      'story.fork',
      ['basedOn'],
      triggerRef
        ? `remedy requires a breach rule for request '${request.ref}'; '${triggerRef}' does not decide it`
        : `remedy for request '${request.ref}' has no breach rule`,
    );
    return true;
  }
  const entity = entities.get(requestRef)!;
  const field = timeAttributeOf(entity, 'deadline');
  if (
    !field ||
    request.origin === 'prerequisite' ||
    request.rehearsal ||
    candidates.some((rule) => rule.trigger?.event !== 'on_deadline')
  )
    return true;
  const callerDeadline = deriveStoryStepInputs(
    entity,
    [...rules.values()],
    [],
    entities,
  ).some(({ name }) => name === field.name);
  const due = request.step.values[field.name];
  const at = fact.step.asOf;
  if (!callerDeadline || !isTimestampText(due) || !isTimestampText(at))
    return true;
  const elapsed = Date.parse(at) - Date.parse(due);
  if (elapsed > 0) return true;
  // Only a rule that can decide this remedy can delegate equality to CEL.
  const clockBound = candidates.some(
    (rule) =>
      (!triggerRef || rule.id === triggerRef) &&
      (!linked?.length || linked.includes(rule.id)) &&
      Object.entries(rule.bindings).some(([name, binding]) =>
        isRuleClockBinding(name, binding),
      ),
  );
  if (elapsed === 0 && clockBound) return true;
  const boundary = clockBound ? 'at or after' : 'strictly after';
  report(
    'story.fork',
    ['asOf'],
    `remedy for request '${request.ref}' at ${at} requires a time ${boundary} deadline ${due} (${candidates.map(({ id }) => id).join(', ')})`,
  );
  return true;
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
  const remedyTargets = new Map<string, Map<string, (string | undefined)[]>>();
  for (const edge of document.relationships) {
    if (
      edge.kind !== 'references' ||
      !isFulfillmentRequest(entities.get(edge.targetRef)) ||
      !(
        edge.flowKind === 'breach_compensation' ||
        (edge.flowKind === 'escalation' && edge.terminalRemedyKind)
      )
    )
      continue;
    const targets =
      remedyTargets.get(edge.sourceRef) ??
      new Map<string, (string | undefined)[]>();
    const links = targets.get(edge.targetRef) ?? [];
    links.push(edge.breachRuleRef);
    targets.set(edge.targetRef, links);
    remedyTargets.set(edge.sourceRef, targets);
  }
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
    const precedingSteps = new Map<string, OwnedStoryStep>();
    let firstRemedy = true;
    for (const fact of lineage.steps) {
      const { origin, step, ref, resolveRef } = fact;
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
        validateStoryObservations(step, entity, entities, issue);
        if (!isStoryWorkObject(entity))
          issue(
            'story.reference',
            ['workObjectRef'],
            `expected evidence or an evidence role at '${step.workObjectRef}'`,
          );
        else if (
          entity.category === 'evidence' &&
          entity.kind === 'other_evidence' &&
          !isTerminalHandoff(entity.id, outgoing.get(entity.id) ?? [], (ref) =>
            entities.get(ref),
          )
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
          const observations = storyStepObservations(
            entity,
            document.rules,
            observationGraph(entities, outgoing),
          );
          const draft = !step.asOf && !Object.keys(step.values).length;
          for (const { kind, name, message } of validateStoryStepValues(
            inputs,
            step.values,
            observations,
          )) {
            const code =
              kind === 'missing-observation'
                ? 'story.observation.required'
                : kind === 'missing'
                  ? 'story.input.required'
                  : 'story.value';
            // Tracing an existing confirmation and recording the simulated
            // receipt are separate edits. Compilation still requires the sample.
            const pendingReceipt =
              kind === 'missing-observation' &&
              entity.attributes?.some(
                (field) =>
                  field.name === name && field.source?.kind === 'reference',
              );
            if (kind !== 'invalid' && (draft || template || pendingReceipt))
              warn?.(code, [...path, 'values', name], message);
            else issue(code, ['values', name], message);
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
        const targets = remedyTargets.get(step.workObjectRef);
        if (
          targets &&
          validateRemedyCause(
            fact,
            precedingSteps,
            targets,
            rules,
            entities,
            firstRemedy ? trigger : undefined,
            issue,
          )
        )
          firstRemedy = false;
        step.basedOn.forEach((ref, i) => check(ref, ['basedOn', i]));
        for (const [name, source] of Object.entries(step.pathParameters ?? {}))
          check(source.stepRef, ['pathParameters', name, 'stepRef']);
      }
      preceding.set(ref, step);
      precedingSteps.set(ref, fact);
    }
  }
}
