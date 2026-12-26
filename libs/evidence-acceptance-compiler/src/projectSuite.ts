import {
  strictValidateDomainModel,
  DomainModelValidationError,
  buildStoryDependencyGraph,
  createDomainGraph,
  digestOf,
} from '@evidence/model-core';
import { DEFAULT_WORKSPACE_CONFIG } from '@evidence/delivery-contracts';
import {
  compareText,
  compactCanonicalJson,
  canonicalStepRef,
  type DomainJourneyAST,
  type DomainModelDocument,
  type DomainStoryAST,
} from '@evidence/schema';
import {
  bindStoryFlowsToRoutes,
  buildApiNetwork,
  buildDeliveryContract,
  buildDeliveryRoutes,
  itemResponseSchemaOf,
  resolveEffectiveRoutes,
  weaveHypermedia,
  withoutContractExamples,
  type ApiNetwork,
  type HypermediaLink,
  type DeliveryContract,
  type DeliveryRoute,
} from '@evidence/api/delivery';
import {
  createFulfillmentRuntime,
  type FulfillmentRuntime,
} from '@evidence/fulfillment';
import {
  compileDomainStory,
  followDomainActions,
  prependDomainStories,
} from './domainStoryCompiler.js';
import { compileReadStories } from './readStoryCompiler.js';
import { deriveDomainNegativeFlows } from './deriveDomainNegativeFlows.js';
import { networkCoverageOf } from './networkCoverage.js';
import { createHypermediaNavigation } from './hypermediaRequirements.js';
import { deriveNegativeFlows } from './deriveNegativeFlows.js';
import { deriveHttpFlows } from './deriveHttpFlows.js';
import { compilerFail, projectStory } from './storyCompiler.js';
import { bindCompiledExample } from './compiledExamples.js';
import { prefixValidation } from './prefixValidation.js';
import { compileStoryPrefix } from './storyReadiness.js';
import {
  acceptanceTiers,
  negativeDerivationRules,
  type AcceptanceFlow,
  type AcceptanceExecutionPolicy,
  type CompiledExample,
  type SkippedDerivation,
  type AcceptanceProjection,
} from './types.js';

type FlowDependencies = (flow: AcceptanceFlow) => readonly string[];

// Bare keys belong to the root of each journey, which changes across a fork.
function journeyBindingKeys(journey: DomainJourneyAST) {
  return [
    ...(journey.roleBindings ?? []).map((binding) =>
      compactCanonicalJson({
        ...binding,
        slotStepRef: canonicalStepRef(journey.rootStoryId, binding.slotStepRef),
      }),
    ),
    ...(journey.prerequisiteBindings ?? []).map((binding) =>
      compactCanonicalJson({
        ...binding,
        targetRef: canonicalStepRef(journey.rootStoryId, binding.targetRef),
      }),
    ),
  ];
}

function selectSmokeFlows(
  flows: readonly AcceptanceFlow[],
  dependenciesOf: FlowDependencies,
) {
  const byContext = new Map<string, AcceptanceFlow>();
  for (const flow of flows) {
    if (
      flow.origin !== 'authored' ||
      flow.storyKind !== 'primary' ||
      dependenciesOf(flow).length > 0
    )
      continue;
    const context = flow.primaryContextRef ?? flow.steps[0]!.contextRef;
    const selected = byContext.get(context);
    if (!selected || compareCost(flow, selected) < 0)
      byContext.set(context, flow);
  }
  return byContext.values();
}

const asyncCost = (flow: AcceptanceFlow) =>
  Number(flow.steps.some(({ asyncPoll }) => asyncPoll !== undefined));

const compareCost = (a: AcceptanceFlow, b: AcceptanceFlow) =>
  asyncCost(a) - asyncCost(b) ||
  a.steps.length - b.steps.length ||
  compareText(a.id, b.id);

const tierRank = (flow: AcceptanceFlow) => acceptanceTiers.indexOf(flow.tier);
const rulePriority = (flow: AcceptanceFlow) =>
  flow.derivation ? negativeDerivationRules.indexOf(flow.derivation.rule) : -1;

function computeDagDepth(
  flows: readonly AcceptanceFlow[],
  dependenciesOf: FlowDependencies,
) {
  const byId = new Map(flows.map((flow) => [flow.id, flow]));
  const depths = new Map<string, number>();
  function depth(flow: AcceptanceFlow): number {
    const known = depths.get(flow.id);
    if (known !== undefined) return known;
    let result = 0;
    for (const id of dependenciesOf(flow)) {
      const dependency = byId.get(id);
      // A single-story preview inlines dependencies without exporting their flows.
      if (!dependency) continue;
      if (tierRank(dependency) > tierRank(flow))
        compilerFail(
          flow.id,
          `dependency flow '${id}' belongs to a later acceptance tier`,
        );
      result = Math.max(result, depth(dependency) + 1);
    }
    depths.set(flow.id, result);
    return result;
  }
  flows.forEach(depth);
  return depths;
}

