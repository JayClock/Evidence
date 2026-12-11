import { DirectedGraph } from 'graphology';
import { hasCycle, topologicalSort, willCreateCycle } from 'graphology-dag';
import {
  StoryTimeShiftPattern,
  type DomainStoryAST,
  type StoryFixtureAST,
  type StoryPrerequisite,
  type StoryStepAST,
} from '../model/story.js';
import { equalJsonData, isTimestampText } from '../primitives/json.js';
import type { AttributeAST, EntityAST } from '../model/entity.js';
import {
  isDerivationRule,
  ruleTargetsAttribute,
  type RuleAST,
} from '../model/rule.js';

type InstanceOverrides = NonNullable<StoryPrerequisite['instanceOverrides']>;
type StepOverride = NonNullable<InstanceOverrides['steps']>[string];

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
    (!source || source === 'request-input' || source === 'result-fact') &&
    !isDerivedStoryAttribute(entity, attribute, rules)
  );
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
    // Authored samples assert the original result. The compiler recomputes it for the replay.
    if (isDerivedStoryAttribute(entity, attribute, rules)) {
      delete values[attribute.name];
      continue;
    }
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
  through?: string;
  overrides?: InstanceOverrides;
}

/** An explicit alias creates an isolated replay of the entire dependency subtree. */
export function storyLineage(
  stories: ReadonlyMap<string, DomainStoryAST>,
  storyId: string,
  dependencyGraph = buildStoryDependencyGraph(stories.values()),
): { steps: OwnedStoryStep[]; fixtures: OwnedStoryFixture[] } {
  if (!dependencyGraph.hasNode(storyId))
    throw new Error(`unknown story '${storyId}'`);
  const reachable = new DirectedGraph();
  const pending = new Set([storyId]);
  for (const id of pending) {
    reachable.mergeNode(id);
    for (const parent of dependencyGraph.inNeighbors(id)) {
      reachable.mergeEdge(parent, id);
      pending.add(parent);
    }
  }
  if (hasCycle(reachable))
    throw new Error(`cyclic story lineage at '${storyId}'`);

  const graph = new DirectedGraph<StoryInstance>();
  const requiredOrder: [string, string][] = [];
  function add(
    edge: StoryPrerequisite,
    scope: string,
    origin: StoryFactOrigin,
    inheritedAlias?: string,
  ): string {
    const story = stories.get(edge.storyId);
    if (!story) throw new Error(`unknown story '${edge.storyId}'`);
    const key = `${scope}${edge.alias ?? story.id}`;
    if (edge.alias) scope = `${key}/`;
    const through = edge.stepId;
    const anchor = through && story.steps.find(({ id }) => id === through);
    if (through && !anchor)
      throw new Error(`unknown story anchor '${story.id}#${through}'`);
    const overrides = edge.instanceOverrides;
    if (overrides && !edge.alias)
      throw new Error(
        `story instance overrides require an alias for '${story.id}'`,
      );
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
      if (
        instance.through &&
        (!anchor ||
          anchor.sequence >
            story.steps.find(({ id }) => id === instance.through)!.sequence)
      )
        instance.through = through;
      return key;
    }
    const prerequisiteAlias = inheritedAlias ?? edge.alias;
    graph.addNode(key, {
      story,
      scope,
      key,
      origin,
      through,
      prerequisiteAlias,
      overrides,
    });
    const prerequisites = (story.prerequisites ?? []).map((dependency) =>
      add(dependency, scope, 'prerequisite', prerequisiteAlias),
    );
    for (const parent of prerequisites) graph.mergeEdge(parent, key);
    if (story.forkedFrom) {
      const parent = add(
        story.forkedFrom,
        scope,
        origin === 'prerequisite' ? origin : 'fork_prefix',
        prerequisiteAlias,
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
    const { story, through, scope, origin, prerequisiteAlias, overrides } =
      graph.getNodeAttributes(id);
    const resolveRef = (ref: string) => {
      const canonical = canonicalStepRef(story.id, ref);
      const prefix = canonical.slice(0, canonical.indexOf('#'));
      return `${prefix === story.id ? id : `${scope}${prefix}`}${canonical.slice(prefix.length)}`;
    };
    const owner = { storyId: story.id, origin, prerequisiteAlias, resolveRef };
    const ordered = [...story.steps].sort((a, b) => a.sequence - b.sequence);
    const end =
      through === undefined
        ? ordered.length
        : ordered.findIndex((step) => step.id === through) + 1;
    const timeShiftMs = overrides?.timeShift
      ? timeShiftMilliseconds(overrides.timeShift)
      : 0;
    const replayInputsChanged = Object.values(overrides?.steps ?? {}).some(
      ({ asOf, values }) =>
        asOf !== undefined || Object.keys(values ?? {}).length > 0,
    );
    steps.push(
      ...ordered.slice(0, end).map((step) => ({
        ...owner,
        ref: resolveRef(step.id),
        ...(overrides?.label && { instanceLabel: overrides.label }),
        ...applyStoryRehearsal(
          step,
          timeShiftMs,
          overrides?.steps?.[step.id],
          replayInputsChanged,
        ),
      })),
    );
    fixtures.push(
      ...(story.fixtures ?? []).map((fixture) => ({
        ...owner,
        ref: resolveRef(fixture.id),
        fixture,
      })),
    );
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
