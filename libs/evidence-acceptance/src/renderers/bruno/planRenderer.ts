import {
  allowedCallerRoleRefs,
  type DeliveryBundle,
  type DeploymentProjection,
} from '@evidence-poc/evidence-api';
import {
  HYPERMEDIA_MEDIA_TYPES,
  type DeliveryRoute,
} from '@evidence-poc/evidence-api/delivery';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import {
  acceptanceTiers,
  type AcceptanceTier,
  type DomainSeed,
  type SuiteProjection,
  type SuiteStep,
} from '../../compiler/types.js';
import { domainSeedResourceId } from '../../pathValues.js';
import { canonical } from '../../suite/selection.js';
import {
  brunoEnvironment,
  brunoFlowFolders,
  brunoRequestPath,
  brunoStages,
} from './brunoRenderer.js';
import {
  brunoCommand,
  foundation,
  planContract,
  planGuide,
  planPaths,
  planTriage,
  planVersion,
} from './planProtocol.js';

export interface BrunoPlanContext {
  delivery?: Pick<
    DeliveryBundle,
    | 'modelName'
    | 'modelVersion'
    | 'routes'
    | 'contexts'
    | 'hypermedia'
    | 'affordances'
    | 'limitations'
  >;
  model?: Pick<DomainModelDocument, 'rules'>;
  deployment?: DeploymentProjection;
}

interface QueueEntry {
  id: string;
  kind: 'foundation' | 'domain_seed' | 'slice' | 'gate';
  tier?: AcceptanceTier;
  title: string;
  dependsOn: readonly string[];
  file: string;
}

const routeKey = ({ method, path }: SuiteStep['route']) => `${method} ${path}`;

function hasDeliveryRoute(route: SuiteStep['route']): route is DeliveryRoute {
  return 'id' in route && 'fields' in route;
}

function planFlows({ flows }: SuiteProjection) {
  const folders = brunoFlowFolders(flows);
  return flows.map((flow, index) => {
    const { folder } = folders[index]!;
    return {
      flow,
      folder,
      requestPaths: flow.steps.map(({ ref }, i) =>
        brunoRequestPath(folder, i, ref),
      ),
    };
  });
}

type PlanFlow = ReturnType<typeof planFlows>[number];

function collectDomainSeeds(
  flows: PlanFlow[],
  routes: readonly DeliveryRoute[],
  delivery?: BrunoPlanContext['delivery'],
) {
  const contexts = (delivery?.contexts ?? [])
    .filter(({ kind }) => kind === 'domain')
    .map(({ id, name, rootRefs }) => ({ id, name, rootRefs }));
  const contextIds = new Set(contexts.map(({ id }) => id));
  type Seed = Omit<DomainSeed, 'captures'>;
  const seeds = new Map<
    string,
    Seed & { instanceId: string; flowIds: string[] }
  >();
  for (const { flow } of flows) {
    for (const {
      ref,
      entityRef,
      path,
      dependsOn,
      values,
    } of flow.domainSeeds) {
      const seed = { ref, entityRef, path, dependsOn, values };
      const key = canonical(seed);
      const entry = seeds.get(key) ?? {
        ...seed,
        instanceId: domainSeedResourceId(ref, values),
        flowIds: [],
      };
      entry.flowIds.push(flow.id);
      seeds.set(key, entry);
    }
  }
  const seedEntities = new Set(
    [...seeds.values()].map(({ entityRef }) => entityRef),
  );
  return {
    contexts,
    routes: routes.filter(
      (route) =>
        route.method === 'GET' &&
        (contextIds.has(route.contextRef) ||
          (route.exposure === 'internal' && seedEntities.has(route.entityRef))),
    ),
    seeds: [...seeds.values()],
  };
}

function readContract(route: DeliveryRoute, deploymentUnit?: string) {
  const {
    id,
    method,
    path,
    entityRef,
    contextRef,
    responseShape,
    cacheContract,
  } = route;
  return {
    id,
    method,
    path,
    entityRef,
    contextRef,
    responseShape,
    allowedRoles: allowedCallerRoleRefs(route),
    ...(cacheContract && { cacheContract }),
    ...(deploymentUnit && { deploymentUnit }),
  };
}

function postContract(route: DeliveryRoute) {
  const {
    id,
    method,
    path,
    itemPath,
    entityRef,
    contextRef,
    purpose,
    shape,
    summary,
    breachBranch,
  } = route;
  const forbiddenFields = new Map(
    [
      ...route.serviceIds,
      ...route.serviceValues,
      ...route.stamped,
      ...route.derived,
    ].map(({ name, reason }) => [name, { name, reason }]),
  );
  if (!forbiddenFields.has('id'))
    forbiddenFields.set('id', { name: 'id', reason: 'service-id' });
  return {
    id,
    method,
    path,
    itemPath,
    entityRef,
    contextRef,
    purpose,
    shape,
    summary,
    allowedRoles: allowedCallerRoleRefs(route),
    callerFields: route.fields.map(({ name, required, valueType }) => ({
      name,
      required,
      type: valueType,
    })),
    forbiddenFields: [...forbiddenFields.values()],
    breachBranch: breachBranch ?? null,
  };
}