/** Compile each selected story with its inherited steps and its own response captures. */
export function projectAcceptanceTests(
  model: DomainModelDocument,
  routes: readonly DeliveryRoute[] = resolveEffectiveRoutes(
    model,
    buildDeliveryRoutes(model),
  ).effectiveRoutes,
  storyId?: string,
  contract: DeliveryContract = buildDeliveryContract(model, routes),
  {
    includeDerivedNegative = storyId === undefined,
    readinessOnly = false,
    isolatePrefixes = false,
    includeStoryStateChanges = false,
    delivery,
    execution = {
      auth: DEFAULT_WORKSPACE_CONFIG.delivery.auth,
      acceptance: DEFAULT_WORKSPACE_CONFIG.acceptance,
    },
  }: {
    includeDerivedNegative?: boolean;
    readinessOnly?: boolean;
    isolatePrefixes?: boolean;
    includeStoryStateChanges?: boolean;
    execution?: AcceptanceExecutionPolicy;
    delivery?: { network: ApiNetwork; hypermedia: readonly HypermediaLink[] };
  } = {},
): AcceptanceProjection {
  const validation = strictValidateDomainModel(model);
  if (!validation.valid && !isolatePrefixes)
    throw new DomainModelValidationError(validation.issues);
  const domainContexts = new Set(
    model.entities
      .filter(
        (entity) => entity.category === 'context' && entity.kind === 'domain',
      )
      .map((entity) => entity.id),
  );
  const candidates = buildDeliveryRoutes(model);
  const projection =
    delivery ??
    (() => {
      const graph = weaveHypermedia(model, routes, candidates);
      return {
        network: buildApiNetwork(model, routes, routes, graph),
        hypermedia: graph.links,
      };
    })();
  const navigationOf = createHypermediaNavigation(
    projection.hypermedia,
    projection.network,
  );
  const readRoutes = new Map(
    routes
      .filter((route) => route.id === `route.read.${route.entityRef}`)
      .map((route) => [route.entityRef, route]),
  );
  const bound = bindStoryFlowsToRoutes(model, routes);
  // Resolve gaps against every candidate so an invalid actor or branch keeps its modeling diagnostic.
  if (bound.some((flow) => flow.steps.some((step) => !step.route))) {
    const full = bindStoryFlowsToRoutes(model, candidates);
    const byFlow = new Map(
      full.map((flow) => [
        flow.storyId,
        new Map(flow.steps.map((step) => [step.ref, step])),
      ]),
    );
    for (const flow of bound)
      for (const step of flow.steps) {
        const candidate = byFlow.get(flow.storyId)?.get(step.ref);
        if (!step.route && candidate?.bindingError) {
          step.bindingError = candidate.bindingError;
          step.candidateRoute = candidate.candidateRoute;
          step.referenceIssues = candidate.referenceIssues;
        }
      }
  }
  const seedRoutes = new Map(
    candidates
      .filter((route) => route.id === `route.read.${route.entityRef}`)
      .map((route) => [
        route.entityRef,
        readRoutes.get(route.entityRef) ?? route,
      ]),
  );
  const reading = model.readStories.some((s) => s.id === storyId);
  const selected =
    storyId === undefined || reading
      ? bound
      : bound.filter((flow) => flow.storyId === storyId);
  const domainStories = model.domainStories ?? [];
  const required = new Set(
    model.journeys.find((journey) => journey.id === storyId)?.prerequisites,
  );
  if (
    storyId !== undefined &&
    !reading &&
    !selected.length &&
    !domainStories.some((story) => story.id === storyId)
  )
    compilerFail(storyId, 'unknown story');
  const tags = new Map(
    [...model.stories, ...model.journeys].map((story) => [
      story.id,
      story.tags,
    ]),
  );
  const graph = createDomainGraph(model);
  const validatePrefixStep = isolatePrefixes
    ? prefixValidation(graph, validation.issues)
    : undefined;
  let runtime: FulfillmentRuntime | undefined;
  const schemas = new Map<string, Record<string, unknown> | undefined>();
  const responseSchemaOf = (entityKey: string) => {
    if (!schemas.has(entityKey)) {
      const schema = itemResponseSchemaOf(contract, entityKey);
      schemas.set(
        entityKey,
        withoutContractExamples(schema, 'schema') as typeof schema,
      );
    }
    return schemas.get(entityKey) === undefined ? undefined : entityKey;
  };
  const domains = domainStories
    .filter(
      (story) =>
        !storyId || reading || story.id === storyId || required.has(story.id),
    )
    .filter((story) => {
      if (!isolatePrefixes || validation.valid) return true;
      const refs = new Set([
        story.id,
        story.contextRef,
        story.rootEntityRef,
        ...story.steps.flatMap(({ entityRef, actingRoleRef }) => [
          entityRef,
          actingRoleRef,
        ]),
      ]);
      return !validation.issues.some(
        ({ objectId }) => objectId === undefined || refs.has(objectId),
      );
    })
    .map((story) => compileDomainStory(model, story, routes, responseSchemaOf));
  const domainById = new Map(domains.map((entry) => [entry.story.id, entry]));
  const journeys = new Map(
    model.journeys.map((journey) => [journey.id, journey]),
  );
  const compiled = selected
    .sort((a, b) => compareText(a.storyId, b.storyId))
    .map((flow) => {
      const missingDomain =
        isolatePrefixes &&
        journeys
          .get(flow.storyId)
          ?.prerequisites?.some((id) => !domainById.has(id));
      return compileStoryPrefix(
        flow,
        (slice) => {
          runtime ??= createFulfillmentRuntime(model, {
            clock: () => {
              throw new Error(
                'Story compilation requires an explicit business clock.',
              );
            },
            idGenerator: (key, n) => `${key}-${n}`,
          });
          return projectStory(
            graph,
            slice,
            runtime.fork(),
            tags.get(flow.storyId),
            responseSchemaOf,
            navigationOf,
            routes,
            readRoutes,
            seedRoutes,
            execution.acceptance.asyncPoll,
            readinessOnly && includeStoryStateChanges,
          );
        },
        (entityId) => readRoutes.has(entityId),
        graph,
        missingDomain
          ? (step) =>
              step === flow.steps[0]
                ? [
                    {
                      code: 'story.reference',
                      path: '',
                      message: '流程依赖的前置领域故事需要先通过模型校验。',
                    },
                  ]
                : []
          : validatePrefixStep,
      );
    });
  const flows = compiled.flatMap(({ flow }) => (flow ? [flow] : []));
  const standalone = domains.filter(
    ({ story }) => !storyId || reading || story.id === storyId,
  );
  flows.push(...standalone.map((entry) => entry.flow));
  const executable = new Set(flows.map(({ id }) => id));

  for (const flow of flows) {
    const parent = flow.parentFlowId;
    if (!parent || executable.has(parent)) continue;
    const journey = journeys.get(flow.id);
    if (!journey) continue;
    const bindings = new Set(journeyBindingKeys(journey));
    const parentJourney = model.journeys.find(
      (other) =>
        other.rootStoryId === parent &&
        executable.has(other.id) &&
        journeyBindingKeys(other).every((binding) => bindings.has(binding)),
    );
    if (parentJourney) flow.parentFlowId = parentJourney.id;
    else delete flow.parentFlowId;
  }
  const examples = new Map<string, CompiledExample>();
  for (const entry of compiled)
    if (entry.examples)
      for (const [ref, fact] of entry.examples) examples.set(ref, fact);
  // Bind before inserting discovery steps or copying prerequisites and negatives.
  for (const { flow, trace } of domains)
    for (const [index, { result }] of trace.entries())
      if (result.status !== 204)
        bindCompiledExample(examples, flow.steps[index]!, result.values);
  const storyReadiness = compiled.map(({ readiness }) => readiness);
  const storyGraph = buildStoryDependencyGraph(model.stories);
  const dependenciesOf: FlowDependencies = (flow) => {
    if (flow.origin === 'authored') {
      const read = model.readStories.find((s) => s.id === flow.id);
      if (read) return read.prerequisites?.map((p) => p.storyId) ?? [];
      if (storyGraph.hasNode(flow.id)) return storyGraph.inNeighbors(flow.id);
      const journey = selected.find(({ storyId }) => storyId === flow.id);
      return journey
        ? [
            journey.rootStoryId,
            ...(journeys.get(flow.id)?.prerequisites ?? []),
            ...(flow.parentFlowId ? [flow.parentFlowId] : []),
          ]
        : [];
    }
    return flow.parentFlowId === undefined ? [] : [flow.parentFlowId];
  };
  for (const flow of selectSmokeFlows(flows, dependenciesOf))
    flow.tier = 'smoke';
  const sortFlows = () => {
    const depths = computeDagDepth(flows, dependenciesOf);
    const asyncCosts = new Map(flows.map((flow) => [flow.id, asyncCost(flow)]));
    flows.sort(
      (a, b) =>
        tierRank(a) - tierRank(b) ||
        depths.get(a.id)! - depths.get(b.id)! ||
        asyncCosts.get(a.id)! - asyncCosts.get(b.id)! ||
        a.steps.length - b.steps.length ||
        rulePriority(a) - rulePriority(b) ||
        compareText(a.id, b.id),
    );
  };
  sortFlows();
  const skippedDerivations: SkippedDerivation[] = [];
  const business = flows.filter(
    (flow) => !standalone.some((entry) => entry.flow === flow),
  );
  if (!readinessOnly && validation.valid)
    flows.push(
      ...deriveNegativeFlows(
        model,
        business,
        routes,
        includeDerivedNegative,
        execution.acceptance,
        skippedDerivations,
        execution.auth.scheme !== 'none',
        new Set(
          storyReadiness
            .filter(({ fullyReady }) => !fullyReady)
            .map(({ storyId }) => storyId),
        ),
      ),
      ...(includeDerivedNegative
        ? deriveHttpFlows(
            [...business, ...standalone.map((entry) => entry.flow)],
            routes,
            readRoutes,
            execution.acceptance,
            skippedDerivations,
          )
        : []),
      ...deriveDomainNegativeFlows(
        model,
        standalone,
        execution.auth.scheme !== 'none',
        execution.acceptance.ownership.rejectionStatus,
        includeDerivedNegative,
      ),
    );
  for (const flow of new Set([...flows, ...domains.map((d) => d.flow)]))
    if (flow.steps.some((s) => s.route.domainWrite))
      followDomainActions(flow, routes, navigationOf);
  for (const flow of business) {
    const prerequisites = journeys.get(flow.id)?.prerequisites;
    if (prerequisites?.length)
      prependDomainStories(
        flow,
        prerequisites.map((id) => domainById.get(id)!),
        examples,
      );
  }
  if (
    !isolatePrefixes &&
    !readinessOnly &&
    validation.valid &&
    model.readStories.length
  ) {
    const incomplete = new Set(
      storyReadiness.filter((r) => !r.fullyReady).map((r) => r.storyId),
    );
    const readyReads = model.readStories.filter(
      (s) =>
        !s.prerequisites?.some((p) => incomplete.has(p.storyId) && !p.stepId),
    );
    const reads = compileReadStories(
      { ...model, readStories: readyReads },
      routes,
      flows,
      responseSchemaOf,
      includeDerivedNegative,
      storyId,
    );
    if (reading) {
      flows.length = 0;
      skippedDerivations.length = 0;
      storyReadiness.length = 0;
    }
    flows.push(...reads);
    if (includeDerivedNegative)
      flows.push(
        ...deriveHttpFlows(
          reads
            .filter((f) => f.origin === 'authored')
            .map((flow) => ({ ...flow, steps: flow.steps })),
          routes,
          readRoutes,
          { ...execution.acceptance, verifyConditionalGet: true },
          skippedDerivations,
          true,
        ),
      );
  }
  sortFlows();
  const flowIds = new Set(flows.map(({ id }) => id));
  for (const flow of flows) {
    flow.dependsOnFlows = [...new Set(dependenciesOf(flow))].filter((id) =>
      flowIds.has(id),
    );
  }
  // A scoped read may only keep a prefix of the compiled prerequisite flows.
  if (storyId !== undefined) {
    const unused = new Set(examples.keys());
    for (const flow of flows)
      for (const step of flow.steps)
        if (step.exampleRef) unused.delete(step.exampleRef);
    for (const ref of unused) examples.delete(ref);
  }
  const responseSchemas = Object.fromEntries(
    [...schemas].filter(
      (entry): entry is [string, Record<string, unknown>] =>
        entry[1] !== undefined,
    ),
  );
  return {
    ...(Object.keys(responseSchemas).length && { responseSchemas }),
    modelId: model.manifest.id,
    openApi: contract,
    ...(!readinessOnly && { modelDigest: digestOf(model) }),
    execution: {
      ...execution,
      curieHrefTemplate:
        routes[0]?.hypermedia?.curieHrefTemplate ?? execution.curieHrefTemplate,
    },
    ...(skippedDerivations.length && { skippedDerivations }),
    stages: acceptanceTiers.map((tier) => ({
      tier,
      bailOnFailure: tier === 'smoke',
    })),
    flows,
    examples,
    storyReadiness,
    partialStories: storyReadiness.filter(
      (story) =>
        !story.template && !story.fullyReady && story.compiledPrefixLength > 0,
    ),
    incompleteStories: storyReadiness.filter(
      (story) => !story.template && story.compiledPrefixLength === 0,
    ),
    networkCoverage: networkCoverageOf(
      projection.network,
      flows,
      routes.filter(
        (route) =>
          domainContexts.has(route.contextRef) && route.method === 'GET',
      ),
      routes.filter((route) => route.domainWrite),
    ),
  };
}

export function evaluateStoryReadiness(
  model: DomainModelDocument,
  story: DomainStoryAST,
  routes: readonly DeliveryRoute[],
  contract: DeliveryContract,
) {
  return projectAcceptanceTests(model, routes, story.id, contract, {
    readinessOnly: true,
  }).storyReadiness[0]!;
}
