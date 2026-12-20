import { hash } from 'node:crypto';
import {
  allowedCallerRoleRefs,
  type DeliveryBundle,
  contractReferenceTarget,
  mapUnitReferences,
  splitOpenApiContract,
  type SplitOpenApiContract,
} from '@evidence/api';
import { HAL_MEDIA_TYPE, type DeliveryRoute } from '@evidence/api/delivery';
import { modelSourcePaths } from '@evidence/model-io';
import {
  acceptanceTiers,
  domainSeedResourceId,
  suiteStepSchema,
  type AcceptanceTier,
  type DomainSeed,
  type SuiteProjection,
  type SuiteStep,
} from '@evidence/acceptance-compiler';
import {
  compactCanonicalJson,
  digestBytes,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  brunoEnvironment,
  brunoStages,
  layoutBrunoFlows,
  renderBruno,
} from './brunoRenderer.js';
import {
  brunoCommand,
  indexPaths,
  protocolContract,
  triageCatalog,
} from './contractIndexProtocol.js';

export interface BrunoIndexContext {
  delivery?: Pick<
    DeliveryBundle,
    | 'modelName'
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

type FlowLayout = ReturnType<typeof layoutBrunoFlows>;
type IndexFlow = FlowLayout[number];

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
      const key = compactCanonicalJson(seed);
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

function fileHashes(read: (file: string) => string) {
  const hashes = new Map<string, string>();
  return (file: string) => {
    const cached = hashes.get(file);
    if (cached !== undefined) return cached;
    const digest = hash('sha256', read(file));
    hashes.set(file, digest);
    return digest;
  };
}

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
    ...(route.channelBasisRef && { channelBasisRef: route.channelBasisRef }),
    ...(route.subjectInputs?.length && { subjectInputs: route.subjectInputs }),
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
  const hashOf = fileHashes((file) => files.get(file)!);
  const fileReferences = new Map<string, string[]>();
  const referencesOf = (owner: string, object: unknown) => {
    const targets: string[] = [];
    mapUnitReferences(owner, object, (ref) => {
      targets.push(contractReferenceTarget(owner, ref).file);
      return ref;
    });
    return targets;
  };
  function locate({ method, path, id }: DeliveryRoute) {
    const file = split?.pathFileByPath.get(path);
    if (!file) {
      if (split) throw new Error('OpenAPI Path Item missing for ' + id);
      return null;
    }
    const verb = method.toLowerCase();
    const operation = units.get(file)?.[verb];
    if (!operation) throw new Error('OpenAPI operation missing for ' + id);
    const seen = new Set([file]);
    const pending = referencesOf(file, operation);
    for (const target of pending) {
      if (seen.has(target)) continue;
      const unit = units.get(target);
      if (!unit) throw new Error('OpenAPI unit missing: ' + target);
      seen.add(target);
      let targets = fileReferences.get(target);
      if (!targets)
        fileReferences.set(target, (targets = referencesOf(target, unit)));
      for (const next of targets) pending.push(next);
    }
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
        .map((file) => [releasePath(file), hashOf(file)]),
    };
  }
  const operations = new Map<string, ReturnType<typeof locate>>();
  return (route: DeliveryRoute) => {
    const key = JSON.stringify([route.id, route.method, route.path]);
    if (!operations.has(key)) operations.set(key, locate(route));
    return operations.get(key) ?? null;
  };
}