function rulesFor(route: DeliveryRoute, model?: BrunoPlanContext['model']) {
  const ids = new Set([
    ...route.rules.map(({ id }) => id),
    ...Object.values(route.operation).flat(),
  ]);
  const rules = new Map(
    route.rules.map((rule) => [
      rule.id,
      { ...rule, label: null as string | null },
    ]),
  );
  for (const rule of model?.rules ?? []) {
    if (ids.has(rule.id)) rules.set(rule.id, rule);
  }
  return [...rules.values()].map(({ id, kind, label, target, expression }) => ({
    id,
    kind,
    label,
    targetAttr: target?.attribute ?? null,
    expression,
  }));
}

function outgoingFor(
  routeKeys: ReadonlySet<string | undefined>,
  routeIds: ReadonlySet<string | undefined>,
  steps: readonly SuiteStep[],
  format: SuiteProjection['hypermediaFormat'],
  delivery?: BrunoPlanContext['delivery'],
) {
  const declarations = steps.filter(({ route }) =>
    routeKeys.has(routeKey(route)),
  );
  const affordances = (delivery?.affordances ?? []).filter(
    ({ sourceRouteId }) => routeIds.has(sourceRouteId),
  );
  return {
    outgoingLinks: [
      ...new Set([
        ...declarations.flatMap(({ requiredLinkRels }) => requiredLinkRels),
        ...(delivery?.hypermedia ?? [])
          .filter(({ sourceRouteId }) => routeIds.has(sourceRouteId))
          .map(({ rel }) => rel),
        ...(format === 'hal' ? affordances.map(({ rel }) => rel) : []),
      ]),
    ],
    outgoingTemplates: [
      ...new Set([
        ...declarations.flatMap(
          ({ requiredTemplateKeys }) => requiredTemplateKeys ?? [],
        ),
        ...(format === 'hal-forms'
          ? affordances.map(({ templateKey }) => templateKey)
          : []),
      ]),
    ],
    outgoingAffordances: affordances.map((action) => ({
      ...action,
      conditional: Boolean(action.breachBranch),
    })),
  };
}

function stepDependencies(step: SuiteStep) {
  return step.navigation.kind === 'entry'
    ? step.dependencies
    : [...step.dependencies, step.navigation.fromStepRef];
}

function sliceDependencies(
  steps: readonly SuiteStep[],
  seenSteps: ReadonlyMap<string, SuiteStep>,
  sliceByRoute: ReadonlyMap<string, string>,
  seedRefs: ReadonlySet<string>,
  domainReads: ReadonlySet<string>,
  baseId: string,
) {
  const found = new Set<string>();
  const visited = new Set<string>();
  function visit(ref: string) {
    if (visited.has(ref)) return;
    visited.add(ref);
    if (seedRefs.has(ref)) {
      found.add('T01');
      return;
    }
    const prior = seenSteps.get(ref);
    if (!prior) return;
    const key = routeKey(prior.route);
    const id = sliceByRoute.get(key);
    if (id) found.add(id);
    else if (domainReads.has(key)) found.add('T01');
    else stepDependencies(prior).forEach(visit);
  }
  steps.flatMap(stepDependencies).forEach(visit);
  return found.size ? [...found] : [baseId];
}

function describeDerived({ flow, folder }: PlanFlow) {
  const {
    rule,
    distinguishingKey: key,
    sourceFlowId,
    sourceStepRef,
  } = flow.derivation!;
  return {
    id: flow.id,
    folder,
    rule,
    key,
    sourceFlowId,
    sourceStepRef,
    stepCount: flow.steps.length,
    command: brunoCommand([folder], { bail: true }),
  };
}

