import {
  allowedCallerRoleRefs,
  excerptOpenApiOperation,
  type DeliveryRoute,
  type EvidenceApiSnapshot,
} from '@evidence/api/delivery';
import {
  createDomainGraph,
  digestOf,
  modelSourcePaths,
  receiptCalculation,
  semanticQueryOf,
  type SemanticMatch,
} from '@evidence/model-core';
import {
  compactCanonicalJson,
  compareText,
  encodeUriJsonPointerSegment,
  equalJsonData,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  acceptanceObligationOccurrence,
  acceptancePlanDigest,
  validateAcceptancePlan,
} from './acceptancePlan.js';
import type {
  AcceptanceObligation,
  AcceptancePlanFlow,
  AcceptancePlanSource,
  AcceptancePlanStep,
} from './acceptancePlanSchema.js';
import {
  implementationBatches,
  type ImplementationBatch,
} from './implementationDependencies.js';
import {
  implementationOccurrenceKey,
  implementationPrefixObligations,
  implementationSemanticDigest,
  implementationSliceKey,
  validateImplementationSlice,
  type ImplementationCase,
  type ImplementationDerivedPrefix,
  type ImplementationOccurrence,
  type ImplementationOperation,
  type ImplementationPrefixCheck,
  type ImplementationSeed,
  type ImplementationSlice,
} from './implementationSliceSchema.js';
import { openApiResponseDigests } from './openApiResponses.js';
import { domainSeedResourceId } from './pathValues.js';

export interface ImplementationContextInput {
  model: DomainModelDocument;
  delivery: Pick<
    EvidenceApiSnapshot,
    | 'modelId'
    | 'digests'
    | 'routes'
    | 'contexts'
    | 'hypermedia'
    | 'affordances'
    | 'asyncSeams'
    | 'variationPoints'
    | 'openapi'
  >;
  plan: unknown;
  expectedSource?: AcceptancePlanSource;
}

function capabilityIdentity(
  route: DeliveryRoute,
  entityContext: string | undefined,
): ImplementationSlice['data']['identity'] {
  return {
    contextRef:
      route.purpose === 'sign'
        ? (entityContext ?? route.contextRef)
        : route.contextRef,
    kind: route.method === 'GET' ? 'read' : 'write',
    // Direct and proposal-based signing produce the same modeled evidence.
    capabilityRef:
      route.purpose === 'sign' ? `sign:${route.entityRef}` : route.id,
  };
}

const unique = (values: Iterable<string>) =>
  [...new Set(values)].sort(compareText);
const indexedSource = (path: string, pointer = '#') => ({
  file: path,
  pointer,
});

function prerequisites(
  step: AcceptancePlanStep,
  byOccurrence: ReadonlyMap<string, AcceptancePlanStep>,
  seeds: ReadonlyMap<string, ImplementationSeed>,
  seedByCapture: ReadonlyMap<string, string>,
  byRoute: ReadonlyMap<string, string>,
  dependencySteps: readonly ReadonlyMap<string, AcceptancePlanStep>[],
) {
  const owner = byRoute.get(step.route.id);
  const keys = new Set<string>();
  const usedSeeds = new Set<string>();
  const pending = new Set<string>();
  const resolveStep = (ref: string) =>
    byOccurrence.get(ref) ??
    dependencySteps.map((steps) => steps.get(ref)).find(Boolean);
  function addInputs({
    occurrenceId,
    route,
    dependencies,
    ifMatchFrom,
    navigation,
    parameters,
    asyncPoll,
  }: AcceptancePlanStep) {
    // Preflight reads own their captures. A read addressed by a prior write
    // keeps its causal inputs even when it has a fixture fallback for replays.
    if (route.method === 'GET' && navigation.kind === 'entry') {
      const seed = seeds.get(occurrenceId);
      if (
        seed &&
        seed.entityRef === route.entityRef &&
        seed.path === navigation.path
      )
        usedSeeds.add(occurrenceId);
    }
    for (const ref of dependencies) pending.add(ref);
    if (ifMatchFrom) pending.add(ifMatchFrom);
    if (navigation.kind !== 'entry') pending.add(navigation.fromStepRef);
    for (const bindings of [
      parameters,
      ...(asyncPoll?.results.map(({ parameters }) => parameters) ?? []),
    ])
      for (const capture of Object.values(bindings)) {
        const seed = seedByCapture.get(capture);
        if (seed) usedSeeds.add(seed);
      }
  }
  addInputs(step);
  for (const ref of pending) {
    // A domain preflight supersedes the fixture of the same name for step dependencies.
    const prior = resolveStep(ref);
    if (!prior) {
      if (!seeds.has(ref))
        throw new Error(`SLICE_DEPENDENCY: ${step.occurrenceId} -> ${ref}`);
      usedSeeds.add(ref);
      continue;
    }
    const key = byRoute.get(prior.route.id);
    // Intermediate reads can carry state or navigation from a causal write.
    if (key && key !== owner && prior.route.method !== 'GET') keys.add(key);
    else addInputs(prior);
  }
  // Fixture-to-fixture dependencies stay in the seed namespace even after a preflight.
  for (const ref of usedSeeds)
    for (const dependency of seeds.get(ref)!.dependsOn)
      usedSeeds.add(dependency);
  return {
    dependsOn: unique(keys),
    seeds: [...seeds.values()].filter(({ ref }) => usedSeeds.has(ref)),
  };
}

