import { z } from 'zod';
import { DirectedGraph } from 'graphology';
import { hasCycle, topologicalSort, willCreateCycle } from 'graphology-dag';
import {
  StoryTimeShiftPattern,
  type DomainStoryAST,
  type StoryFixtureAST,
  type StoryInstanceOverrides,
  type StoryPrerequisite,
  type StoryStepAST,
} from '../model/story.js';
import {
  isCelDurationText,
  isExactIntegerValue,
} from '../primitives/celScalarValues.js';
import { JSON_VALUE_SCHEMAS } from '../primitives/jsonValueSchemas.js';
import {
  equalJsonData,
  isTimestampText,
  TimestampSchema,
} from '../primitives/json.js';
import type { ValueType } from '../primitives/valueTypes.js';
import type { RelationshipAST } from '../model/relationship.js';
import { isTerminalHandoff } from './storyWorkObject.js';
import {
  channelSubjectInputs,
  isChannelEvidence,
} from './channelNegotiation.js';
import {
  isEvidenceEntity,
  type AttributeAST,
  type EntityAST,
} from '../model/entity.js';
import {
  isDerivationRule,
  ruleTargetsAttribute,
  type RuleAST,
} from '../model/rule.js';

type StepOverride = NonNullable<StoryInstanceOverrides['steps']>[string];
type ResolvedPrerequisite = StoryPrerequisite & {
  instanceOverrides?: StoryInstanceOverrides;
};
type OverrideResolver = (
  storyId: string,
  edge: StoryPrerequisite,
) => ResolvedPrerequisite;

export type StoryFactOrigin =
  | 'prerequisite'
  | 'fork_prefix'
  | 'delegated'
  | 'local';

export interface StoryCallFrame {
  readonly parentStoryId: string;
  readonly slotStepId: string;
  readonly roleEntityRef: string;
}

interface StoryFactOwner {
  storyId: string;
  ref: string;
  origin: StoryFactOrigin;
  prerequisiteAlias?: string;
  callStack?: readonly StoryCallFrame[];
  resolveRef: (ref: string) => string;
}

export interface OwnedStoryStep extends StoryFactOwner {
  step: StoryStepAST;
  instanceLabel?: string;
  rehearsal?: {
    authoredAsOf?: string;
    timeShiftMs: number;
    values?: StoryStepAST['values'];
  };
}

export interface OwnedStoryFixture extends StoryFactOwner {
  fixture: StoryFixtureAST;
}

/** A bare fact ID belongs to the story which authored the reference. */
export const canonicalStepRef = (storyId: string, stepRef: string): string =>
  stepRef.includes('#') ? stepRef : `${storyId}#${stepRef}`;

function timeShiftMilliseconds(duration: string): number {
  const parts = StoryTimeShiftPattern.exec(duration);
  if (!parts) throw new Error(`invalid story time shift '${duration}'`);
  const [, sign, days = '0', hours = '0', minutes = '0', seconds = '0'] = parts;
  const magnitude = Math.round(
    (+days * 86400 + +hours * 3600 + +minutes * 60 + +seconds) * 1000,
  );
  if (!Number.isSafeInteger(magnitude))
    throw new Error(`story time shift '${duration}' is out of range`);
  return sign === '-' ? -magnitude : magnitude;
}

function shiftStoryTimestamp(value: string, milliseconds: number): string {
  if (!milliseconds) return value;
  const date = new Date(Date.parse(value) + milliseconds);
  if (
    !Number.isFinite(date.getTime()) ||
    date.getUTCFullYear() < 0 ||
    date.getUTCFullYear() > 9999
  )
    throw new Error(`story time shift moves '${value}' out of range`);
  const shifted = date.toISOString();
  return shifted.endsWith('.000Z') ? `${shifted.slice(0, -5)}Z` : shifted;
}