function buildBrunoPlanQueue(
  projection: SuiteProjection,
  { delivery, model, deployment }: BrunoPlanContext,
) {
  const { modelId, hypermediaFormat: format } = projection;
  const flows = planFlows(projection);
  const authored = flows.filter(({ flow }) => flow.tier !== 'derived_negative');
  const derived = flows.filter(({ flow }) => flow.derivation !== undefined);
  const allSteps = projection.flows.flatMap(({ steps }) => steps);
  const byOperation = new Map<string, DeliveryRoute>();
  for (const { route } of allSteps)
    if (hasDeliveryRoute(route)) byOperation.set(routeKey(route), route);
  for (const route of delivery?.routes ?? [])
    byOperation.set(routeKey(route), route);
  const routes = delivery?.routes ?? [...byOperation.values()];
  const unitsByRoute = new Map(
    deployment?.units.flatMap(({ id, routes }) =>
      routes.map((routeId) => [routeId, id] as const),
    ),
  );
  const canonicalReads = new Map(
    routes
      .filter(
        ({ method, responseShape }) =>
          method === 'GET' && responseShape === 'item',
      )
      .map((route) => [route.path, route]),
  );
  const canonicalGet = (route: DeliveryRoute) => {
    const read = canonicalReads.get(route.itemPath);
    return read?.entityRef === route.entityRef ? read : undefined;
  };
  const tasks: Record<string, object> = {};
  const queue: QueueEntry[] = [];
  function addTask<Task extends Omit<QueueEntry, 'file'>>(
    task: Task,
    slug: string,
  ) {
    const file = `plan/tasks/${task.id}-${slug}.json`;
    const { id, kind, tier, title, dependsOn } = task;
    queue.push({
      id,
      kind,
      ...(tier && { tier }),
      title,
      dependsOn,
      file: `${planPaths.acceptanceDir}/${file}`,
    });
    tasks[file] = task;
  }
  addTask(foundation, 'foundation');

  const domain = collectDomainSeeds(authored, routes, delivery);
  const needsSeeds = domain.seeds.length > 0;
  if (needsSeeds)
    addTask(
      {
        id: 'T01',
        kind: 'domain_seed',
        title: 'Implement read-only domain resources and seed fixtures',
        dependsOn: ['T00'],
        ...domain,
        routes: domain.routes.map((route) => ({
          ...readContract(route, unitsByRoute.get(route.id)),
          ...outgoingFor(
            new Set([routeKey(route)]),
            new Set([route.id]),
            allSteps,
            format,
            delivery,
          ),
        })),
        doneCriteria: [
          'Load the fixtures for each flow in dependency order and serve the listed read-only routes.',
        ],
      },
      'domain-seeds',
    );
  const baseId = needsSeeds ? 'T01' : 'T00';
  const domainReads = new Set(needsSeeds ? domain.routes.map(routeKey) : []);

  const sliceByRoute = new Map<string, string>();
  let missingRouteMetadata = false;
  for (const { flow, folder, requestPaths } of authored) {
    const seenSteps = new Map<string, SuiteStep>();
    const seedRefs = new Set(flow.domainSeeds.map(({ ref }) => ref));
    const indexes = new Map(flow.steps.map(({ ref }, i) => [ref, i]));
    for (const [index, step] of flow.steps.entries()) {
      const { method, path } = step.route;
      const key = routeKey(step.route);
      seenSteps.set(step.ref, step);
      if (method !== 'POST' || sliceByRoute.has(key)) continue;

      // Fold an inline rejection into the success prefix, unless another new
      // endpoint needs that rejection to pass before we reach the success.
      if (step.status >= 400) {
        const next = flow.steps
          .slice(index + 1)
          .find(
            (later) =>
              later.route.method === 'POST' &&
              (routeKey(later.route) === key
                ? later.status < 400
                : !sliceByRoute.has(routeKey(later.route))),
          );
        if (next && routeKey(next.route) === key) continue;
      }

      const id = `S${String(sliceByRoute.size + 1).padStart(2, '0')}`;
      const prefixSteps = flow.steps.slice(0, index + 1);
      const dependsOn = sliceDependencies(
        prefixSteps.filter((prior) => routeKey(prior.route) === key),
        seenSteps,
        sliceByRoute,
        seedRefs,
        domainReads,
        baseId,
      );
      sliceByRoute.set(key, id);
      const route = byOperation.get(key);
      if (!route) missingRouteMetadata = true;
      const getRoute = route && canonicalGet(route);
      const deploymentUnit = route && unitsByRoute.get(route.id);
      const scope = route?.uniquenessScope;
      const outgoing = outgoingFor(
        new Set([key, getRoute && routeKey(getRoute)]),
        new Set([route?.id, getRoute?.id]),
        allSteps,
        format,
        delivery,
      );
      const prefixFiles = requestPaths.slice(0, index + 1);
      const inlineNegativeSteps = prefixSteps.flatMap((prior, i) =>
        routeKey(prior.route) === key && prior.status >= 400
          ? [
              {
                seq: i + 1,
                ref: prior.ref,
                status: prior.status,
                bruFile: requestPaths[i]!,
              },
            ]
          : [],
      );
      const inPlaceDerived: ReturnType<typeof describeDerived>[] = [];
      const otherDerived: ReturnType<typeof describeDerived>[] = [];
      for (const candidate of derived) {
        const reject = candidate.flow.steps.at(-1);
        if (!reject || routeKey(reject.route) !== key) continue;
        const { sourceFlowId, sourceStepRef } = candidate.flow.derivation!;
        const inPlace =
          sourceFlowId === flow.id &&
          (indexes.get(sourceStepRef) ?? Infinity) <= index;
        (inPlace ? inPlaceDerived : otherDerived).push(
          describeDerived(candidate),
        );
      }
      const task = {
        id,
        kind: 'slice' as const,
        tier: flow.tier,
        title: `Implement POST ${path}`,
        dependsOn,
        introducedIn: {
          flowId: flow.id,
          flowFolder: folder,
          stepSeq: index + 1,
          stepRef: step.ref,
          bruFile: requestPaths[index]!,
          expectedStatus: step.status,
          asyncPoll: step.asyncPoll ?? null,
        },
        postRoute: route
          ? postContract(route)
          : { method, path, contextRef: step.contextRef },
        getRoute: getRoute
          ? readContract(getRoute, unitsByRoute.get(getRoute.id))
          : null,
        ...(deploymentUnit && { deploymentUnit }),
        ...(route && {
          concurrency: {
            shape: route.shape,
            ...(scope && {
              uniquenessScope: scope,
              conflictStatus: scope.conflictStatus,
              conflictCode: scope.conflictCode,
            }),
          },
          lineageRefs: route.lineageRefs,
          causalPredecessors: route.causalPredecessors,
          capabilities: route.capabilities,
        }),
        ...outgoing,
        rules: route ? rulesFor(route, model) : [],
        inlineNegativeSteps,
        bruno: {
          cwd: planPaths.acceptanceDir,
          flowFolder: folder,
          prefixFiles,
          prefixCommand: brunoCommand(prefixFiles, { bail: true }),
          inPlaceDerived,
          otherDerived,
        },
      };
      const slug = path
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 64)
        .replace(/^-|-$/g, '');
      addTask(task, slug || route?.purpose || 'root');
    }
  }

  const tierCounts = {
    smoke: 0,
    happy: 0,
    authored_negative: 0,
    derived_negative: 0,
  };
  for (const { flow } of flows) tierCounts[flow.tier] += 1;
  function gate(tiers: readonly AcceptanceTier[], bail = false) {
    const active = tiers.filter((tier) => tierCounts[tier] > 0);
    return active.length
      ? brunoCommand(
          active.map((tier) => brunoStages[tier].folder),
          { recursive: true, bail },
        )
      : null;
  }
  const gateTask = {
    id: 'G99',
    kind: 'gate' as const,
    title: 'Run the layered acceptance gates',
    dependsOn: sliceByRoute.size ? [...sliceByRoute.values()] : [baseId],
    gates: {
      smoke: gate(['smoke'], true),
      happy: gate(['happy']),
      authoredNegative: gate(['authored_negative']),
      full: gate(acceptanceTiers),
    },
    flowIsolation:
      'Tier commands require per-flow ledger isolation. If isolation is manual, run one generated flow folder at a time with --env test and reset the ledger before the next folder. A null command means no flows in that gate.',
    unexercisedPostRoutes: routes
      .filter(
        (route) =>
          route.method === 'POST' && !sliceByRoute.has(routeKey(route)),
      )
      .map((route) => ({
        id: route.id,
        path: route.path,
        summary: route.summary,
        purpose: route.purpose,
        canonicalGet: canonicalGet(route)?.path ?? null,
      })),
    limitations: [
      ...(delivery?.limitations ?? []),
      ...(missingRouteMetadata
        ? [
            'This suite was rendered without delivery metadata for some POST routes; regenerate from the model for a complete contract.',
          ]
        : []),
      ...(allSteps.some(({ asyncPoll }) => asyncPoll)
        ? [
            'Native Bruno checks the scripted requests and the 202 response; verify asynchronous polling and result links separately when the flow does not include them.',
          ]
        : []),
    ],
  };
  addTask(gateTask, 'gates');
  return {
    'plan/index.json': {
      schemaVersion: planVersion,
      paths: planPaths,
      model: {
        id: modelId,
        name: delivery?.modelName ?? modelId,
        version: delivery?.modelVersion ?? null,
        hypermediaFormat: format,
        mediaType: HYPERMEDIA_MEDIA_TYPES[format],
      },
      env: brunoEnvironment,
      contexts: (delivery?.contexts ?? []).map(
        ({ id, kind, name, routes }) => ({
          id,
          kind,
          name,
          routeCount: routes.length,
        }),
      ),
      tierCounts,
      contract: planContract(format),
      queue,
    },
    'plan/triage.json': planTriage,
    ...tasks,
  };
}

export function renderBrunoPlan(
  projection: SuiteProjection,
  context: BrunoPlanContext = {},
): Record<string, string> {
  const files: Record<string, string> = { 'PLAN.md': planGuide };
  for (const [path, value] of Object.entries(
    buildBrunoPlanQueue(projection, context),
  )) {
    files[path] = `${JSON.stringify(value, null, 2)}\n`;
  }
  return files;
}
