import {
  allowedCallerRoleRefs,
  digestBytes,
  type DeliveryBundle,
  contractReferenceTarget,
  mapUnitReferences,
  splitOpenApiContract,
  type SplitOpenApiContract,
} from '@evidence-poc/evidence-api';
import {
  HYPERMEDIA_MEDIA_TYPES,
  type DeliveryRoute,
} from '@evidence-poc/evidence-api/delivery';
import { modelSourcePaths } from '@evidence-poc/evidence-model-io';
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
  renderBruno,
} from './brunoRenderer.js';
import {
  brunoCommand,
  contractIndexVersion,
  indexPaths,
  protocolContract,
  triageCatalog,
} from './contractIndexProtocol.js';

export interface BrunoIndexContext {
  delivery?: Pick<
    DeliveryBundle,
    | 'modelName'
    | 'modelVersion'
    | 'routes'
    | 'contexts'
    | 'hypermedia'
    | 'affordances'
    | 'limitations'
    | 'openapi'
    | 'asyncSeams'
    | 'variationPoints'
  > &
    Partial<Pick<DeliveryBundle, 'digests'>>;
  model?: Pick<DomainModelDocument, 'rules'>;
  split?: SplitOpenApiContract;
  rulePaths?: ReadonlyMap<string, string>;
}

const routeKey = ({ method, path }: SuiteStep['route']) => `${method} ${path}`;

function hasDeliveryRoute(route: SuiteStep['route']): route is DeliveryRoute {
  return 'id' in route && 'fields' in route;
}