export function applyStoryRehearsal(
  step: StoryStepAST,
  timeShiftMs: number,
  override?: StepOverride,
  replayInputsChanged = false,
): Pick<OwnedStoryStep, 'step' | 'rehearsal'> {
  if (!timeShiftMs && !override && !replayInputsChanged) return { step };
  const asOf =
    override?.asOf ??
    (step.asOf && shiftStoryTimestamp(step.asOf, timeShiftMs));
  return {
    step: { ...step, asOf },
    rehearsal: {
      authoredAsOf: step.asOf,
      timeShiftMs,
      values: override?.values,
    },
  };
}

const isDerivedStoryAttribute = (
  entity: EntityAST,
  attribute: AttributeAST,
  rules: readonly RuleAST[],
): boolean =>
  Boolean(attribute.derivedByRuleRef) ||
  rules.some(
    (rule) =>
      isDerivationRule(rule) &&
      ruleTargetsAttribute(rule, entity.id, attribute.name),
  );

export function isStoryRehearsalInput(
  entity: EntityAST,
  attribute: AttributeAST,
  rules: readonly RuleAST[],
): boolean {
  const source = attribute.source?.kind;
  return (
    attribute.name !== 'id' &&
    (source === undefined || source === 'fact') &&
    !isDerivedStoryAttribute(entity, attribute, rules)
  );
}

export interface StoryStepInput {
  name: string;
  valueType: ValueType;
  required: boolean;
  timeRole?: AttributeAST['timeRole'];
}

/** Caller facts, not the service clock, computed outputs, or instance identity. */
export function deriveStoryStepInputs(
  entity: EntityAST,
  rules: readonly RuleAST[],
  outgoingEdges: readonly RelationshipAST[],
  entities: Pick<ReadonlyMap<string, EntityAST>, 'get'>,
): StoryStepInput[] {
  if (entity.category === 'role') return [];
  const inputs = (entity.attributes ?? [])
    .filter(
      (field) =>
        isStoryRehearsalInput(entity, field, rules) &&
        field.timeRole !== 'occurrence' &&
        field.timeRole !== 'start',
    )
    .map(({ name, valueType, required, timeRole }) => ({
      name,
      valueType,
      required,
      ...(timeRole && { timeRole }),
    }));
  if (isChannelEvidence(entity)) {
    for (const { name, cardinality } of channelSubjectInputs(
      entity,
      outgoingEdges,
      entities,
    )) {
      inputs.push({
        name,
        valueType: cardinality.max === 1 ? 'id' : 'list',
        required: cardinality.min > 0,
      });
    }
  }
  return inputs;
}

const storyValueSchemas = {
  ...JSON_VALUE_SCHEMAS,
  date: z.iso.date(),
  timestamp: TimestampSchema,
};

export function isStoryValueOfType(value: unknown, type: ValueType): boolean {
  if (type === 'int' || type === 'uint')
    return isExactIntegerValue(value, type === 'uint');
  if (type === 'duration') return isCelDurationText(value);
  return storyValueSchemas[type].safeParse(value).success;
}

export interface StoryStepObservation extends StoryStepInput {
  source?: Extract<AttributeAST['source'], { kind: 'capability-output' }>;
}

const observationKey = (field: StoryStepObservation): string =>
  field.source
    ? JSON.stringify([
        field.source.roleRef,
        field.source.operation,
        field.source.output,
      ])
    : field.name;

export function copyObservedCapabilityAliases(
  observations: readonly StoryStepObservation[],
  values: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const expanded = { ...values };
  for (const aliases of Map.groupBy(
    observations.filter(({ source }) => source),
    observationKey,
  ).values()) {
    const observed = aliases.find(({ name }) => Object.hasOwn(values, name));
    if (observed)
      for (const { name } of aliases)
        if (!Object.hasOwn(expanded, name))
          expanded[name] = values[observed.name];
  }
  return expanded;
}

interface ObservationGraph {
  getEntity(ref: string): EntityAST | undefined;
  outgoing(ref: string): readonly RelationshipAST[];
}

/** An attached receipt has no command of its own. Observe the upstream
 * operation on the consuming confirmation, using the confirmation's alias. */
