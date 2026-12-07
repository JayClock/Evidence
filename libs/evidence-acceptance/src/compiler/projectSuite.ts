import {
  assertValidDomainModel,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import {
  bindStoryFlowsToRoutes,
  buildApiNetwork,
  buildDeliveryContract,
  buildDeliveryRoutes,
  compareText,
  hypermediaFormatOf,
  itemResponseSchemaOf,
  resolveEffectiveRoutes,
  weaveHypermedia,
  type ApiNetwork,
  type HypermediaLink,
  type DeliveryContract,
  type DeliveryRoute,
} from '@evidence-poc/evidence-api/delivery';
import { networkCoverageOf } from './networkCoverage.js';
import { createHypermediaNavigation } from './hypermediaRequirements.js';
import { deriveNegativeFlows } from './deriveNegativeFlows.js';
import { compilerFail, projectStory } from './storyCompiler.js';
import {
  acceptanceTiers,
  negativeDerivationRules,
  type AcceptanceFlow,
  type AcceptanceProjection,
} from './types.js';

function selectSmokeFlows(flows: readonly AcceptanceFlow[]) {
  const byContext = new Map<string, AcceptanceFlow>();
  for (const flow of flows) {
    if (
      flow.origin !== 'authored' ||
      flow.storyKind !== 'primary' ||
      flow.parentFlowId
    )
      continue;
    const context = flow.steps[0]!.contextRef;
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

function computeDagDepth(flows: readonly AcceptanceFlow[]) {
  const byId = new Map(flows.map((flow) => [flow.id, flow]));
  const depths = new Map<string, number>();
  function depth(flow: AcceptanceFlow): number {
    const known = depths.get(flow.id);
    if (known !== undefined) return known;
    // A single-story preview can omit its parent. Full exports include all parents.
    const parent =
      flow.parentFlowId === undefined ? undefined : byId.get(flow.parentFlowId);
    if (parent && tierRank(parent) > tierRank(flow))
      compilerFail(
        flow.id,
        `parent flow '${parent.id}' belongs to a later acceptance tier`,
      );
    const result = parent === undefined ? 0 : depth(parent) + 1;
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
    delivery,
  }: {
    includeDerivedNegative?: boolean;
    delivery?: { network: ApiNetwork; hypermedia: readonly HypermediaLink[] };
  } = {},
): AcceptanceProjection {
  assertValidDomainModel(model);
  const format = hypermediaFormatOf(contract);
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
      .filter(
        (route) => route.method === 'GET' && route.path === route.itemPath,
      )
      .map((route) => [route.entityRef, route]),
  );
  if (!model.stories.length)
    compilerFail(model.manifest.id, 'no domain stories');
  const bound = bindStoryFlowsToRoutes(model, routes);
  // Resolve gaps against every candidate so an invalid actor or branch keeps its modeling diagnostic.
  if (bound.some((flow) => flow.steps.some((step) => !step.route))) {
    const full = bindStoryFlowsToRoutes(model, candidates);
    const reasons = new Map(
      full.flatMap((flow) =>
        flow.steps.map((step) => [step.ref, step.bindingError] as const),
      ),
    );
    for (const flow of bound)
      for (const step of flow.steps) {
        const reason = reasons.get(step.ref);
        if (!step.route && reason) step.bindingError = reason;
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
  const selected =
    storyId === undefined
      ? bound
      : bound.filter((flow) => flow.storyId === storyId);
  if (!selected.length) compilerFail(storyId!, 'unknown story');
  const tags = new Map(model.stories.map((story) => [story.id, story.tags]));
  const schemas = new Map<string, Record<string, unknown> | undefined>();
  const responseSchemaOf = (entityKey: string) => {
    if (!schemas.has(entityKey))
      schemas.set(entityKey, itemResponseSchemaOf(contract, entityKey));
    return schemas.get(entityKey) === undefined ? undefined : entityKey;
  };
  const flows = selected
    .sort((a, b) => compareText(a.storyId, b.storyId))
    .map((flow) =>
      projectStory(
        model,
        flow,
        tags.get(flow.storyId),
        responseSchemaOf,
        navigationOf,
        readRoutes,
        seedRoutes,
        format,
      ),
    );
  for (const flow of selectSmokeFlows(flows)) flow.tier = 'smoke';
  const sortFlows = () => {
    const depths = computeDagDepth(flows);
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
  if (includeDerivedNegative) {
    // Prefer a representative from the same prefix that introduces the route.
    flows.push(...deriveNegativeFlows(model, flows, routes));
    sortFlows();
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
    hypermediaFormat: format,
    stages: acceptanceTiers.map((tier) => ({
      tier,
      bailOnFailure: tier === 'smoke',
    })),
    flows,
    networkCoverage: networkCoverageOf(projection.network, flows),
  };
}