function indexFlows({ flows }: SuiteProjection) {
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

type IndexFlow = ReturnType<typeof indexFlows>[number];

function collectDomainSeeds(
  flows: IndexFlow[],
  routes: readonly DeliveryRoute[],
  delivery?: BrunoIndexContext['delivery'],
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

const releasePath = (file: string) => indexPaths.releaseDir + '/' + file;

function runtimeOf(route: DeliveryRoute) {
  const forbidden = new Map(
    [
      ...route.serviceIds,
      ...route.serviceValues,
      ...route.stamped,
      ...route.derived,
    ].map(({ name, reason }) => [name, { name, reason }]),
  );
  if (!forbidden.has('id'))
    forbidden.set('id', { name: 'id', reason: 'service-id' });
  return {
    entityRef: route.entityRef,
    contextRef: route.contextRef,
    purpose: route.purpose,
    allowedRoles: allowedCallerRoleRefs(route),
    forbiddenFields: [...forbidden.values()],
    breachBranch: route.breachBranch ?? null,
    concurrency: {
      shape: route.shape,
      ...(route.uniquenessScope && { uniquenessScope: route.uniquenessScope }),
    },
    lineageRefs: route.lineageRefs ?? [],
    causalPredecessors: route.causalPredecessors ?? [],
    capabilities: route.capabilities,
  };
}

function contractNavigator(split?: SplitOpenApiContract) {
  const files = new Map(
    split?.files.map(({ path, content }) => [path, content]),
  );
  const units = new Map(
    [...files].map(([file, content]) => [
      file,
      JSON.parse(content) as Record<string, unknown>,
    ]),
  );
  return ({ method, path, id }: DeliveryRoute) => {
    const file = split?.pathFileByPath.get(path);
    if (!file) {
      if (split) throw new Error('OpenAPI Path Item missing for ' + id);
      return null;
    }
    const verb = method.toLowerCase();
    const operation = units.get(file)?.[verb];
    if (!operation) throw new Error('OpenAPI operation missing for ' + id);
    const seen = new Set([file]);
    function visit(owner: string, object: unknown) {
      mapUnitReferences(owner, object, (ref) => {
        const target = contractReferenceTarget(owner, ref).file;
        if (!seen.has(target)) {
          const unit = units.get(target);
          if (!unit) throw new Error('OpenAPI unit missing: ' + target);
          seen.add(target);
          visit(target, unit);
        }
        return ref;
      });
    }
    visit(file, operation);
    return {
      refs: {
        routeId: id,
        operation: releasePath(file) + '#/' + verb,
        schemas: [...seen]
          .filter((file) => file.startsWith('components/schemas/'))
          .sort()
          .map(releasePath),
      },
      dependencies: [...seen]
        .sort()
        .map((file) => [releasePath(file), digestBytes(files.get(file)!)]),
    };
  };
}

function outgoingFor(
  routeKeys: ReadonlySet<string | undefined>,
  routeIds: ReadonlySet<string | undefined>,
  steps: readonly SuiteStep[],
  format: SuiteProjection['hypermediaFormat'],
  delivery?: BrunoIndexContext['delivery'],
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
    targetRouteIds: [
      ...new Set([
        ...(delivery?.hypermedia ?? [])
          .filter(({ sourceRouteId }) => routeIds.has(sourceRouteId))
          .map(({ targetRouteId }) => targetRouteId),
        ...affordances.map(({ targetRouteId }) => targetRouteId),
      ]),
    ],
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
) {
  const found = new Set<string>();
  const visited = new Set<string>();
  let dependsOnDomainSeeds = false;
  function visit(ref: string) {
    if (visited.has(ref)) return;
    visited.add(ref);
    if (seedRefs.has(ref)) {
      dependsOnDomainSeeds = true;
      return;
    }
    const prior = seenSteps.get(ref);
    if (!prior) return;
    const key = routeKey(prior.route);
    const sliceKey = sliceByRoute.get(key);
    if (sliceKey) found.add(sliceKey);
    else {
      if (domainReads.has(key)) dependsOnDomainSeeds = true;
      stepDependencies(prior).forEach(visit);
    }
  }
  steps.flatMap(stepDependencies).forEach(visit);
  return { dependsOn: [...found].sort(), dependsOnDomainSeeds };
}

function describeDerived({ flow, folder }: IndexFlow) {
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

function sliceKeys(routes: ReadonlyMap<string, SuiteStep['route']>) {
  const counts = new Map<string, number>();
  const bases = new Map<string, string>();
  for (const [key, { method, path, operationId }] of routes) {
    if (method !== 'POST') continue;
    const slug = path
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 80)
      .replace(/^-|-$/g, '');
    const safeId =
      operationId &&
      /^[a-z0-9_][a-z0-9_.-]{0,99}$/i.test(operationId) &&
      !/[.]$/.test(operationId) &&
      !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:[.]|$)/i.test(operationId);
    const base = safeId ? operationId : `post-${slug || 'root'}`;
    bases.set(key, base);
    const folded = base.toLowerCase();
    counts.set(folded, (counts.get(folded) ?? 0) + 1);
  }
  // Disambiguate case-insensitive collisions without using flow enumeration.
  return new Map(
    [...bases].map(([key, base]) => [
      key,
      counts.get(base.toLowerCase()) === 1
        ? base
        : `${base}~${digestBytes(key)}`,
    ]),
  );
}

function buildContractIndex(
  projection: SuiteProjection,
  { delivery, model, split, rulePaths }: BrunoIndexContext,
  brunoFiles: Readonly<Record<string, string>>,
) {
  const { modelId, hypermediaFormat: format } = projection;
  const flows = indexFlows(projection);
  const authored = flows.filter(({ flow }) => flow.tier !== 'derived_negative');
  const derived = flows.filter(({ flow }) => flow.derivation !== undefined);
  const allSteps = projection.flows.flatMap(({ steps }) => steps);
  const byOperation = new Map<string, DeliveryRoute>();
  for (const { route } of allSteps)
    if (hasDeliveryRoute(route)) byOperation.set(routeKey(route), route);
  for (const route of delivery?.routes ?? [])
    byOperation.set(routeKey(route), route);
  const routes = delivery?.routes ?? [...byOperation.values()];
  const operationOf = contractNavigator(
    split ?? (delivery && splitOpenApiContract(delivery.openapi)),
  );
  const sourceRules = new Map(model?.rules.map((rule) => [rule.id, rule]));
  const sourcePaths = rulePaths ?? modelSourcePaths(model?.rules ?? []);
  const derivedById = new Map(derived.map((entry) => [entry.flow.id, entry]));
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
  const domain = collectDomainSeeds(authored, routes, delivery);
  const domainResources = {
    ...domain,
    routes: domain.routes.map((route) => ({
      routeId: route.id,
      refs: { operation: operationOf(route)?.refs.operation ?? null },
      allowedRoles: allowedCallerRoleRefs(route),
      outgoingLinks: outgoingFor(
        new Set([routeKey(route)]),
        new Set([route.id]),
        allSteps,
        format,
        delivery,
      ).outgoingLinks,
    })),
  };
  const domainReads = new Set(domain.routes.map(routeKey));
  const keys = sliceKeys(
    new Map([
      ...authored.flatMap(({ flow }) =>
        flow.steps.map(({ route }) => [routeKey(route), route] as const),
      ),
      ...byOperation,
    ]),
  );
  const cards: Record<string, object> = {};
  const slices = [];

  const sliceByRoute = new Map<string, string>();
  const pendingCards: {
    file: string;
    card: { sliceKey: string; navigation: { targetSlices: string[] } };
    targets: readonly string[];
    inputs: unknown[];
    entry: { digest: string };
  }[] = [];
  const fileDigest = (file: string) => {
    const content = brunoFiles[file];
    if (content === undefined)
      throw new Error('Bruno dependency missing: ' + file);
    return [file, digestBytes(content)];
  };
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

      const sliceKey = keys.get(key)!;
      const prefixSteps = flow.steps.slice(0, index + 1);
      const dependencies = sliceDependencies(
        prefixSteps.filter((prior) => routeKey(prior.route) === key),
        seenSteps,
        sliceByRoute,
        seedRefs,
        domainReads,
      );
      sliceByRoute.set(key, sliceKey);
      const route = byOperation.get(key);
      if (!route) missingRouteMetadata = true;
      const getRoute = route && canonicalGet(route);
      const routeIds = new Set([route?.id, getRoute?.id]);
      const relatedSeams = (delivery?.asyncSeams ?? []).filter(
        (seam) =>
          seam.requestEntityRef === route?.entityRef ||
          [
            ...seam.confirmRouteIds,
            ...seam.breachRouteIds,
            seam.requestRouteId,
          ].some((id) => routeIds.has(id)),
      );
      const seamIds = new Set(relatedSeams.map(({ id }) => id));
      const relatedVariations = (delivery?.variationPoints ?? []).filter(
        (point) =>
          point.asyncSeamIds.some((id) => seamIds.has(id)) ||
          (point.kind === 'pre_contract_channel' &&
            point.providerContextRefs.includes(route?.contextRef ?? '')),
      );
      const rules = [
        ...new Set(
          route
            ? [
                ...route.rules.map(({ id }) => id),
                ...Object.values(route.operation).flat(),
                ...(getRoute?.rules ?? []).map(({ id }) => id),
                ...Object.values(getRoute?.operation ?? {}).flat(),
              ]
            : [],
        ),
      ]
        .sort()
        .flatMap((id) => {
          const file = sourcePaths.get(id);
          if (!file && model)
            throw new Error('Model rule source missing: ' + id);
          return file ? [{ id, file: '.evidence/model/' + file }] : [];
        });
      const post = route ? operationOf(route) : null;
      const get = getRoute ? operationOf(getRoute) : null;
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
      const card = {
        schemaVersion: contractIndexVersion,
        sliceKey,
        tier: flow.tier,
        ...dependencies,
        introducedIn: {
          flowId: flow.id,
          flowFolder: folder,
          stepSeq: index + 1,
          stepRef: step.ref,
          bruFile: requestPaths[index]!,
          expectedStatus: step.status,
          asyncPoll: step.asyncPoll ?? null,
        },
        refs: {
          post: post?.refs ?? null,
          get: get?.refs ?? null,
          rules,
          topology: delivery
            ? {
                file: indexPaths.topologyFile,
                asyncSeamIds: relatedSeams.map(({ id }) => id),
                variationPointIds: relatedVariations.map(({ id }) => id),
              }
            : null,
        },
        runtime: route
          ? {
              ...runtimeOf(route),
              ...(getRoute && {
                readAllowedRoles: allowedCallerRoleRefs(getRoute),
              }),
            }
          : { contextRef: step.contextRef },
        navigation: {
          outgoingLinks: outgoing.outgoingLinks,
          outgoingTemplates: outgoing.outgoingTemplates,
          targetSlices: [] as string[],
        },
        inlineNegativeSteps,
        bruno: {
          cwd: indexPaths.acceptanceDir,
          flowFolder: folder,
          prefixFiles,
          prefixCommand: brunoCommand(prefixFiles, { bail: true }),
          inPlaceDerived,
          otherDerived,
        },
      };
      const file = `index/slices/${sliceKey}.json`;
      const entry = {
        sliceKey,
        routeId: route?.id ?? null,
        method,
        path,
        contextRef: route?.contextRef ?? step.contextRef,
        tier: flow.tier,
        ...dependencies,
        digest: '',
        file: `${indexPaths.acceptanceDir}/${file}`,
      };
      slices.push(entry);
      pendingCards.push({
        file,
        card,
        entry,
        targets: outgoing.targetRouteIds,
        inputs: [
          [...(post?.dependencies ?? []), ...(get?.dependencies ?? [])],
          rules.map(({ id, file }) => [file, sourceRules.get(id)]),
          [relatedSeams, relatedVariations],
          prefixFiles.map(fileDigest),
          inPlaceDerived
            .flatMap(({ id, folder }) => [
              `${folder}/folder.bru`,
              ...derivedById.get(id)!.requestPaths,
            ])
            .map(fileDigest),
        ],
      });
    }
  }

  const routesById = new Map(routes.map((route) => [route.id, route]));
  for (const { file, card, entry, targets, inputs } of pendingCards) {
    card.navigation.targetSlices = [
      ...new Set(
        targets.flatMap((id) => {
          const route = routesById.get(id);
          const target = route && sliceByRoute.get(routeKey(route));
          return target && target !== card.sliceKey ? [target] : [];
        }),
      ),
    ].sort();
    cards[file] = card;
    entry.digest = `sha256:${digestBytes(canonical([card, ...inputs]))}`;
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
  const verification = {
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
        purpose: route.purpose,
        refs: operationOf(route)?.refs ?? null,
      })),
    limitations: [
      ...(delivery?.limitations ?? []),
      ...(!delivery || missingRouteMetadata
        ? [
            'Delivery metadata is missing or incomplete; regenerate from the model for a complete contract.',
          ]
        : []),
      ...(allSteps.some(({ asyncPoll }) => asyncPoll)
        ? [
            'Native Bruno checks the scripted requests and the 202 response; verify asynchronous polling and result links separately when the flow does not include them.',
          ]
        : []),
    ],
  };
  return {
    'index/manifest.json': {
      schemaVersion: contractIndexVersion,
      paths: indexPaths,
      model: {
        id: modelId,
        name: delivery?.modelName ?? modelId,
        version: delivery?.modelVersion ?? null,
        digest: delivery?.digests?.model ?? null,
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
      contract: protocolContract(format),
      domainResources,
      slices: slices.sort((a, b) =>
        a.sliceKey < b.sliceKey ? -1 : a.sliceKey === b.sliceKey ? 0 : 1,
      ),
      ...verification,
    },
    'index/triage.json': triageCatalog,
    ...cards,
  };
}

export function renderBrunoContractIndex(
  projection: SuiteProjection,
  context: BrunoIndexContext = {},
  brunoFiles: Readonly<Record<string, string>> = renderBruno(projection),
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(buildContractIndex(projection, context, brunoFiles)).map(
      ([file, value]) => [file, `${JSON.stringify(value, null, 2)}\n`],
    ),
  );
}