function indexOutgoing(
  steps: readonly SuiteStep[],
  delivery?: BrunoIndexContext['delivery'],
) {
  const declarations = new Map<string, Map<string, number>>();
  for (const [index, step] of steps.entries()) {
    if (!step.requiredLinkRels.length) continue;
    const key = routeKey(step.route);
    let relations = declarations.get(key);
    if (!relations) declarations.set(key, (relations = new Map()));
    for (const rel of step.requiredLinkRels)
      if (!relations.has(rel)) relations.set(rel, index);
  }
  const links = Map.groupBy(
    [...(delivery?.hypermedia ?? []), ...(delivery?.affordances ?? [])].map(
      (link, index) => ({ ...link, index }),
    ),
    ({ sourceRouteId }) => sourceRouteId,
  );
  return (keys: readonly string[], ids: readonly string[]) => {
    const required = keys
      .flatMap((key) => [...(declarations.get(key) ?? [])])
      .sort((a, b) => a[1] - b[1]);
    const outgoing = ids
      .flatMap((id) => links.get(id) ?? [])
      .sort((a, b) => a.index - b.index);
    return {
      outgoingLinks: [
        ...new Set([
          ...required.map(([rel]) => rel),
          ...outgoing.map(({ rel }) => rel),
        ]),
      ],
      targetRouteIds: [
        ...new Set(outgoing.map(({ targetRouteId }) => targetRouteId)),
      ],
    };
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
  const pending = steps.flatMap(stepDependencies);
  for (let ref = pending.pop(); ref !== undefined; ref = pending.pop()) {
    if (visited.has(ref)) continue;
    visited.add(ref);
    const prior = seenSteps.get(ref);
    if (seedRefs.has(ref)) {
      dependsOnDomainSeeds = true;
      if (!prior?.seedFallbackPath) continue;
    }
    if (!prior) continue;
    const key = routeKey(prior.route);
    const sliceKey = sliceByRoute.get(key);
    if (sliceKey) found.add(sliceKey);
    else {
      if (domainReads.has(key)) dependsOnDomainSeeds = true;
      for (const dependency of stepDependencies(prior))
        pending.push(dependency);
    }
  }
  return { dependsOn: [...found].sort(), dependsOnDomainSeeds };
}

function describeDerived({ flow, folder }: IndexFlow) {
  const { sourceFlowId, sourceStepRef } = (flow.derivation ??
    flow.counterexample)!;
  return {
    id: flow.id,
    folder,
    origin: flow.origin,
    ...(flow.derivation && {
      rule: flow.derivation.rule,
      key: flow.derivation.distinguishingKey,
    }),
    ...(flow.counterexample && {
      ruleRef: flow.counterexample.ruleRef,
      key: flow.counterexample.counterexampleId,
      title: flow.counterexample.title,
    }),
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
    const base = safeId
      ? operationId
      : `${method.toLowerCase()}-${slug || 'root'}`;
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
  flows: FlowLayout,
) {
  const { modelId } = projection;
  const authored = flows.filter(({ flow }) => flow.origin === 'authored');
  const derived = flows.filter(({ flow }) => flow.origin !== 'authored');
  const allSteps = projection.flows.flatMap(({ steps }) => steps);
  const outgoingFor = indexOutgoing(allSteps, delivery);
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
  const derivedByRoute = Map.groupBy(derived, ({ flow }) => {
    const last = flow.steps.at(-1);
    return last && routeKey(last.route);
  });
  const derivedReads = Map.groupBy(
    derived.filter(({ flow }) => {
      const last = flow.steps.at(-1);
      return (
        last?.stepKind === 'domain_read' || last?.stepKind === 'aggregate_read'
      );
    }),
    ({ flow }) => flow.steps.at(-1)!.route.path,
  );
  const authoredReads = Map.groupBy(
    authored.flatMap((entry) =>
      entry.flow.steps.flatMap((step, index) =>
        step.route.method === 'GET'
          ? [{ entry, index, path: step.route.path }]
          : [],
      ),
    ),
    ({ path }) => path,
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
  const domain = collectDomainSeeds(authored, routes, delivery);
  const domainResources = {
    ...domain,
    routes: domain.routes.map((route) => ({
      routeId: route.id,
      activatedByStories: route.activatedByStories ?? [],
      refs: { operation: operationOf(route)?.refs.operation ?? null },
      bruno: {
        reads: (authoredReads.get(route.path) ?? []).map(
          ({ entry: { flow, requestPaths }, index }) => ({
            flowId: flow.id,
            file: requestPaths[index],
            command: brunoCommand(requestPaths.slice(0, index + 1), {
              bail: true,
            }),
          }),
        ),
        checks: (derivedReads.get(route.path) ?? []).map(describeDerived),
      },
      allowedRoles: allowedCallerRoleRefs(route),
      outgoingLinks: outgoingFor([routeKey(route)], [route.id]).outgoingLinks,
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
  const hashBrunoFile = fileHashes((file) => {
    const content = brunoFiles[file];
    if (content === undefined)
      throw new Error('Bruno dependency missing: ' + file);
    return content;
  });
  const fileDigest = (file: string) => [file, hashBrunoFile(file)];
  const collectionDigests = [
    'bruno.json',
    'collection.bru',
    `environments/${brunoEnvironment}.bru`,
  ]
    .filter((file) => Object.hasOwn(brunoFiles, file))
    .map(fileDigest);
  const foldersOf = ({ flow, folder }: IndexFlow) =>
    [
      `${brunoStages[flow.tier].folder}/folder.bru`,
      `${folder}/folder.bru`,
    ].filter((file) => Object.hasOwn(brunoFiles, file));
  let missingRouteMetadata = false;
  for (const layout of authored) {
    const { flow, folder, requestPaths } = layout;
    const seenSteps = new Map<string, SuiteStep>();
    const seedRefs = new Set(flow.domainSeeds.map(({ ref }) => ref));
    const indexes = new Map(flow.steps.map(({ ref }, i) => [ref, i]));
    for (const [index, step] of flow.steps.entries()) {
      const { method, path } = step.route;
      const key = routeKey(step.route);
      seenSteps.set(step.ref, step);
      if (
        (method === 'GET' &&
          (!step.ref.startsWith(`${flow.id}#`) || !byOperation.has(key))) ||
        step.expectedAllow ||
        sliceByRoute.has(key)
      )
        continue;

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
      const getRoute = method === 'GET' ? route : route && canonicalGet(route);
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
        getRoute ? [key, routeKey(getRoute)] : [key],
        [...routeIds].filter((id): id is string => id !== undefined),
      );
      const prefixFiles = requestPaths.slice(0, index + 1);
      const inPlaceDerived: ReturnType<typeof describeDerived>[] = [];
      const otherDerived: ReturnType<typeof describeDerived>[] = [];
      for (const candidate of derivedByRoute.get(key) ?? []) {
        const { sourceFlowId, sourceStepRef } = (candidate.flow.derivation ??
          candidate.flow.counterexample)!;
        const inPlace =
          sourceFlowId === flow.id &&
          (indexes.get(sourceStepRef) ?? Infinity) <= index;
        (inPlace ? inPlaceDerived : otherDerived).push(
          describeDerived(candidate),
        );
      }
      const scope =
        step.stepKind === 'domain_write' ? { scope: 'domain' as const } : {};
      const card = {
        ...scope,
        activatedByStories: route?.activatedByStories ?? [],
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
          // Cards retain the suite schema's field order for typed poll records.
          asyncPoll: step.asyncPoll
            ? suiteStepSchema.shape.asyncPoll.parse(step.asyncPoll)
            : null,
        },
        refs: {
          post: method === 'POST' ? (post?.refs ?? null) : null,
          ...(step.stepKind === 'domain_write' && {
            write: post?.refs ?? null,
          }),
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
          targetSlices: [] as string[],
        },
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
        ...scope,
        activatedByStories: route?.activatedByStories ?? [],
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
          [
            ...collectionDigests,
            ...[...foldersOf(layout), ...prefixFiles].map(fileDigest),
          ],
          inPlaceDerived
            .flatMap(({ id }) => {
              const derivedFlow = derivedById.get(id)!;
              return [...foldersOf(derivedFlow), ...derivedFlow.requestPaths];
            })
            .map(fileDigest),
        ],
      });
    }
  }

  // Selected optional operations have a contract even without a rehearsal.
  for (const route of routes) {
    const key = routeKey(route);
    if (!route.domainWrite || sliceByRoute.has(key)) continue;
    const sliceKey = keys.get(key)!;
    sliceByRoute.set(key, sliceKey);
    const file = `index/slices/${sliceKey}.json`;
    const write = operationOf(route);
    const detail = canonicalGet(route);
    const get = detail && operationOf(detail);
    const common = {
      scope: 'domain',
      sliceKey,
      dependsOn: [] as string[],
      dependsOnDomainSeeds: false,
      tier: null,
    };
    const card = {
      ...common,
      introducedIn: null,
      refs: {
        write: write?.refs ?? null,
        post: route.method === 'POST' ? (write?.refs ?? null) : null,
        get: get?.refs ?? null,
      },
      runtime: runtimeOf(route),
      bruno: null,
      navigation: { targetSlices: [], outgoingLinks: [] },
    };
    const entry = {
      ...common,
      routeId: route.id,
      activatedByStories: route.activatedByStories ?? [],
      method: route.method,
      path: route.path,
      contextRef: route.contextRef,
      digest: '',
      file: `${indexPaths.acceptanceDir}/${file}`,
    };
    slices.push(entry);
    pendingCards.push({
      file,
      card,
      entry,
      targets: [],
      inputs: [write?.dependencies ?? [], get?.dependencies ?? []],
    });
  }
  // A shorter business flow may have introduced a slice before a journey
  // supplies its aggregate. Merge that dependency without changing the prefix.
  for (const { flow } of authored) {
    if (!flow.steps.some((step) => step.seedFallbackPath)) continue;
    const byRef = new Map(flow.steps.map((step) => [step.ref, step]));
    for (const step of flow.steps) {
      if (step.stepKind) continue;
      const slice = slices.find(
        (entry) => entry.sliceKey === sliceByRoute.get(routeKey(step.route)),
      );
      if (!slice) continue;
      for (const ref of step.dependencies) {
        const read = byRef.get(ref);
        if (!read?.seedFallbackPath) continue;
        for (const id of read.dependencies) {
          const upstream = byRef.get(id);
          if (upstream?.stepKind !== 'domain_write') continue;
          const target = sliceByRoute.get(routeKey(upstream.route));
          if (target && !slice.dependsOn.includes(target))
            slice.dependsOn.push(target);
        }
      }
      slice.dependsOn.sort();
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
    entry.digest = `sha256:${hash('sha256', compactCanonicalJson([card, ...inputs]))}`;
  }

  const tierCounts = {
    smoke: 0,
    happy: 0,
    rule_counterexample: 0,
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
      ruleCounterexamples: gate(['rule_counterexample']),
      full: gate(acceptanceTiers),
    },
    flowIsolation:
      'Tier commands require per-flow ledger isolation. If isolation is manual, run one generated flow folder at a time with --env test and reset the ledger before the next folder. A null command means no flows in that gate.',
    unexercisedPostRoutes: routes
      .filter(
        (route) => route.method !== 'GET' && !sliceByRoute.has(routeKey(route)),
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
      paths: indexPaths,
      activatedByStories: [
        ...new Set(routes.flatMap((route) => route.activatedByStories ?? [])),
      ].sort(),
      model: {
        id: modelId,
        name: delivery?.modelName ?? modelId,
        digest: delivery?.digests?.model ?? null,
        mediaType: HAL_MEDIA_TYPE,
      },
      env: {
        host: projection.execution.acceptance.targetHost,
        environment: brunoEnvironment,
      },
      contexts: (delivery?.contexts ?? []).map(
        ({ id, kind, name, routes }) => ({
          id,
          kind,
          name,
          routeCount: routes.length,
        }),
      ),
      tierCounts,
      contract: protocolContract(
        projection.execution.auth,
        projection.execution.acceptance,
        projection.execution.curieHrefTemplate,
      ),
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
  brunoFiles?: Readonly<Record<string, string>>,
  layout = layoutBrunoFlows(projection.flows),
): Record<string, string> {
  const index = buildContractIndex(
    projection,
    context,
    brunoFiles ?? renderBruno(projection, {}, layout),
    layout,
  );
  return Object.fromEntries(
    Object.entries(index).map(([file, value]) => [
      file,
      `${JSON.stringify(value, null, 2)}\n`,
    ]),
  );
}
