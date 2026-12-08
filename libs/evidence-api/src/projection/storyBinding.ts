import {
  buildStoryFlowGroups,
  resolveStory,
  storyStepRole,
  type FlowSegmentRole,
  type ResolvedStoryFixture,
  type ResolvedStoryStep,
} from '@evidence-poc/evidence-model-core';
import {
  indexStoryRoutes,
  selectStepRoute,
} from '@evidence-poc/evidence-fulfillment';
import type {
  DomainModelDocument,
  DomainStoryAST,
  StoryForkAnchor,
  StoryKind,
  StoryFactOrigin,
  StoryPrerequisite,
} from '@evidence-poc/evidence-schema';
import { allowedCallerRoleRefs } from './addressing.js';
import type { DeliveryRoute } from './routes.js';

export interface BoundStoryStep {
  sequence: number;
  stepId: string;
  /** The author of this step, including when another story inherits it. */
  storyId: string;
  ref: string;
  activity: string;
  actorRef: string;
  actorLabel: string;
  workObjectRef: string;
  workObjectLabel: string;
  origin: StoryFactOrigin;
  prerequisiteAlias?: string;
  role: FlowSegmentRole;
  expectedStatus: number;
  route: DeliveryRoute | null;
  bindingError?: string;
  /** Canonical dependencies and authored HTTP facts used by the acceptance compiler. */
  source: ResolvedStoryStep;
}

export interface BoundStoryFlow {
  storyId: string;
  title: string;
  kind: StoryKind;
  primaryContextRef: string;
  rootStoryId: string;
  depth: number;
  crossContextFromParent: boolean;
  prerequisiteRefs: readonly StoryPrerequisite[];
  forkedFrom?: StoryForkAnchor;
  forkSequence?: number;
  fixtures: readonly ResolvedStoryFixture[];
  steps: readonly BoundStoryStep[];
}

function checkPathParameters(
  source: ResolvedStoryStep,
  route: DeliveryRoute,
): string | undefined {
  for (const name of Object.keys(source.pathParameters ?? {}))
    if (!route.path.includes(`{${name}}`))
      return `unknown path parameter '${name}'`;
  return undefined;
}

function bindStep(
  step: ResolvedStoryStep,
  candidates: readonly DeliveryRoute[],
  preceding: ReadonlyMap<string, string>,
): Pick<BoundStoryStep, 'route' | 'bindingError'> {
  const causes = [
    ...step.basedOn,
    ...Object.values(step.pathParameters ?? {}).map(
      (capture) => capture.stepRef,
    ),
  ];
  const missing = causes.find((ref) => !preceding.has(ref));
  if (missing)
    return {
      route: null,
      bindingError: `requires preceding step '${missing}'`,
    };

  const matches = selectStepRoute(step, candidates, preceding);
  if (matches.length !== 1)
    return {
      route: null,
      bindingError: candidates.some((route) => route.breachBranch)
        ? 'requires one breach branch identified by the breached request example'
        : 'requires exactly one modeled command route',
    };
  const route = matches[0]!;
  const bindingError = checkPathParameters(step, route);
  if (bindingError) return { route: null, bindingError };
  if (!allowedCallerRoleRefs(route).includes(step.actorRef))
    return {
      route: null,
      bindingError: `role '${step.actorRef}' cannot call ${route.id}`,
    };
  return { route };
}