type SourceLocation = { file: string; pointer: string };
type NamedSource = { id: string; source: SourceLocation };

export interface ImplementationContext {
  source: AcceptancePlanSource;
  planDigest: string;
  slices: ImplementationSlice[];
  excludedOperations: (Pick<
    ImplementationOperation,
    'routeId' | 'operationId' | 'path' | 'method' | 'pointer'
  > & { reason: string })[];
  batches: ImplementationBatch[];
  contexts: Pick<
    ImplementationContextInput['delivery']['contexts'][number],
    'id' | 'kind' | 'name'
  >[];
  stories: NamedSource[];
  entities: (NamedSource & {
    fields: { name: string; source: SourceLocation }[];
  })[];
  rules: NamedSource[];
  domainResources: {
    seeds: ImplementationSeed[];
    reads: (Pick<
      ImplementationOperation,
      'routeId' | 'operationId' | 'pointer' | 'allowedRoles'
    > & { sliceKey: string })[];
  };
}

export function buildImplementationContext({
  model,
  delivery,
  plan: raw,
  expectedSource,
}: ImplementationContextInput): ImplementationContext {
  const plan = validateAcceptancePlan(raw, expectedSource);
  if (
    plan.source.modelId !== model.manifest.id ||
    plan.source.modelId !== delivery.modelId ||
    plan.source.modelDigest !== digestOf(model) ||
    plan.source.modelDigest !== delivery.digests.model
  )
    throw new Error(
      'SLICE_SOURCE: model, delivery and acceptance plan must share a snapshot',
    );
  if (
    !equalJsonData(
      openApiResponseDigests(delivery.openapi, plan.data.flows),
      plan.data.openApiResponses,
    )
  )
    throw new Error(
      'SLICE_SOURCE: OpenAPI response bindings differ from the acceptance plan',
    );

  const {
    routes,
    contexts,
    hypermedia,
    affordances,
    asyncSeams,
    variationPoints,
    openapi,
  } = delivery;
  const groups = new Map<
    string,
    {
      identity: ImplementationSlice['data']['identity'];
      routes: DeliveryRoute[];
    }
  >();
  const byRoute = new Map<string, string>();
  const routeIds = new Set<string>();
  const operationIds = new Set<string>();
  const addresses = new Set<string>();
  const graph = createDomainGraph(model);
  const modelRules = new Map(model.rules.map((rule) => [rule.id, rule]));
  for (const route of routes) {
    const entity = graph.getEntity(route.entityRef);
    const identity = capabilityIdentity(
      route,
      entity && 'contextRef' in entity ? entity.contextRef : undefined,
    );
    const sliceKey = implementationSliceKey(identity);
    const address = `${route.method} ${route.path}`;
    if (
      routeIds.has(route.id) ||
      operationIds.has(route.operationId) ||
      addresses.has(address)
    )
      throw new Error(`SLICE_OPERATION: duplicated route ${route.id}`);
    routeIds.add(route.id);
    operationIds.add(route.operationId);
    addresses.add(address);
    const group = groups.get(sliceKey) ?? { identity, routes: [] };
    group.routes.push(route);
    groups.set(sliceKey, group);
    byRoute.set(route.id, sliceKey);
  }
  const excludedOperations: ImplementationContext['excludedOperations'] = [];
  if (plan.data.routePolicy.hypermedia.exposeApiRoot) {
    const root = {
      method: 'GET',
      path: '/',
      operationId: 'getApiRoot',
    } as const;
    excludedOperations.push({
      ...root,
      routeId: 'api.root',
      pointer: excerptOpenApiOperation(openapi, root).pointer,
      reason: 'Service discovery has no separate domain implementation.',
    });
  }
  const obligationGroups = Map.groupBy(
    plan.data.obligations,
    implementationOccurrenceKey,
  );
  const authoredCases = new Map<string, ImplementationCase>();
  const cases = new Map<string, ImplementationCase[]>();
  const prefixes = new Map<
    string,
    {
      occurrences: ImplementationDerivedPrefix[];
      checks: ImplementationPrefixCheck[];
      refs: Map<string, number>;
    }
  >();
  const exercise = new Set<string>();
  const domainSeeds: ImplementationSeed[] = [];
  const sortedFlows = [...plan.data.flows].sort((a, b) =>
    compareText(a.id, b.id),
  );
  // Preserve execution order within each flow. Flow enumeration is not capability identity.
  const flows = [
    ...sortedFlows.filter(({ origin }) => origin === 'authored'),
    ...sortedFlows.filter(({ origin }) => origin !== 'authored'),
  ];
  const stepsByFlow = new Map(
    plan.data.flows.map((flow) => [
      flow.id,
      new Map(flow.steps.map((step) => [step.occurrenceId, step])),
    ]),
  );
  for (const flow of flows) {
    const {
      id: flowId,
      steps,
      tier,
      origin,
      parentFlowId,
      dependsOnFlows,
      derivation,
      counterexample,
    } = flow;
    const source = derivation ?? counterexample;
    const negativeOf = source && {
      flowId: source.sourceFlowId,
      occurrenceId: source.sourceStepRef,
    };
    const failure =
      source &&
      steps.find(({ provenance }) => provenance.purpose === 'negative')!;
    const failureSlice = failure && byRoute.get(failure.route.id);
    const seeds = new Map(
      flow.domainSeeds.map((seed) => [
        seed.ref,
        {
          ...seed,
          flowId,
          instanceId: domainSeedResourceId(seed.ref, seed.values),
        },
      ]),
    );
    if (origin === 'authored') domainSeeds.push(...seeds.values());
    const seedByCapture = new Map<string, string>();
    for (const { ref, captures } of seeds.values())
      for (const capture of Object.keys(captures))
        seedByCapture.set(capture, ref);
    const byOccurrence = new Map(
      steps.map((step) => [step.occurrenceId, step]),
    );
    const credentials = new Map<
      string,
      AcceptancePlanFlow['initialCredentials'][number]
    >();
    for (const step of steps) {
      const { occurrenceId, route, actingRoleRef, actorSlot } = step;
      for (const credential of flow.initialCredentials) {
        if (
          credential.roleRef === actingRoleRef &&
          credential.actorSlot === (actorSlot ?? 'primary') &&
          !step.omitAuth
        )
          credentials.set(JSON.stringify(credential), credential);
      }
      const sliceKey = byRoute.get(route.id);
      if (!sliceKey && route.id !== 'api.root')
        throw new Error(`SLICE_OPERATION: plan uses unknown route ${route.id}`);
      const key = implementationOccurrenceKey({ flowId, occurrenceId });
      const checked = obligationGroups.get(key) ?? [];
      if (failure && step !== failure) {
        // Root discovery has no card. Index its replay on the failure's card.
        const owner = sliceKey ?? failureSlice;
        if (!owner) throw new Error(`SLICE_PREFIX_OWNER: ${key}`);
        if (checked.length) {
          let group = prefixes.get(owner);
          if (!group) {
            group = { occurrences: [], checks: [], refs: new Map() };
            prefixes.set(owner, group);
          }
          group.occurrences.push({
            flowId,
            occurrenceId,
            routeId: route.id,
            failureOccurrenceId: failure.occurrenceId,
            checkRefs: [...checked]
              .sort((a, b) => compareText(a.obligationId, b.obligationId))
              .map(({ assertion, origin, requires }) => {
                const check = { assertion, origin, requires };
                const signature = compactCanonicalJson(check);
                const existing = group.refs.get(signature);
                if (existing !== undefined) return existing;
                const ref = group.checks.length;
                group.refs.set(signature, ref);
                group.checks.push(check);
                return ref;
              }),
          });
        }
        continue;
      }
      if (!sliceKey) continue;
      const upstream = prerequisites(
        step,
        byOccurrence,
        seeds,
        seedByCapture,
        byRoute,
        dependsOnFlows.map((id) => stepsByFlow.get(id)!).filter(Boolean),
      );
      const calculations: ImplementationCase['calculations'] = [];
      if (origin === 'authored' && route.entityRef) {
        const entityRef = route.entityRef;
        const facts = {
          ...plan.data.exampleValues[occurrenceId],
          ...step.inputs,
        };
        for (const {
          assertion,
          origin: { field },
        } of checked)
          if (field?.entityRef === entityRef && assertion.kind === 'json-equal')
            facts[field.name] = assertion.expected;
        const operands = Object.entries(facts).flatMap(([name, rawValue]) => {
          const attribute = graph.attribute(entityRef, name);
          return attribute
            ? [
                {
                  name,
                  label: attribute.label,
                  rawValue,
                  value: String(rawValue),
                },
              ]
            : [];
        });
        for (const {
          origin: { field, ruleRef },
        } of checked) {
          if (!field || !ruleRef) continue;
          const result = operands.find(({ name }) => name === field.name);
          const display =
            result &&
            receiptCalculation(
              modelRules.get(ruleRef),
              entityRef,
              result,
              operands,
            );
          if (display)
            calculations.push({ ruleRef, field: field.name, display });
        }
      }
      const item: ImplementationCase = {
        flowId,
        occurrenceId,
        tier,
        origin,
        step,
        initialCredentials: [...credentials.values()],
        obligations: [...checked].sort((a, b) =>
          compareText(a.obligationId, b.obligationId),
        ),
        calculations,
        ...upstream,
        ...(parentFlowId && { parentFlowId }),
        ...(negativeOf && { negativeOf }),
        ...(derivation && { derivation }),
        ...(counterexample && { counterexample }),
      };
      if (origin === 'authored') {
        authoredCases.set(key, item);
        exercise.add(route.id);
      } else if (
        negativeOf &&
        !authoredCases.has(implementationOccurrenceKey(negativeOf)) &&
        route.id !== 'api.root'
      ) {
        const original = flows
          .find(({ id }) => id === negativeOf.flowId)
          ?.steps.find(
            ({ occurrenceId }) => occurrenceId === negativeOf.occurrenceId,
          );
        if (original?.route.id !== 'api.root')
          throw new Error(`SLICE_NEGATIVE_SOURCE: ${key}`);
      }
      const list = cases.get(sliceKey) ?? [];
      list.push(item);
      cases.set(sliceKey, list);
    }
  }

  const items = [
    ...model.entities,
    ...model.rules,
    ...model.stories,
    ...model.readStories,
    ...(model.domainStories ?? []),
    ...model.journeys,
  ];
  const paths = modelSourcePaths(items);
  const query = semanticQueryOf(graph, plan.source);
  const ruleSemantics = new Map<string, SemanticMatch>();
  const details = routes.filter(
    ({ method, responseShape }) => method === 'GET' && responseShape === 'item',
  );
  const detailFor = (route: DeliveryRoute) => {
    const candidates = details.filter(
      (candidate) =>
        candidate.path === candidate.itemPath &&
        candidate.itemPath === route.itemPath &&
        candidate.entityRef === route.entityRef &&
        candidate.contextRef === route.contextRef &&
        Object.entries(route.parameterEntityRefs).every(
          ([name, entityRef]) =>
            candidate.parameterEntityRefs[name] === entityRef,
        ),
    );
    const activated = candidates.filter((candidate) =>
      (candidate.activatedByStories ?? []).some((storyId) =>
        (route.activatedByStories ?? []).includes(storyId),
      ),
    );
    return (activated.length ? activated : candidates).sort((a, b) =>
      compareText(a.id, b.id),
    )[0];
  };
  const operationOf = new Map(
    routes.map((route) => {
      const {
        id: routeId,
        method,
        path,
        itemPath,
        operationId,
        purpose,
        contextRef,
        entityRef,
      } = route;
      const read = detailFor(route);
      const {
        fields,
        derived,
        stamped,
        serviceIds,
        serviceValues,
        outputFields,
        domainWrite,
        requiresAuth,
        cacheContract,
        idempotencyHeader,
        capabilities,
        contractRef,
        requestRef,
        confirmationRef,
        shape,
        uniquenessScope,
        parameterEntityRefs,
        lineageRefs,
        causalPredecessors,
        channelBasisRef,
        subjectInputs,
        exposure,
        breachBranch,
      } = route;
      const ownFields = [
        ...derived,
        ...stamped,
        ...serviceIds,
        ...serviceValues,
      ];
      const forbidden = new Map(
        ownFields.map(({ name, reason }) => [name, { name, reason }]),
      );
      if (!forbidden.has('id'))
        forbidden.set('id', { name: 'id', reason: 'service-id' });
      const forbiddenFields = [...forbidden.values()];
      return [
        routeId,
        {
          routeId,
          method,
          path,
          itemPath,
          operationId,
          purpose,
          contextRef,
          entityRef,
          ...excerptOpenApiOperation(openapi, route),
          status: exercise.has(routeId) ? 'exercised' : 'unexercised',
          allowedRoles: unique(allowedCallerRoleRefs(route)),
          activatedByStories: unique(route.activatedByStories ?? []),
          ...(method !== 'GET' &&
            read?.entityRef === entityRef && { canonicalReadRouteId: read.id }),
          contract: {
            fields,
            derived,
            stamped,
            serviceIds,
            serviceValues,
            outputFields,
            domainWrite,
            requiresAuth,
            cacheContract,
            idempotencyHeader,
            capabilities,
            contractRef,
            requestRef,
            confirmationRef,
            shape,
            uniquenessScope,
            parameterEntityRefs,
            lineageRefs,
            causalPredecessors,
            channelBasisRef,
            subjectInputs,
            exposure,
            breachBranch,
            forbiddenFields,
          },
        },
      ] as const;
    }),
  );
  const links = Map.groupBy(
    [...hypermedia, ...affordances],
    ({ sourceRouteId }) => sourceRouteId,
  );
  const skipped = Map.groupBy(
    plan.data.skippedDerivations ?? [],
    ({ sourceFlowId, sourceStepRef }) =>
      implementationOccurrenceKey({
        flowId: sourceFlowId,
        occurrenceId: sourceStepRef,
      }),
  );
  const tierRank = new Map(
    plan.data.stages.map(({ tier }, index) => [tier, index]),
  );
  const slices = [...groups.keys()].sort(compareText).map((sliceKey) => {
    const { identity, routes: owned } = groups.get(sliceKey)!;
    owned.sort((a, b) => compareText(a.id, b.id));
    const operations = owned.map(({ id }) => operationOf.get(id)!);
    const operationCases = cases.get(sliceKey) ?? [];
    operationCases.sort(
      (a, b) =>
        tierRank.get(a.tier)! - tierRank.get(b.tier)! ||
        compareText(a.flowId, b.flowId),
    );
    const first = operationCases.find(({ origin }) => origin === 'authored');
    const reads = unique(
      operations.flatMap(({ canonicalReadRouteId }) =>
        canonicalReadRouteId ? [canonicalReadRouteId] : [],
      ),
    );
    const visible = [
      ...owned,
      ...reads.map((id) => routes.find((route) => route.id === id)!),
    ];
    const visibleIds = new Set(visible.map(({ id }) => id));
    const entityRefs = unique(visible.map(({ entityRef }) => entityRef));
    const rules = unique([
      ...visible.flatMap((route) => [
        ...route.rules.map(({ id }) => id),
        ...Object.values(route.operation).flat(),
        ...route.outputFields.flatMap(({ ruleRef }) =>
          ruleRef ? [ruleRef] : [],
        ),
      ]),
      ...operationCases.flatMap(({ counterexample }) =>
        counterexample ? [counterexample.ruleRef] : [],
      ),
    ]).map((id) => {
      const definition = modelRules.get(id);
      if (!definition) throw new Error(`SLICE_RULE: ${id}`);
      const data =
        ruleSemantics.get(id) ?? query({ kind: 'rule', ruleId: id }).data;
      if (data.status !== 'found') throw new Error(data.code);
      ruleSemantics.set(id, data);
      return {
        id,
        source: data.location,
        definition,
        reads: data.reads.map(({ entityRef, attribute, binding }) => ({
          entityRef,
          attribute,
          binding,
        })),
        unknownReads: data.unknownReads,
      };
    });
    const seams = asyncSeams.filter((seam) =>
      [
        seam.requestRouteId,
        ...seam.confirmRouteIds,
        ...seam.breachRouteIds,
      ].some((id) => visibleIds.has(id)),
    );
    const seamIds = new Set(seams.map(({ id }) => id));
    const unexercisedRouteIds = operations
      .filter(({ status }) => status === 'unexercised')
      .map(({ routeId }) => routeId);
    const data = JSON.parse(
      compactCanonicalJson({
        sliceKey,
        identity,
        summary: (
          owned.find(({ contextRef }) => contextRef === identity.contextRef) ??
          owned[0]!
        ).summary,
        entityRefs,
        dependsOn: unique(
          operationCases
            .filter(({ origin }) => origin === 'authored')
            .flatMap(({ dependsOn }) => dependsOn),
        ),
        operations,
        supportingReads: reads.map((id) => operationOf.get(id)!),
        cases: operationCases,
        derivedPrefixes: prefixes.get(sliceKey)?.occurrences ?? [],
        prefixChecks: prefixes.get(sliceKey)?.checks ?? [],
        ...(first && {
          firstCase: { flowId: first.flowId, occurrenceId: first.occurrenceId },
        }),
        coverage: {
          status: first ? 'exercised' : 'unexercised',
          unexercisedRouteIds,
          ...(!first && {
            reason:
              'No authored acceptance occurrence for this capability. Add a model story and compile formal acceptance before reporting coverage.',
          }),
        },
        rules,
        navigation: visible
          .flatMap(({ id }) =>
            (links.get(id) ?? []).map((link) => ({
              sourceRouteId: link.sourceRouteId,
              targetRouteId: link.targetRouteId,
              rel: link.rel,
              targetSliceKey: byRoute.get(link.targetRouteId),
              hrefTemplate: 'href' in link ? link.href : link.target,
            })),
          )
          .sort((a, b) =>
            compareText(compactCanonicalJson(a), compactCanonicalJson(b)),
          ),
        asyncSeams: [...seams].sort((a, b) => compareText(a.id, b.id)),
        variationPoints: variationPoints
          .filter((point) => point.asyncSeamIds.some((id) => seamIds.has(id)))
          .sort((a, b) => compareText(a.id, b.id)),
        skippedDerivations: operationCases
          .filter(({ origin }) => origin === 'authored')
          .flatMap(
            (item) => skipped.get(implementationOccurrenceKey(item)) ?? [],
          ),
      }),
    ) as ImplementationSlice['data'];
    const policyDigest = digestOf({
      clockHeader: plan.data.execution.acceptance.clockHeader,
      auth: {
        ...plan.data.execution.auth,
        publicReadContexts:
          plan.data.execution.auth.publicReadContexts.includes(
            identity.contextRef,
          )
            ? [identity.contextRef]
            : [],
      },
      ...(data.operations.some(({ method }) => method === 'GET') && {
        cache: plan.data.routePolicy.cache,
      }),
    });
    return validateImplementationSlice({
      kind: 'ImplementationSlice',
      schemaVersion: 1,
      source: {
        kind: 'model',
        modelId: plan.source.modelId,
        contentDigest: implementationSemanticDigest(data, policyDigest),
        policyDigest,
      },
      data,
    });
  });

  const domainContexts = new Set(
    contexts.filter(({ kind }) => kind === 'domain').map(({ id }) => id),
  );
  const seedEntities = new Set(domainSeeds.map(({ entityRef }) => entityRef));
  const domainRoutes = [...operationOf.values()].filter(
    ({ method, contextRef, entityRef, contract }) =>
      method === 'GET' &&
      (domainContexts.has(contextRef) ||
        (contract.exposure === 'internal' && seedEntities.has(entityRef))),
  );
  const stories = [
    ...model.stories,
    ...model.readStories,
    ...(model.domainStories ?? []),
    ...model.journeys,
  ];
  return {
    source: plan.source,
    planDigest: acceptancePlanDigest(plan),
    slices,
    excludedOperations,
    batches: implementationBatches(
      new Map(slices.map(({ data }) => [data.sliceKey, data.dependsOn])),
    ),
    contexts: contexts
      .map(({ id, kind, name }) => ({ id, kind, name }))
      .sort((a, b) => compareText(a.id, b.id)),
    stories: stories
      .map(({ id }) => ({ id, source: indexedSource(paths.get(id)!) }))
      .sort((a, b) => compareText(a.id, b.id)),
    entities: [...model.entities]
      .sort((a, b) => compareText(a.id, b.id))
      .map(({ id, attributes }) => ({
        id,
        source: indexedSource(paths.get(id)!),
        fields: (attributes ?? []).map(({ name }, index) => ({
          name,
          source: indexedSource(
            paths.get(id)!,
            `#/attributes/${encodeUriJsonPointerSegment(String(index))}`,
          ),
        })),
      })),
    rules: [...modelRules.keys()]
      .sort(compareText)
      .map((id) => ({ id, source: indexedSource(paths.get(id)!) })),
    domainResources: {
      seeds: domainSeeds,
      reads: domainRoutes
        .map(({ routeId, operationId, pointer, allowedRoles }) => ({
          routeId,
          operationId,
          pointer,
          allowedRoles,
          sliceKey: byRoute.get(routeId)!,
        }))
        .sort((a, b) => compareText(a.routeId, b.routeId)),
    },
  };
}

