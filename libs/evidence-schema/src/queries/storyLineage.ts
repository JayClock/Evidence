import { DirectedGraph } from 'graphology';
import { hasCycle, topologicalSort, willCreateCycle } from 'graphology-dag';
import type {
  DomainStoryAST,
  StoryFixtureAST,
  StoryPrerequisite,
  StoryStepAST,
} from '../model/story.js';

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
}

export interface OwnedStoryFixture extends StoryFactOwner {
  fixture: StoryFixtureAST;
}

/** A bare fact ID belongs to the story which authored the reference. */
export const canonicalStepRef = (storyId: string, stepRef: string): string =>
  stepRef.includes('#') ? stepRef : `${storyId}#${stepRef}`;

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
    if (graph.hasNode(key)) {
      const instance = graph.getNodeAttributes(key);
      if (instance.story !== story || instance.scope !== scope)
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
    const { story, through, scope, origin, prerequisiteAlias } =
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
    steps.push(
      ...ordered
        .slice(0, end)
        .map((step) => ({ ...owner, ref: resolveRef(step.id), step })),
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
