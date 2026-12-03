import {
  groupStoryTree,
  resolveStoryFixtures,
  resolveStorySteps,
  storyStepRole,
  type FlowSegmentRole,
  type ResolvedStoryFixture,
  type ResolvedStoryStep,
  type StoryTreeNode,
} from '@evidence-poc/evidence-model-core';
import type {
  DomainModelDocument,
  StoryForkAnchor,
  StoryKind,
} from '@evidence-poc/evidence-schema';
import { allowedCallerRoleRefs, firstAuthoredStep } from './addressing.js';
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
  inherited: boolean;
  role: FlowSegmentRole;
  expectedStatus: number;
  route: DeliveryRoute | null;
  bindingError?: string;
  /** Canonical dependencies and authored HTTP facts used by the acceptance compiler. */
  source: ResolvedStoryStep;
}

export interface BoundStoryFixture {
  ref: string;
  fixtureId: string;
  storyId: string;
  workObjectRef: string;
  inherited: boolean;
  role: FlowSegmentRole;
  expectedStatus: number;
  route: DeliveryRoute | null;
  bindingError?: string;
  actorRef?: string;
  asOf?: string;
  source: ResolvedStoryFixture;
}

export interface BoundStoryFlow {
  storyId: string;
  title: string;
  kind: StoryKind;
  forkedFrom?: StoryForkAnchor;
  forkSequence?: number;
  fixtures: readonly BoundStoryFixture[];
  steps: readonly BoundStoryStep[];
}

function checkPathParameters(
  source: ResolvedStoryStep | ResolvedStoryFixture,
  route: DeliveryRoute,
): string | undefined {
  for (const name of Object.keys(source.pathParameters ?? {}))
    if (!route.path.includes(`{${name}}`))
      return `unknown path parameter '${name}'`;
  return undefined;
}

function bindFixture(
  fixture: ResolvedStoryFixture,
  candidates: readonly DeliveryRoute[],
  preceding: ReadonlyMap<string, string>,
  actorRef: string | undefined,
): Pick<BoundStoryFixture, 'route' | 'bindingError' | 'actorRef'> {
  const missing = [
    ...fixture.dependsOn,
    ...Object.values(fixture.pathParameters ?? {}).map(
      ({ stepRef }) => stepRef,
    ),
  ].find((ref) => !preceding.has(ref));
  if (missing)
    return {
      route: null,
      bindingError: `requires preceding fixture '${missing}'`,
    };
  if (candidates.length !== 1)
    return {
      route: null,
      bindingError: 'requires exactly one modeled register route',
    };
  const route = candidates[0]!;
  const bindingError = checkPathParameters(fixture, route);
  if (bindingError) return { route: null, bindingError };
  const roles = allowedCallerRoleRefs(route);
  if (!actorRef)
    return { route: null, bindingError: `no role can call ${route.id}` };
  if (!roles.includes(actorRef))
    return {
      route: null,
      bindingError: `role '${actorRef}' cannot call ${route.id}`,
    };
  return { route, actorRef };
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

  const branches = candidates.filter((route) => route.breachBranch);
  let matches: readonly DeliveryRoute[];
  if (branches.length) {
    const requests = new Set(causes.map((ref) => preceding.get(ref)));
    matches = branches.filter((route) =>
      requests.has(route.breachBranch!.breachedRequestRef),
    );
  } else {
    const proposalSignings = new Set(
      step.basedOn.map(
        (ref) => `route.sign-from-${preceding.get(ref)}.${step.workObjectRef}`,
      ),
    );
    const signings = candidates.filter((route) =>
      proposalSignings.has(route.id),
    );
    matches = signings.length
      ? signings
      : candidates.filter((route) => !route.id.startsWith('route.sign-from-'));
  }
  if (matches.length !== 1)
    return {
      route: null,
      bindingError: branches.length
        ? 'requires one breach branch identified by the breached request example'
        : `requires exactly one modeled ${step.expectedStatus === 200 ? 'GET' : 'POST'} route`,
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
  const evidence = new Set(
    model.entities
      .filter(({ category }) => category === 'evidence')
      .map(({ id }) => id),
  );
  const firstSteps = new Map(
    model.stories.map((story) => [story.id, firstAuthoredStep(story)]),
  );
  const registrations = new Map<string, DeliveryRoute[]>();
  const commands = new Map<string, DeliveryRoute[]>();
  const details = new Map<string, DeliveryRoute[]>();
  for (const route of routes) {
    const byEntity =
      route.purpose === 'register'
        ? registrations
        : route.method === 'POST'
          ? commands
          : details;
    if (byEntity !== registrations && !evidence.has(route.entityRef)) continue;
    if (byEntity === details && route.path !== route.itemPath) continue;
    const group = byEntity.get(route.entityRef) ?? [];
    group.push(route);
    byEntity.set(route.entityRef, group);
  }
  const flows: BoundStoryFlow[] = [];
  function visit({ story, forkSequence, children }: StoryTreeNode) {
    let resolved: ResolvedStoryStep[];
    let resolvedFixtures: ResolvedStoryFixture[];
    let lineageError: string | undefined;
    try {
      resolved = resolveStorySteps(model, story.id);
      resolvedFixtures = resolveStoryFixtures(model, story.id);
    } catch (error) {
      // The prefix is unknown. Show local authored steps and the broken anchor on each gap.
      lineageError = error instanceof Error ? error.message : String(error);
      const local = {
        ...model,
        stories: [{ ...story, forkedFrom: undefined }],
      };
      resolved = resolveStorySteps(local, story.id);
      resolvedFixtures = resolveStoryFixtures(local, story.id);
    }
    const preceding = new Map<string, string>();
    const fixtures = resolvedFixtures.map((source): BoundStoryFixture => {
      const { id, ref, storyId, workObjectRef, inherited } = source;
      const firstStep = firstSteps.get(storyId);
      const asOf = source.asOf ?? firstStep?.asOf;
      const binding =
        lineageError || !asOf
          ? {
              route: null,
              bindingError: lineageError ?? 'requires a business clock',
            }
          : bindFixture(
              source,
              registrations.get(workObjectRef) ?? [],
              preceding,
              source.actorRef ?? firstStep?.actorRef,
            );
      if (binding.route) preceding.set(ref, workObjectRef);
      return {
        ref,
        fixtureId: id,
        storyId,
        workObjectRef,
        inherited,
        source,
        role: storyStepRole(story.kind, source),
        asOf,
        expectedStatus:
          binding.route?.responses.find(
            ({ status }) => status >= 200 && status < 300,
          )?.status ?? 201,
        ...binding,
      };
    });
    const steps = resolved.map((source): BoundStoryStep => {
      const {
        sequence,
        id,
        storyId,
        ref,
        activity,
        actorRef,
        workObjectRef,
        inherited,
      } = source;
      const binding = lineageError
        ? { route: null, bindingError: lineageError }
        : bindStep(
            source,
            (source.expectedStatus === 200 ? details : commands).get(
              workObjectRef,
            ) ?? [],
            preceding,
          );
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
        inherited,
        role: storyStepRole(story.kind, source),
        expectedStatus:
          source.expectedStatus ??
          binding.route?.responses.find(
            ({ status }) => status >= 200 && status < 300,
          )?.status ??
          200,
        ...binding,
        source,
      };
    });
    flows.push({
      storyId: story.id,
      title: story.title,
      kind: story.kind,
      forkedFrom: story.forkedFrom,
      forkSequence,
      fixtures,
      steps,
    });
    children.forEach(visit);
  }
  groupStoryTree(model.stories).forEach(visit);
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