export type ImplementationTarget =
  | { sliceKey: string }
  | { obligationId: string }
  | { operationId: string }
  | { method: string; path: string }
  | ImplementationOccurrence;

export interface ImplementationContextMatch {
  slice: ImplementationSlice;
  occurrence?: ImplementationCase;
  prefixOccurrence?: ImplementationDerivedPrefix & {
    obligations: AcceptanceObligation[];
  };
  operation?: ImplementationOperation;
}

/** Live reader. Occurrence selection never falls back to a sibling call. */
export function readImplementationContext(
  context: ImplementationContext,
  target: ImplementationTarget,
): ImplementationContextMatch {
  const obligation =
    'obligationId' in target
      ? acceptanceObligationOccurrence(target.obligationId)
      : undefined;
  const matches = context.slices.flatMap<ImplementationContextMatch>(
    (slice) => {
      const { data } = slice;
      if ('sliceKey' in target)
        return target.sliceKey === data.sliceKey ? [{ slice }] : [];
      if ('flowId' in target || 'obligationId' in target) {
        const obligationId =
          'obligationId' in target ? target.obligationId : undefined;
        const identity = 'flowId' in target ? target : obligation;
        if (!identity) return [];
        const matchesOccurrence = (item: ImplementationOccurrence) =>
          item.flowId === identity.flowId &&
          item.occurrenceId === identity.occurrenceId;
        const occurrence = data.cases.find(
          (item) =>
            matchesOccurrence(item) &&
            (obligationId === undefined ||
              item.obligations.some(
                (obligation) => obligation.obligationId === obligationId,
              )),
        );
        if (occurrence) return [{ slice, occurrence }];
        for (const prefix of data.derivedPrefixes) {
          if (!matchesOccurrence(prefix)) continue;
          const obligations = implementationPrefixObligations(data, prefix);
          if (
            obligationId === undefined ||
            obligations.some(
              (obligation) => obligation.obligationId === obligationId,
            )
          )
            return [{ slice, prefixOccurrence: { ...prefix, obligations } }];
        }
        return [];
      }
      const operation = data.operations.find((operation) =>
        'operationId' in target
          ? target.operationId === operation.operationId
          : target.method === operation.method &&
            target.path === operation.path,
      );
      return operation ? [{ slice, operation }] : [];
    },
  );
  if (matches.length !== 1)
    throw new Error(
      `SLICE_TARGET: expected one target for ${compactCanonicalJson(target)}`,
    );
  return matches[0]!;
}