export function storyCapabilitySource(
  entity: EntityAST | undefined,
  field: AttributeAST,
  graph?: ObservationGraph,
) {
  const source = field.source;
  if (source?.kind === 'capability-output') return source;
  if (
    !graph ||
    source?.kind !== 'reference' ||
    entity?.category !== 'evidence' ||
    entity.kind !== 'fulfillment_confirmation'
  )
    return;
  const receipt = graph.getEntity(source.entityRef);
  if (
    receipt?.category !== 'evidence' ||
    receipt.kind !== 'other_evidence' ||
    receipt.contextRef !== entity.contextRef ||
    !graph
      .outgoing(entity.id)
      .some(
        (edge) =>
          edge.kind === 'references' &&
          edge.targetRef === receipt.id &&
          edge.targetCardinality?.max === 1,
      ) ||
    isTerminalHandoff(receipt.id, graph.outgoing(receipt.id), graph.getEntity)
  )
    return;
  const observed = receipt.attributes?.find((a) => a.name === source.attribute);
  if (
    observed?.source?.kind === 'capability-output' &&
    observed.valueType === field.valueType &&
    !observed.derivedByRuleRef
  )
    return observed.source;
  return undefined;
}

/** Observed IDs and capability results simulate the service, never the caller.
 * Unlike derived and referenced fields, these observations cannot be recomputed.
 */
export function storyStepObservations(
  entity: EntityAST,
  rules: readonly RuleAST[],
  graph?: ObservationGraph,
): StoryStepObservation[] {
  return (entity.attributes ?? []).flatMap<StoryStepObservation>((field) => {
    const { name, valueType, required } = field;
    const source = storyCapabilitySource(entity, field, graph);
    if (
      (!source && (name !== 'id' || field.source)) ||
      isDerivedStoryAttribute(entity, field, rules)
    )
      return [];
    return source
      ? [{ name, valueType, required, source }]
      : [{ name, valueType, required: false }];
  });
}

export interface StoryStepValueIssue {
  kind: 'missing' | 'missing-observation' | 'invalid';
  name: string;
  message: string;
}

export function validateStoryStepValues(
  inputs: readonly StoryStepInput[],
  values: StoryStepAST['values'],
  observations: readonly StoryStepObservation[] = [],
): StoryStepValueIssue[] {
  const fields = new Map(
    [...inputs, ...observations].map((input) => [input.name, input]),
  );
  const issues: StoryStepValueIssue[] = [];
  for (const [name, value] of Object.entries(values)) {
    const field = fields.get(name);
    if (!field)
      issues.push({
        kind: 'invalid',
        name,
        message: `unknown or non-input attribute '${name}'; use asOf for the step clock and expect for computed values`,
      });
    else if (!isStoryValueOfType(value, field.valueType))
      issues.push({
        kind: 'invalid',
        name,
        message: `invalid input '${name}': expected ${field.valueType}`,
      });
  }
  for (const { name, required, valueType } of inputs)
    if (required && !Object.hasOwn(values, name))
      issues.push({
        kind: 'missing',
        name,
        message: `missing required input '${name}' (${valueType})`,
      });
  for (const [, aliases] of Map.groupBy(observations, observationKey)) {
    const required = aliases.find((field) => field.required);
    const provided = aliases.filter(({ name }) => Object.hasOwn(values, name));
    if (required && !provided.length)
      issues.push({
        kind: 'missing-observation',
        name: required.name,
        message: `missing required capability observation '${required.name}' (${required.valueType}, ${required.source?.roleRef}.${required.source?.operation}.${required.source?.output}); add a simulated service output in values`,
      });
    for (const alias of provided.slice(1))
      if (!equalJsonData(values[alias.name], values[provided[0].name]))
        issues.push({
          kind: 'invalid',
          name: alias.name,
          message: `conflicting samples for the same capability output: '${provided[0].name}' and '${alias.name}'`,
        });
  }
  return issues;
}