/** In canvas tree order, retaining gaps so a draft can be reviewed while it is being edited. */
export function bindStoryFlowsToRoutes(
  model: DomainModelDocument,
  routes: readonly DeliveryRoute[],
): BoundStoryFlow[] {
  const labels = new Map(model.entities.map(({ id, label }) => [id, label]));
  const { commands } = indexStoryRoutes(model, routes);
  const flows: BoundStoryFlow[] = [];
  function bind(
    story: DomainStoryAST,
    lineage: Pick<
      BoundStoryFlow,
      'rootStoryId' | 'depth' | 'crossContextFromParent' | 'forkSequence'
    >,
  ) {
    let resolved: ResolvedStoryStep[];
    let resolvedFixtures: ResolvedStoryFixture[];
    let lineageError: string | undefined;
    try {
      ({ steps: resolved, fixtures: resolvedFixtures } = resolveStory(
        model,
        story.id,
      ));
    } catch (error) {
      // The prefix is unknown. Show local authored steps and the broken anchor on each gap.
      lineageError = error instanceof Error ? error.message : String(error);
      const local = {
        ...model,
        stories: [
          { ...story, forkedFrom: undefined, prerequisites: undefined },
        ],
      };
      ({ steps: resolved, fixtures: resolvedFixtures } = resolveStory(
        local,
        story.id,
      ));
    }
    const preceding = new Map(
      resolvedFixtures.map(({ ref, workObjectRef }) => [ref, workObjectRef]),
    );
    const steps = resolved.map((source): BoundStoryStep => {
      const {
        sequence,
        id,
        storyId,
        ref,
        activity,
        actorRef,
        workObjectRef,
        origin,
        prerequisiteAlias,
      } = source;
      const binding = lineageError
        ? { route: null, bindingError: lineageError }
        : bindStep(source, commands.get(workObjectRef) ?? [], preceding);
      preceding.set(ref, workObjectRef);
      return {
        sequence,
        stepId: id,
        storyId,
        ref,
        activity,
        actorRef,
        actorLabel: labels.get(actorRef) ?? actorRef,
        workObjectRef,
        workObjectLabel: labels.get(workObjectRef) ?? workObjectRef,
        origin,
        prerequisiteAlias,
        role: storyStepRole(story.kind, source),
        expectedStatus:
          binding.route?.responses.find(
            ({ status }) => status >= 200 && status < 300,
          )?.status ?? 200,
        ...binding,
        source,
      };
    });
    flows.push({
      storyId: story.id,
      title: story.title,
      kind: story.kind,
      primaryContextRef: story.primaryContextRef,
      prerequisiteRefs: story.prerequisites ?? [],
      forkedFrom: story.forkedFrom,
      rootStoryId: lineage.rootStoryId,
      depth: lineage.depth,
      crossContextFromParent: lineage.crossContextFromParent,
      forkSequence: lineage.forkSequence,
      fixtures: resolvedFixtures,
      steps,
    });
  }
  for (const { root, branches } of buildStoryFlowGroups(model.stories)) {
    bind(root, {
      rootStoryId: root.id,
      depth: 0,
      crossContextFromParent: false,
    });
    for (const branch of branches) bind(branch.story, branch);
  }
  return flows;
}

export interface RouteStoryRef {
  storyId: string;
  kind: StoryKind;
  role: FlowSegmentRole;
}

/** A repeated call can have several roles within a single story. */
export function storyRefsByRoute<T extends { role: FlowSegmentRole }>(
  flows: readonly (Pick<BoundStoryFlow, 'storyId' | 'kind'> & {
    steps: readonly T[];
  })[],
  routeIdOf: (step: T) => string | null,
): ReadonlyMap<string, RouteStoryRef[]> {
  const result = new Map<string, RouteStoryRef[]>();
  for (const { storyId, kind, steps } of flows) {
    for (const step of steps) {
      const id = routeIdOf(step);
      if (id === null) continue;
      const refs = result.get(id) ?? [];
      if (
        !refs.some((ref) => ref.storyId === storyId && ref.role === step.role)
      ) {
        refs.push({ storyId, kind, role: step.role });
        result.set(id, refs);
      }
    }
  }
  return result;
}

/** A projected story step is linked by route ID without embedding another route. */
export interface DeliveryStoryStepBinding
  extends Omit<BoundStoryStep, 'route' | 'source'> {
  readonly routeId: string | null;
}

export interface DeliveryStoryFlow
  extends Omit<BoundStoryFlow, 'steps' | 'fixtures'> {
  readonly domainSeedEntityRefs?: readonly string[];
  readonly steps: readonly DeliveryStoryStepBinding[];
}
