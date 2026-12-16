import {
  buildStoryFlowGroups,
  createDomainGraph,
  resolveStory,
  resolveJourney,
  storyStepRole,
  type DomainGraph,
  type FlowSegmentRole,
  type ResolvedStoryFixture,
  type ResolvedStoryStep,
} from '@evidence/model-core';
import { indexStoryRoutes, selectStepRoute } from '@evidence/fulfillment';
import {
  isPartyRole,
  isStoryEvidenceSlot,
  type DomainJourneyAST,
  type StoryCallFrame,
} from '@evidence/schema';
import type {
  DomainModelDocument,
  DomainStoryAST,
  StoryForkAnchor,
  StoryKind,
  StoryFactOrigin,
  StoryPrerequisite,
} from '@evidence/schema';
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
  callStack?: readonly StoryCallFrame[];
  slot?: true;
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
  template?: true;
  inputEntities?: ReadonlyMap<string, string>;
  journey?: true;
  exception?: true;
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
  graph: DomainGraph,
  step: ResolvedStoryStep,
  candidates: readonly DeliveryRoute[],
  preceding: ReadonlyMap<string, string>,
  precedingParents: ReadonlyMap<string, readonly string[]>,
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

  const matches = selectStepRoute(
    step,
    candidates,
    preceding,
    (ref) => precedingParents.get(ref) ?? [],
  );
  if (
    matches.length === 0 &&
    candidates.length === 0 &&
    graph.getEntity(step.workObjectRef)?.kind === 'other_evidence'
  )
    return {
      route: null,
      bindingError:
        'other_evidence has no command route unless modeled as a terminal escalation hand-off; use fulfillment_confirmation for an independently issued result, or reference the supporting evidence without a story step',
    };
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
  const allowed = allowedCallerRoleRefs(route);
  if (!allowed.includes(step.actorRef)) {
    const actor = graph.getEntity(step.actorRef);
    const role = actor
      ? `'${actor.key}' (${actor.label})`
      : `'${step.actorRef}'`;
    return {
      route: null,
      bindingError:
        isPartyRole(actor) && graph.partiesOfRole(actor.id).length === 0
          ? `role ${role} has no playing Party for ${route.id}; bind a domain party via playedBy / plays_role`
          : `role ${role} cannot call ${route.id}; allowed callers: [${allowed.map((ref) => graph.getEntity(ref)?.key ?? ref).join(', ')}]`,
    };
  }
  return { route };
}

/** In canvas tree order, retaining gaps so a draft can be reviewed while it is being edited. */
export function bindStoryFlowsToRoutes(
  model: DomainModelDocument,
  routes: readonly DeliveryRoute[],
): BoundStoryFlow[] {
  const graph = createDomainGraph(model);
  const { commands } = indexStoryRoutes(model, routes);
  const stories = new Map(model.stories.map((story) => [story.id, story]));
  const slotIds = new Set(
    model.entities.filter(isStoryEvidenceSlot).map(({ id }) => id),
  );
  const flows: BoundStoryFlow[] = [];
  function bind(
    story: DomainStoryAST,
    lineage: Pick<
      BoundStoryFlow,
      'rootStoryId' | 'depth' | 'crossContextFromParent' | 'forkSequence'
    >,
    journey?: DomainJourneyAST,
  ) {
    let resolved: ResolvedStoryStep[];
    let resolvedFixtures: ResolvedStoryFixture[];
    let lineageError: string | undefined;
    let exception: true | undefined;
    try {
      if (journey?.status === 'NEEDS_REBIND') return;
      ({
        steps: resolved,
        fixtures: resolvedFixtures,
        exception,
      } = journey
        ? resolveJourney(model, journey.id)
        : resolveStory(model, story.id));
    } catch (error) {
      if (journey) return; // Invalid draft journeys are reported by model validation.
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
    const precedingParents = new Map<string, readonly string[]>();
    const inputEntities = new Map<string, string>();
    let template = false;
    if (!journey) {
      for (const { storyId, ref, workObjectRef } of resolved) {
        const ownerInputs = stories.get(storyId)?.inputs ?? [];
        const prefix = ref.slice(0, ref.indexOf('#'));
        for (const { id, entityRef } of ownerInputs) {
          inputEntities.set(`${prefix}#${id}`, entityRef);
          preceding.set(`${prefix}#${id}`, entityRef);
        }
        if (ownerInputs.length || slotIds.has(workObjectRef)) template = true;
      }
    }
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
      const slot = slotIds.has(workObjectRef);
      const binding = lineageError
        ? { route: null, bindingError: lineageError }
        : slot
          ? { route: null }
          : bindStep(
              graph,
              source,
              commands.get(workObjectRef) ?? [],
              preceding,
              precedingParents,
            );
      preceding.set(ref, workObjectRef);
      precedingParents.set(ref, [
        ...source.basedOn,
        ...Object.values(source.pathParameters ?? {}).map(
          ({ stepRef }) => stepRef,
        ),
      ]);
      return {
        sequence,
        stepId: id,
        storyId,
        ref,
        activity,
        actorRef,
        actorLabel: graph.getEntity(actorRef)?.label ?? actorRef,
        workObjectRef,
        workObjectLabel: graph.getEntity(workObjectRef)?.label ?? workObjectRef,
        origin,
        prerequisiteAlias,
        ...(source.callStack && { callStack: source.callStack }),
        ...(slot && { slot: true }),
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
      storyId: journey?.id ?? story.id,
      title: journey?.title ?? story.title,
      ...(journey && { journey: true }),
      ...(exception && { exception }),
      ...(template && { template: true, inputEntities }),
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
  for (const journey of model.journeys) {
    const root = stories.get(journey.rootStoryId);
    if (root)
      bind(
        root,
        { rootStoryId: root.id, depth: 0, crossContextFromParent: false },
        journey,
      );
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
  extends Omit<BoundStoryFlow, 'steps' | 'fixtures' | 'inputEntities'> {
  readonly domainSeedEntityRefs?: readonly string[];
  readonly steps: readonly DeliveryStoryStepBinding[];
}