export function storyRehearsalValues(
  { step, rehearsal }: Pick<OwnedStoryStep, 'step' | 'rehearsal'>,
  entity: EntityAST | undefined,
  rules: readonly RuleAST[],
): StoryStepAST['values'] {
  if (!rehearsal) return step.values ?? {};
  const values = { ...step.values, ...rehearsal.values };
  const delta =
    rehearsal.authoredAsOf && step.asOf
      ? Date.parse(step.asOf) - Date.parse(rehearsal.authoredAsOf)
      : rehearsal.timeShiftMs;
  if (!entity) return values;
  for (const attribute of entity.attributes ?? []) {
    const value = values[attribute.name];
    if (
      delta &&
      attribute.timeRole &&
      !Object.hasOwn(rehearsal.values ?? {}, attribute.name) &&
      isTimestampText(value) &&
      isStoryRehearsalInput(entity, attribute, rules)
    )
      values[attribute.name] = shiftStoryTimestamp(value, delta);
  }
  return values;
}

/** A cross-contract remedy must consume an actual, reachable branch receipt. */
export function missingRemedyEvidence(
  owner: DomainStoryAST,
  edge: StoryPrerequisite,
  provider: DomainStoryAST,
  entities: ReadonlyMap<string, EntityAST>,
  through = edge.stepId,
): string | undefined {
  if (
    owner.kind !== 'primary' ||
    provider.kind !== 'breach_branch' ||
    owner.primaryContextRef === provider.primaryContextRef
  )
    return;
  const key = edge.alias ?? edge.storyId;
  const cutoff = provider.steps.find((step) => step.id === through)?.sequence;
  const evidence = new Set<string>();
  for (const step of provider.steps) {
    if (cutoff !== undefined && step.sequence > cutoff) continue;
    if (!isEvidenceEntity(entities.get(step.workObjectRef))) continue;
    evidence.add(`${key}#${step.id}`);
    if (provider.id !== edge.storyId && edge.stepId && step.id === through)
      evidence.add(`${key}#${edge.stepId}`);
  }
  for (const step of owner.steps)
    if (
      step.basedOn.some((ref) => evidence.has(ref)) ||
      Object.values(step.pathParameters ?? {}).some(({ stepRef }) =>
        evidence.has(stepRef),
      )
    )
      return;
  return `cross-context remedy must cite evidence from breach branch '${key}' in basedOn or pathParameters`;
}

export function forkClockConflict(
  asOf: string,
  anchor?: string,
  first?: string,
): boolean {
  const instant = Date.parse(asOf);
  return (
    (anchor !== undefined && Date.parse(anchor) > instant) ||
    (first !== undefined && instant > Date.parse(first))
  );
}

export function findRehearsalClockConflict(
  steps: readonly OwnedStoryStep[],
): string | undefined {
  const preceding = new Map<string, OwnedStoryStep>();
  const changed = ({ step, rehearsal }: OwnedStoryStep) =>
    rehearsal && step.asOf !== rehearsal.authoredAsOf;
  for (const target of steps) {
    const asOf = target.step.asOf;
    if (asOf) {
      const dependencies = [
        ...target.step.basedOn,
        ...Object.values(target.step.pathParameters ?? {}).map(
          ({ stepRef }) => stepRef,
        ),
      ];
      for (const ref of dependencies) {
        const source = preceding.get(target.resolveRef(ref));
        if (
          source?.step.asOf &&
          (changed(source) || changed(target)) &&
          Date.parse(source.step.asOf) > Date.parse(asOf)
        )
          return `'${source.ref}' must occur at or before '${target.ref}' after applying the rehearsal clock`;
      }
    }
    preceding.set(target.ref, target);
  }
  return undefined;
}

function dependencies(story: DomainStoryAST): StoryPrerequisite[] {
  return [
    ...(story.prerequisites ?? []),
    ...(story.forkedFrom ? [story.forkedFrom] : []),
  ];
}

/** Edges point from a required story to its dependent; unknown nodes remain visible. */
export function buildStoryDependencyGraph(stories: Iterable<DomainStoryAST>) {
  const graph = new DirectedGraph({ allowSelfLoops: true });
  for (const story of stories) {
    graph.mergeNode(story.id);
    for (const edge of dependencies(story))
      graph.mergeEdge(edge.storyId, story.id);
  }
  return graph;
}

interface StoryInstance {
  story: DomainStoryAST;
  scope: string;
  key: string;
  origin: StoryFactOrigin;
  prerequisiteAlias?: string;
  throughSequence: number;
  forkCutoffSequence?: number;
  overrides?: StoryInstanceOverrides;
}

/** An explicit alias creates an isolated replay of the entire dependency subtree. */
export function storyLineage(
  stories: ReadonlyMap<string, DomainStoryAST>,
  storyId: string,
  dependencyGraph?: ReturnType<typeof buildStoryDependencyGraph>,
  overrideResolver?: OverrideResolver,
): { steps: OwnedStoryStep[]; fixtures: OwnedStoryFixture[] } {
  // Discover the effective graph before expanding aliases. A replacement may
  // introduce a cycle or make an entire default subtree unreachable.
  const resolved = new Map<string, ResolvedPrerequisite[]>();
  const redirects = new Map<string, Map<string, string>>();
  const reachable = new DirectedGraph();
  const pending = new Set([storyId]);
  for (const id of pending) {
    reachable.mergeNode(id);
    const story = stories.get(id);
    if (!story) throw new Error(`unknown story '${id}'`);
    const edges = story.prerequisites ?? [];
    const prerequisites = overrideResolver
      ? edges.map((edge) => overrideResolver(id, edge))
      : edges;
    resolved.set(id, prerequisites);
    // A replacement channel can publish the same terminal fact under a new ID.
    for (const [index, edge] of prerequisites.entries()) {
      const original = edges[index]!;
      if (
        original.storyId === edge.storyId ||
        !original.stepId ||
        !edge.stepId ||
        original.stepId === edge.stepId
      )
        continue;
      const key = original.alias ?? original.storyId;
      const aliases = redirects.get(id) ?? new Map<string, string>();
      aliases.set(`${key}#${original.stepId}`, `${key}#${edge.stepId}`);
      redirects.set(id, aliases);
    }
    const parents =
      dependencyGraph && !overrideResolver
        ? dependencyGraph.inNeighbors(id)
        : [
            ...prerequisites,
            ...(story.forkedFrom ? [story.forkedFrom] : []),
          ].map((edge) => edge.storyId);
    for (const parent of parents) {
      reachable.mergeEdge(parent, id);
      pending.add(parent);
    }
  }
  if (hasCycle(reachable))
    throw new Error(`cyclic story lineage at '${storyId}'`);

  const graph = new DirectedGraph<StoryInstance>();
  const requiredOrder: [string, string][] = [];
  function add(
    edge: ResolvedPrerequisite,
    scope: string,
    origin: StoryFactOrigin,
    inheritedAlias?: string,
    fork = false,
  ): string {
    const story = stories.get(edge.storyId);
    if (!story) throw new Error(`unknown story '${edge.storyId}'`);
    const key = `${scope}${edge.alias ?? story.id}`;
    if (edge.alias) scope = `${key}/`;
    const through = edge.stepId;
    const anchor = story.steps.find(({ id }) => id === through);
    if (through && !anchor)
      throw new Error(`unknown story anchor '${story.id}#${through}'`);
    const throughSequence =
      anchor?.sequence ??
      story.steps.reduce(
        (max, step) => Math.max(max, step.sequence),
        -Infinity,
      );
    const overrides = edge.instanceOverrides;
    for (const stepId of Object.keys(overrides?.steps ?? {}))
      if (
        !story.steps.some(
          ({ id, sequence }) =>
            id === stepId && (!anchor || sequence <= anchor.sequence),
        )
      )
        throw new Error(
          `unknown story instance step '${key}#${stepId}' within its replay prefix`,
        );
    if (graph.hasNode(key)) {
      const instance = graph.getNodeAttributes(key);
      if (
        instance.story !== story ||
        instance.scope !== scope ||
        !equalJsonData(instance.overrides, overrides)
      )
        throw new Error(`ambiguous story dependency prefix '${key}'`);
      if (instance.origin === 'prerequisite' && origin === 'fork_prefix')
        instance.origin = origin;
      if (fork)
        instance.forkCutoffSequence = Math.min(
          instance.forkCutoffSequence ?? throughSequence,
          throughSequence,
        );
      instance.throughSequence = Math.max(
        instance.throughSequence,
        throughSequence,
      );
      if (
        instance.forkCutoffSequence !== undefined &&
        instance.throughSequence > instance.forkCutoffSequence
      )
        throw new Error(
          `story instance '${key}' continues past its fork cutoff. Use an independent alias for normal completion`,
        );
      return key;
    }
    const prerequisiteAlias = inheritedAlias ?? edge.alias;
    graph.addNode(key, {
      story,
      scope,
      key,
      origin,
      throughSequence,
      forkCutoffSequence: fork ? throughSequence : undefined,
      prerequisiteAlias,
      overrides,
    });
    const prerequisites = resolved
      .get(story.id)!
      .map((dependency) =>
        add(dependency, scope, 'prerequisite', prerequisiteAlias),
      );
    for (const parent of prerequisites) graph.mergeEdge(parent, key);
    if (story.forkedFrom) {
      const parent = add(
        story.forkedFrom,
        scope,
        origin === 'prerequisite' ? origin : 'fork_prefix',
        prerequisiteAlias,
        true,
      );
      graph.mergeEdge(parent, key);
      for (const prerequisite of prerequisites)
        requiredOrder.push([prerequisite, parent]);
    }
    return key;
  }
  add({ storyId }, '', 'local');
  for (const [earlier, later] of requiredOrder)
    if (!willCreateCycle(graph, earlier, later))
      graph.mergeEdge(earlier, later);

  const steps: OwnedStoryStep[] = [];
  const fixtures: OwnedStoryFixture[] = [];
  for (const id of topologicalSort(graph)) {
    const {
      story,
      throughSequence,
      scope,
      origin,
      prerequisiteAlias,
      overrides,
    } = graph.getNodeAttributes(id);
    const resolveRef = (ref: string) => {
      const canonical =
        redirects.get(story.id)?.get(ref) ?? canonicalStepRef(story.id, ref);
      const prefix = canonical.slice(0, canonical.indexOf('#'));
      return `${prefix === story.id ? id : `${scope}${prefix}`}${canonical.slice(prefix.length)}`;
    };
    const owner = { storyId: story.id, origin, prerequisiteAlias, resolveRef };
    const ordered = [...story.steps].sort((a, b) => a.sequence - b.sequence);
    const timeShiftMs = overrides?.timeShift
      ? timeShiftMilliseconds(overrides.timeShift)
      : 0;
    const replayInputsChanged = Object.values(overrides?.steps ?? {}).some(
      ({ asOf, values }) =>
        asOf !== undefined || Object.keys(values ?? {}).length > 0,
    );
    for (const step of ordered) {
      if (step.sequence <= throughSequence)
        steps.push({
          ...owner,
          ref: resolveRef(step.id),
          ...(overrides?.label && { instanceLabel: overrides.label }),
          ...applyStoryRehearsal(
            step,
            timeShiftMs,
            overrides?.steps?.[step.id],
            replayInputsChanged,
          ),
        });
    }
    for (const fixture of story.fixtures ?? [])
      fixtures.push({
        ...owner,
        ref: resolveRef(fixture.id),
        fixture,
      });
  }
  return { steps, fixtures };
}

export function storyLineageSteps(
  stories: ReadonlyMap<string, DomainStoryAST>,
  storyId: string,
): OwnedStoryStep[] {
  return storyLineage(stories, storyId).steps;
}

export function storyLineageFixtures(
  stories: ReadonlyMap<string, DomainStoryAST>,
  storyId: string,
): OwnedStoryFixture[] {
  return storyLineage(stories, storyId).fixtures;
}
