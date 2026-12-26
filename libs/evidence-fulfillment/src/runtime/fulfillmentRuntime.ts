import {
  type RuleExecutionOutcome,
  type FulfillmentPair,
  createDomainGraph,
  deriveValues,
  executeRule,
  resolveRuleBindings,
  ruleReadsClock,
  isChannelEvidence,
  isDomainParticipant,
} from '@evidence/model-core';
import { validateTypedValue } from '@evidence/cel';
import {
  isAttributeSourceReference,
  isFulfillmentRequest,
  isTimestampText,
  ruleRejectionContract,
  timeAttributeOf,
  type DomainModelDocument,
  type EvidenceEntityAST,
  type RuleAST,
} from '@evidence/schema';
import {
  fixedProblem,
  type FixedProblemCode,
  type ProblemResponse,
} from '@evidence/delivery-contracts';
import { capabilityRequirements } from '../delivery/capabilities.js';
import {
  channelSigningRoles,
  signingEvidenceRef,
} from '../delivery/channelSigning.js';
import { invokeCapabilities } from './capabilities.js';
import { fieldFor, subjectField } from '../delivery/fieldOrigin.js';
import {
  buildRouteAddresses,
  type RouteAddress,
} from '../delivery/routeAddressing.js';

import { storyDraft, type DispatchRecord } from './storyDraft.js';
import type {
  DispatchCommand,
  DispatchResult,
  EvidenceFactInstance,
  FactInstance,
  FulfillmentRuntime,
  RequestTransition,
  RuntimePorts,
} from './types.js';

export function createFulfillmentRuntime(
  document: DomainModelDocument,
  ports: RuntimePorts,
): FulfillmentRuntime {
  return prepareFulfillmentRuntime(document)(ports);
}

/** Builds model indexes once for sessions with independent ports and facts. */
export function prepareFulfillmentRuntime(
  document: DomainModelDocument,
  graph = createDomainGraph(document),
  addresses: readonly RouteAddress[] = buildRouteAddresses(document, graph),
) {
  const entities = new Map(
    document.entities.map((entity) => [entity.id, entity]),
  );
  const routes = addresses.filter((route) => route.method === 'POST');
  const routesById = new Map(routes.map((route) => [route.id, route]));
  const routesByEntity = Map.groupBy(routes, (route) => route.entityRef);
  const rulesBySubject = Map.groupBy(
    graph.rules().filter((rule) => rule.trigger),
    (rule) => rule.trigger!.subjectRef,
  );
  const receiptsByEntity = Map.groupBy(
    graph.fulfillmentConfirmations(),
    ({ entity }) => entity.id,
  );
  const channelSignings = new Map(
    routes.flatMap((route) => {
      const basisRef = signingEvidenceRef(route);
      return basisRef === undefined
        ? []
        : [
            [
              route.id,
              {
                basisRef,
                roles: channelSigningRoles(graph, route.contextRef, basisRef),
              },
            ] as const,
          ];
    }),
  );
  const ownersByEntity = new Map<string, FulfillmentPair[]>();
  for (const pair of graph.fulfillmentPairs()) {
    const owners = new Set(pair.confirmations.map(({ id }) => id));
    for (const role of pair.confirmationRoles)
      for (const edge of graph.incoming(role.id))
        if (edge.kind === 'plays_role') owners.add(edge.sourceRef);
    for (const ref of owners) {
      const pairs = ownersByEntity.get(ref) ?? [];
      pairs.push(pair);
      ownersByEntity.set(ref, pairs);
    }
  }
  const deadlineRules = Map.groupBy(
    graph
      .rules()
      .filter(
        (rule) =>
          rule.kind === 'breach' && rule.trigger?.event === 'on_deadline',
      ),
    (rule) => rule.trigger!.subjectRef,
  );
  const affordancesByOwner = new Map<
    string,
    { route: RouteAddress; entity: EvidenceEntityAST }[]
  >();
  for (const route of routes) {
    const entity = graph.getEntity(route.entityRef);
    if (entity?.category !== 'evidence') continue;
    const owners = new Set(
      route.breachBranch
        ? [route.breachBranch.breachedRequestRef]
        : route.channelBasisRef !== undefined
          ? [route.channelBasisRef]
          : [
              ...graph
                .outgoing(entity.id)
                .filter(
                  (edge) =>
                    edge.kind === 'references' &&
                    (edge.flowKind ?? 'primary') === 'primary',
                )
                .map(({ targetRef }) => targetRef),
              ...(ownersByEntity.get(entity.id) ?? []).map(
                ({ request }) => request.id,
              ),
            ],
    );
    for (const owner of owners) {
      if (
        route.purpose === 'sign' &&
        channelSignings.get(route.id)?.basisRef !== owner
      )
        continue;
      const matches = affordancesByOwner.get(owner) ?? [];
      matches.push({ route, entity });
      affordancesByOwner.set(owner, matches);
    }
  }
  function remedyProblem(
    branch: NonNullable<RouteAddress['breachBranch']>,
    matches: readonly string[],
  ) {
    if (branch.breachRuleRef)
      return matches.includes(branch.breachRuleRef)
        ? undefined
        : `Breach rule '${branch.breachRuleRef}' did not cause this request to breach; matched: ${matches.join(', ') || 'none'}.`;
    const outcomes = graph.breachOutcomesOf(branch.breachedRequestRef);
    const rules = graph.fulfillmentPair(branch.breachedRequestRef)?.breachRules;
    if (outcomes.length > 1 && (rules?.length ?? 0) > 1)
      return `Ambiguous remedy '${branch.relationshipRef}': specify breachRuleRef for this outcome. Matching rules: ${matches.join(', ') || 'none'}.`;
    return undefined;
  }
  const domainParents = new Map<string, ReadonlySet<string>>();
  for (const context of document.entities)
    if (context.category === 'context' && context.kind === 'domain')
      for (const [child, parents] of graph.domainHierarchyOf(context).parents)
        domainParents.set(child, parents);
  const fields = (entityRef: string, route?: RouteAddress) => [
    ...graph
      .attributesOf(entityRef)
      .map((attribute) => fieldFor(attribute, graph, entityRef, route)),
    ...(route?.subjectInputs ?? []).map((input) => subjectField(input, graph)),
  ];
  const allowed = (
    entity: EvidenceEntityAST,
    role?: string,
    routeId?: string,
  ) => {
    if (!role) return false;
    const signing =
      routeId === undefined ? undefined : channelSignings.get(routeId);
    if (signing) return signing.roles.includes(role);
    if (entity.callbackRoleRefs?.includes(role)) return true;
    if (entity.responsibleRoleRef) return entity.responsibleRoleRef === role;
    const actor = graph.getEntity(role);
    return (
      actor?.category === 'role' &&
      actor.kind === 'party' &&
      actor.contextRef === entity.contextRef
    );
  };
  function absentEvidenceFor(requestRef: string) {
    const pair = graph.fulfillmentPair(requestRef);
    if (!pair) return new Set<string>();
    const absent = new Set(
      [...pair.confirmations, ...pair.proofs, ...pair.confirmationRoles].map(
        (e) => e.id,
      ),
    );
    const sockets = new Set(pair.confirmationRoles.map((e) => e.id));
    for (const confirmation of pair.confirmations)
      for (const edge of graph.outgoing(confirmation.id)) {
        const target = graph.getEntity(edge.targetRef);
        if (
          edge.kind === 'references' &&
          target?.category === 'role' &&
          target.kind === 'evidence'
        )
          sockets.add(target.id);
      }
    for (const socket of sockets) {
      absent.add(socket);
      for (const edge of graph.incoming(socket))
        if (edge.kind === 'plays_role') absent.add(edge.sourceRef);
    }
    return absent;
  }

  function session(
    ports: RuntimePorts,
    instances: Map<string, FactInstance>,
    history: DispatchRecord[],
    observed: Map<string, RuleExecutionOutcome>,
    advanced?: string,
  ): FulfillmentRuntime {
    const positions = new Map<string, number>();
    const byEntity = new Map<string, string[]>();
    const children = new Map<string, string[]>();
    const openRequests = new Set<string>();
    let emittedCount = 0;
    function index(fact: FactInstance) {
      const id = fact.instanceId;
      positions.set(id, positions.size);
      const sameType = byEntity.get(fact.entityRef) ?? [];
      sameType.push(id);
      byEntity.set(fact.entityRef, sameType);
      for (const parent of fact.parentRefs) {
        const siblings = children.get(parent) ?? [];
        siblings.push(id);
        children.set(parent, siblings);
      }
      if (fact.requestState === 'open' && deadlineRules.has(fact.entityRef))
        openRequests.add(id);
      if (fact.emittedAt !== undefined) emittedCount++;
    }
    for (const fact of instances.values()) index(fact);
    const inFactOrder = (ids: Iterable<string>) =>
      [...ids].sort((a, b) => positions.get(a)! - positions.get(b)!);
    function lineage(
      ids: readonly string[],
      nearestFirst = false,
    ): FactInstance[] {
      const seen = new Set(ids);
      for (const id of seen)
        for (const parent of instances.get(id)?.parentRefs ?? [])
          seen.add(parent);
      const known = [...seen].filter((id) => instances.has(id));
      return (nearestFirst ? known : inFactOrder(known)).map(
        (id) => instances.get(id)!,
      );
    }
    // Stop at the nearest owner of this type on each path, including across renewals.
    function nearestOfType(ids: readonly string[], entityRef: string) {
      const pending = new Set(ids),
        found: FactInstance[] = [];
      for (const id of pending) {
        const fact = instances.get(id);
        if (!fact) continue;
        if (fact.entityRef === entityRef) found.push(fact);
        else for (const parent of fact.parentRefs) pending.add(parent);
      }
      return found;
    }
    function* descendantIds(ownerId: string, shadowType?: string) {
      // Another occurrence of the owner's type shadows this owner on that path.
      const reached = new Set(children.get(ownerId));
      for (const id of reached) {
        yield id;
        if (instances.get(id)!.entityRef !== shadowType)
          for (const child of children.get(id) ?? []) reached.add(child);
      }
    }
    function alreadyEmitted(entityRef: string, owner: FactInstance) {
      for (const id of descendantIds(owner.instanceId, owner.entityRef))
        if (instances.get(id)!.entityRef === entityRef) return true;
      return false;
    }
    function requestInputs(
      request: FactInstance,
      rule: RuleAST,
      clock: string,
      candidate?: EvidenceFactInstance,
    ) {
      const family = new Map(
        lineage([request.instanceId, ...(candidate?.parentRefs ?? [])]).map(
          (f) => [f.instanceId, f],
        ),
      );
      for (const id of inFactOrder(
        descendantIds(request.instanceId, request.entityRef),
      )) {
        const fact = instances.get(id)!;
        const owners = nearestOfType([id], request.entityRef);
        if (
          request.requestState === undefined ||
          (owners.length === 1 && owners[0].instanceId === request.instanceId)
        )
          family.set(id, fact);
      }
      if (candidate) family.set(candidate.instanceId, candidate);
      const facts = [...family.values()].filter(
        (f) =>
          (f.emittedAt === undefined ||
            Date.parse(f.emittedAt) <= Date.parse(clock)) &&
          (f.entityRef !== request.entityRef ||
            f.instanceId === request.instanceId),
      );
      return resolveRuleBindings(
        graph,
        rule,
        facts,
        clock,
        absentEvidenceFor(request.entityRef),
      );
    }
    function decisions(
      request: FactInstance,
      rules: readonly RuleAST[],
      asOf: string,
      outcomes?: RuleExecutionOutcome[],
      candidate?: EvidenceFactInstance,
    ): RequestTransition[] {
      if (!request.requestState) return [];
      const hits = rules.filter((rule) => {
        const outcome = executeRule(graph, rule, () =>
          requestInputs(request, rule, asOf, candidate),
        );
        if (outcomes) {
          outcomes.push(outcome);
          observed.set(JSON.stringify([request.instanceId, rule.id]), outcome);
        }
        return outcome.value === true;
      });
      const breach = hits.filter((rule) => rule.kind === 'breach');
      const deciding = breach.length ? breach : hits;
      return deciding.length
        ? [
            {
              requestInstanceId: request.instanceId,
              previousState: request.requestState,
              nextState: breach.length ? 'breached' : 'completed',
              ...(deciding.length === 1 && { ruleRef: deciding[0].id }),
              matchedRuleRefs: hits.map(({ id }) => id).sort(),
            },
          ]
        : [];
    }
    function deadlines(
      request: FactInstance,
      asOf: string,
      outcomes?: RuleExecutionOutcome[],
    ) {
      const rules = deadlineRules.get(request.entityRef);
      if (!rules) return [];
      const field = timeAttributeOf(
        graph.getEntity(request.entityRef)!,
        'deadline',
      );
      const due = field && request.values[field.name];
      if (!isTimestampText(due)) return [];
      const elapsed = Date.parse(asOf) - Date.parse(due);
      if (elapsed < 0) return [];
      // At equality an explicit clock predicate decides whether the window
      // has closed. Implicit timeouts still start strictly after the deadline.
      const eligible = elapsed === 0 ? rules.filter(ruleReadsClock) : rules;
      return decisions(request, eligible, asOf, outcomes);
    }
    function transition(changes: RequestTransition[]) {
      for (const change of changes) {
        const request = instances.get(change.requestInstanceId);
        if (request?.emittedAt === undefined) continue;
        openRequests.delete(change.requestInstanceId);
        instances.set(change.requestInstanceId, {
          ...request,
          requestState: change.nextState,
          matchedRuleRefs: change.matchedRuleRefs,
        });
      }
    }
    const clock = () => advanced ?? ports.clock();
    function run(command: DispatchCommand, asOf: string): DispatchResult {
      const { entityRef, actingRoleRef, callerInputs, parentInstanceIds } =
        command;
      const outcomes: RuleExecutionOutcome[] = [];
      type FailureCode = Extract<DispatchResult, { ok: false }>['code'];
      const fail = (
        problem: ProblemResponse<FailureCode>,
        message: string,
        failedRuleRef?: string,
      ): DispatchResult => ({
        ok: false,
        ...problem,
        message,
        failedRuleRef,
        ruleOutcomes: outcomes,
      });
      const failFixed = (
        code: Extract<FailureCode, FixedProblemCode>,
        message: string,
        failedRuleRef?: string,
      ) => fail(fixedProblem(code), message, failedRuleRef);
      const entity = graph.getEntity(entityRef);
      if (entity?.category !== 'evidence')
        return failFixed(
          'input.invalid',
          `Unknown writable entity '${entityRef}'.`,
        );
      let routeId = command.routeId;
      const entityRoutes = routesByEntity.get(entityRef) ?? [];
      if (
        routeId !== undefined &&
        routesById.get(routeId)?.entityRef !== entityRef
      )
        return failFixed(
          'input.invalid',
          'Operation does not emit this entity.',
        );
      const parentTypes = new Set(
        parentInstanceIds.map((id) => instances.get(id)?.entityRef),
      );
      if (routeId === undefined && entity.kind === 'contract') {
        // Model-only scenario commands select the entrance by their channel dependency.
        const entrances = [...parentTypes]
          .map((ref) => `route.sign-from-${ref}.${entityRef}`)
          .filter((id) => channelSignings.has(id));
        if (entrances.length > 1)
          return failFixed(
            'input.invalid',
            'Ambiguous channel signing entrance.',
          );
        routeId = entrances[0];
      }
      if (routeId === undefined && isChannelEvidence(entity)) {
        const entrances = entityRoutes.filter(
          ({ channelBasisRef }) =>
            !channelBasisRef || parentTypes.has(channelBasisRef),
        );
        if (entrances.length !== 1 && entityRoutes.length)
          return failFixed(
            'input.invalid',
            'Missing or ambiguous negotiation predecessor.',
          );
        routeId = entrances[0]?.id;
      }
      const route = routeId === undefined ? undefined : routesById.get(routeId);
      if (!allowed(entity, actingRoleRef, routeId))
        return failFixed('role.forbidden', `Role cannot emit ${entity.label}.`);
      const basis =
        route?.channelBasisRef === undefined
          ? []
          : parentInstanceIds.filter(
              (id) => instances.get(id)?.entityRef === route.channelBasisRef,
            );
      if (route?.channelBasisRef && new Set(basis).size !== 1)
        return failFixed(
          'input.invalid',
          'Expected one selected negotiation predecessor.',
        );
      if (!isTimestampText(asOf))
        return failFixed('input.invalid', 'Invalid business clock.');
      const attributes = fields(entityRef, route);
      for (const key of Object.keys(callerInputs))
        if (
          key === 'id' ||
          attributes.find((f) => f.name === key)?.reason !== 'caller'
        )
          return failFixed(
            'input.forbiddenField',
            `Field '${key}' is not a caller field.`,
          );
      const missing = parentInstanceIds.find((id) => !instances.has(id));
      if (missing)
        return failFixed('input.invalid', `缺少前置用例 ${missing}。`);
      const subjectIds: string[] = [];
      for (const { name, targetRef, cardinality } of route?.subjectInputs ??
        []) {
        const value = callerInputs[name];
        const ids =
          value === undefined ? [] : cardinality.max === 1 ? [value] : value;
        if (
          !Array.isArray(ids) ||
          ids.length < cardinality.min ||
          (cardinality.max !== 'many' && ids.length > cardinality.max) ||
          new Set(ids).size !== ids.length ||
          ids.some(
            (id) =>
              typeof id !== 'string' ||
              instances.get(id)?.entityRef !== targetRef,
          )
        )
          return failFixed(
            'input.invalid',
            `Invalid participant references in '${name}'.`,
          );
        subjectIds.push(...ids);
      }
      const parents = [...new Set([...parentInstanceIds, ...subjectIds])];
      const ancestors = lineage(parents, true);
      const id =
        command.injectedInstanceId ??
        ports.idGenerator(entity.key, emittedCount + 1);
      if (!id || id === '.' || id === '..' || instances.has(id))
        return failFixed('state.conflict', `Unavailable instance ID '${id}'.`);
      const values: Record<string, unknown> = {};
      for (const field of attributes) {
        if (field.reason === 'derived') {
          if (
            !field.ruleRef ||
            graph.getRule(field.ruleRef)?.target?.attribute !== field.name
          )
            return failFixed(
              'derivation.failed',
              `Missing derivation '${field.ruleRef}'.`,
              field.ruleRef,
            );
          continue;
        }
        if (field.capability) continue;
        const source = graph.attribute(entityRef, field.name)?.source;
        const value =
          field.reason === 'caller'
            ? callerInputs[field.name]
            : field.reason === 'service-id'
              ? id
              : field.reason === 'service-time'
                ? asOf
                : isAttributeSourceReference(source)
                  ? ancestors.find((f) => f.entityRef === source.entityRef)
                      ?.values[source.attribute]
                  : undefined;
        if (value === undefined) {
          if (field.required)
            return failFixed(
              'input.invalid',
              field.reason === 'service-value' &&
                isAttributeSourceReference(source)
                ? `缺少上游引用【${source.entityRef}.${source.attribute}】以填充【${entity.label}.${field.label}】。`
                : `尚未输入【${entity.label}.${field.label}】。`,
            );
          continue;
        }
        const problem = validateTypedValue(value, field.valueType);
        if (problem)
          return failFixed('input.invalid', `【${field.label}】：${problem}`);
        values[field.name] = structuredClone(value);
      }
      if (
        ancestors.some(
          (parent) =>
            parent.emittedAt !== undefined &&
            Date.parse(parent.emittedAt) > Date.parse(asOf),
        )
      )
        return failFixed(
          'input.invalid',
          'Dependency clock is after the command.',
        );
      const contract =
        isFulfillmentRequest(entity) && entity.contextRef
          ? graph.rootContractOf(entity.contextRef)
          : undefined;
      if (
        contract &&
        graph
          .outgoing(entityRef)
          .some(
            (edge) =>
              edge.kind === 'references' &&
              edge.targetRef === contract.id &&
              edge.targetCardinality?.min === 1,
          ) &&
        !ancestors.some((f) => f.entityRef === contract.id)
      )
        return failFixed('input.invalid', 'Missing upstream contract.');
      if (
        contract &&
        entityRoutes.some((r) => r.uniquenessScope !== undefined) &&
        nearestOfType(parentInstanceIds, contract.id).some((owner) =>
          alreadyEmitted(entityRef, owner),
        )
      )
        return failFixed(
          'state.conflict',
          'Request already exists for this contract.',
        );
      const owns = ownersByEntity.get(entityRef) ?? [];
      const owners = [
        ...new Map(
          owns
            .flatMap((pair) =>
              nearestOfType(parentInstanceIds, pair.request.id),
            )
            .map((owner) => [owner.instanceId, owner]),
        ).values(),
      ];
      const nativeOwners = owns.filter(
        (p) => p.request.contextRef === entity.contextRef,
      );
      if (
        nativeOwners.length &&
        !owners.some((f) =>
          nativeOwners.some((p) => p.request.id === f.entityRef),
        )
      )
        return failFixed('input.invalid', 'Missing upstream request.');
      if (
        receiptsByEntity.get(entityRef)?.[0]?.topologyKind ===
          'exclusive_singleton' &&
        owners.some((owner) => alreadyEmitted(entityRef, owner))
      )
        return failFixed('state.conflict', 'Confirmation already exists.');
      if (owners.some((f) => f.requestState !== 'open'))
        return failFixed(
          'state.conflict',
          `Request is already closed. ${owners
            .filter((f) => f.requestState !== 'open')
            .map(
              (f) =>
                `${f.entityRef}/${f.instanceId} (${f.requestState}; ${f.matchedRuleRefs?.join(', ') ?? 'no rule recorded'})`,
            )
            .join('; ')} at ${asOf}.`,
        );
      const host = graph.channelEntryHost(entityRef);
      if (host && !ancestors.some((f) => f.entityRef === host))
        return failFixed('input.invalid', 'Missing domain participant.');
      const branches = (route ? [route] : entityRoutes).filter(
        (r) => r.breachBranch,
      );
      const branchRequests = [
        ...new Set(branches.map((r) => r.breachBranch!.breachedRequestRef)),
      ].flatMap((ref) => nearestOfType(parents, ref));
      const breachedRequests = branchRequests.filter(
        (f) => f.requestState === 'breached',
      );
      if (breachedRequests.length > 1)
        return failFixed(
          'state.conflict',
          `Ambiguous remedy: multiple breached request instances (${breachedRequests.map(({ instanceId }) => instanceId).join(', ')}).`,
        );
      const expectedBreach = command.expectedBreachRuleRef;
      const selected = breachedRequests[0];
      if (
        selected &&
        expectedBreach &&
        (!selected.matchedRuleRefs?.includes(expectedBreach) ||
          graph.getRule(expectedBreach)?.kind !== 'breach')
      )
        return failFixed(
          'state.conflict',
          `Breach rule '${expectedBreach}' did not cause request '${selected.entityRef}/${selected.instanceId}' to breach at or before ${asOf}; matched: ${selected.matchedRuleRefs?.join(', ') || 'none'}.`,
          expectedBreach,
        );
      if (selected) {
        const candidates = branches.filter(
          (r) => r.breachBranch!.breachedRequestRef === selected.entityRef,
        );
        const matches = selected.matchedRuleRefs ?? [];
        const applicable = candidates.filter(
          (r) => !remedyProblem(r.breachBranch!, matches),
        );
        if (applicable.length !== 1) {
          const detail = candidates
            .map((r) => remedyProblem(r.breachBranch!, matches))
            .find(Boolean);
          return failFixed(
            'state.conflict',
            `${detail ?? 'Ambiguous remedy: select an explicit operation.'} Request '${selected.entityRef}/${selected.instanceId}' at ${asOf}.`,
            candidates.length === 1
              ? candidates[0]?.breachBranch?.breachRuleRef
              : undefined,
          );
        }
      }
      if (branches.length && !breachedRequests.length) {
        const errors = branchRequests
          .filter((f) => f.requestState === 'open')
          .flatMap((f) =>
            (graph.fulfillmentPair(f.entityRef)?.breachRules ?? []).flatMap(
              (rule) => {
                const outcome = observed.get(
                  JSON.stringify([f.instanceId, rule.id]),
                );
                return outcome?.error ? [outcome] : [];
              },
            ),
          );
        outcomes.push(...errors);
        const details = branchRequests
          .map((request) => {
            const entity = graph.getEntity(request.entityRef)!;
            const field = timeAttributeOf(entity, 'deadline');
            const due = field && request.values[field.name];
            const rules = graph
              .fulfillmentPair(request.entityRef)
              ?.breachRules.map(({ id }) => id);
            return `request '${request.entityRef}/${request.instanceId}' is ${request.requestState}, deadline ${due ?? 'unknown'}, rules: ${rules?.join(', ') || 'none'}`;
          })
          .join('; ');
        return failFixed(
          'state.conflict',
          errors.length
            ? `This action requires a breached request; decision failed: ${errors.map(({ error }) => error).join('; ')} (${details || 'no causal request'}; asOf ${asOf}).`
            : `This action requires a breached request. ${details || 'No causal request'}; asOf ${asOf}.`,
          errors[0]?.ruleRef,
        );
      }
      const capabilityFailure = invokeCapabilities(
        capabilityRequirements(graph, attributes),
        ports,
        command,
        values,
        ancestors,
        asOf,
      );
      if (capabilityFailure) return capabilityFailure;
      // A synchronous capability may have dispatched another command in this session.
      if (instances.has(id))
        return failFixed('state.conflict', `Unavailable instance ID '${id}'.`);
      const candidate: EvidenceFactInstance = {
        instanceId: id,
        entityRef,
        entityKey: entity.key,
        contextRef: entity.contextRef,
        actingRoleRef,
        emittedAt: asOf,
        ...(routeId !== undefined && { creationRouteId: routeId }),
        parentRefs: parents,
        values,
        ...(isFulfillmentRequest(entity) && { requestState: 'open' }),
      };
      const facts = [
        ...lineage(parents).filter((f) => f.entityRef !== entityRef),
        candidate,
      ];
      const triggered = rulesBySubject.get(entityRef) ?? [];
      const check = (rule: RuleAST) => {
        const outcome = executeRule(graph, rule, () =>
          resolveRuleBindings(graph, rule, facts, asOf),
        );
        outcomes.push(outcome);
        if (outcome.value === true) return undefined;
        return fail(
          ruleRejectionContract(rule.kind)!,
          outcome.error ?? rule.description,
          rule.id,
        );
      };
      for (const rule of triggered.filter(
        (r) => r.trigger!.event === 'before_emit',
      )) {
        const rejection = check(rule);
        if (rejection) return rejection;
      }
      const issue = deriveValues(graph, candidate, facts, values, outcomes);
      if (issue)
        return failFixed('derivation.failed', issue.error!, issue.ruleRef);
      for (const rule of triggered.filter(
        (r) => r.kind === 'invariant' && r.trigger!.event === 'on_emit',
      )) {
        const rejection = check(rule);
        if (rejection) return rejection;
      }
      const transitionedRequests = owners.flatMap((owner) =>
        decisions(
          owner,
          triggered.filter(
            (r) =>
              r.trigger!.event === 'on_emit' &&
              r.trigger!.requestRef === owner.entityRef,
          ),
          asOf,
          outcomes,
          candidate,
        ),
      );
      instances.set(id, candidate);
      index(candidate);
      transition(transitionedRequests);
      return {
        ok: true,
        status: entity.asyncAcceptance ? 202 : 201,
        instance: candidate,
        affordances: runtime.affordancesOf(id, actingRoleRef, asOf),
        ruleOutcomes: outcomes,
        transitionedRequests,
      };
    }
    const runtime: FulfillmentRuntime = {
      clock,
      get: (id) => structuredClone(instances.get(id)),
      instances: (entityRef) =>
        structuredClone(
          entityRef === undefined
            ? [...instances.values()]
            : (byEntity.get(entityRef) ?? []).map((id) => instances.get(id)!),
        ),
      ancestors: (id) =>
        structuredClone(lineage(instances.get(id)?.parentRefs ?? [])),
      descendants(id, entityRef) {
        if (!byEntity.has(entityRef)) return [];
        const matches = [...descendantIds(id)].filter(
          (child) => instances.get(child)!.entityRef === entityRef,
        );
        return structuredClone(
          inFactOrder(matches).map((child) => instances.get(child)!),
        );
      },
      seedDomainFact(seed) {
        const { instanceId, entityRef, parentRefs, values } = seed;
        const entity = entities.get(entityRef);
        if (!isDomainParticipant(entity, entities))
          throw new Error(`Unknown domain participant '${entityRef}'.`);
        if (
          !instanceId ||
          instanceId === '.' ||
          instanceId === '..' ||
          instances.has(instanceId)
        )
          throw new Error(`Unavailable instance ID '${instanceId}'.`);
        for (const id of parentRefs) {
          const parent = instances.get(id);
          if (!parent || parent.emittedAt !== undefined)
            throw new Error(`Missing domain parent '${id}'.`);
        }
        const ancestors = lineage(parentRefs, true);
        for (const parent of domainParents.get(entityRef) ?? [])
          if (!ancestors.some((fact) => fact.entityRef === parent))
            throw new Error(`Missing domain parent '${parent}'.`);
        const attributes = graph.attributesOf(entityRef);
        for (const name of Object.keys(values))
          if (!attributes.some((field) => field.name === name))
            throw new Error(`Unknown seed attribute '${name}'.`);
        for (const field of attributes) {
          const value = Object.hasOwn(values, field.name)
            ? values[field.name]
            : undefined;
          if (value === undefined) {
            if (field.required)
              throw new Error(`尚未输入【${entity.label}.${field.label}】。`);
            continue;
          }
          const problem = validateTypedValue(
            value,
            field.valueType ?? 'dynamic',
          );
          if (problem) throw new Error(`【${field.label}】：${problem}`);
        }
        const fact = {
          instanceId,
          entityRef,
          values: structuredClone(values),
          entityKey: entity.key,
          contextRef: entity.contextRef,
          parentRefs: [...new Set(parentRefs)],
        };
        instances.set(instanceId, fact);
        index(fact);
        return structuredClone(fact);
      },
      dispatch(command) {
        const asOf = command.asOf ?? clock();
        const result = run(command, asOf);
        history.push({ command: structuredClone(command), asOf, result });
        return structuredClone(result);
      },
      advanceClock(asOf) {
        if (!isTimestampText(asOf)) throw new Error('Invalid business clock.');
        advanced = asOf;
        const changes = [...openRequests].flatMap((id) =>
          deadlines(instances.get(id)!, asOf, []),
        );
        transition(changes);
        return changes;
      },
      affordancesOf(instanceId, role, asOf = clock()) {
        const fact = instances.get(instanceId);
        if (!fact) return [];
        let state = fact.requestState;
        let matchedRules = fact.matchedRuleRefs ?? [];
        if (state === 'open' && asOf !== advanced) {
          if (!isTimestampText(asOf))
            throw new Error('Invalid business clock.');
          const scheduled = deadlines(fact, asOf)[0];
          state = scheduled?.nextState ?? state;
          matchedRules = scheduled?.matchedRuleRefs ?? matchedRules;
        }
        const matched = affordancesByOwner.get(fact.entityRef);
        if (!matched) return [];
        const ancestors = lineage([instanceId]);
        return matched.map(({ route, entity }) => {
          const branch = route.breachBranch;
          let reason: string | undefined;
          if (!allowed(entity, role, route.id)) reason = 'role.forbidden';
          else if (
            (branch &&
              (state !== 'breached' || remedyProblem(branch, matchedRules))) ||
            (route.purpose === 'confirm' && state && state !== 'open')
          )
            reason = 'state.conflict';
          else if (
            (route.shape === 'singleton' ||
              receiptsByEntity
                .get(entity.id)
                ?.some(
                  (receipt) => receipt.topologyKind === 'exclusive_singleton',
                )) &&
            alreadyEmitted(entity.id, fact)
          )
            reason = 'state.conflict';
          else
            for (const rule of rulesBySubject.get(entity.id) ?? []) {
              if (rule.trigger!.event !== 'before_emit') continue;
              // Guards reading as-yet unknown command input are checked when it is submitted.
              const outcome = executeRule(graph, rule, () =>
                resolveRuleBindings(graph, rule, ancestors, asOf),
              );
              if (outcome.value === false) {
                reason = rule.id;
                break;
              }
            }
          return {
            routeId: route.id,
            entityRef: entity.id,
            purpose: route.purpose,
            status: reason ? ('blocked' as const) : ('ready' as const),
            reason,
          };
        });
      },
      ruleInputs(id, rule, asOf) {
        const fact = instances.get(id);
        if (!fact) throw new Error(`Missing fact '${id}'.`);
        return structuredClone(requestInputs(fact, rule, asOf));
      },
      lastDecision: (id, ruleRef) =>
        structuredClone(observed.get(JSON.stringify([id, ruleRef]))),
      fork: () =>
        session(
          ports,
          new Map(instances),
          history.slice(),
          new Map(observed),
          advanced,
        ),
      exportStoryDraft: (title) =>
        storyDraft(
          graph,
          [...instances.values()].filter(
            (fact) => fact.emittedAt === undefined,
          ),
          history,
          title,
        ),
    };
    return runtime;
  }
  return (ports: RuntimePorts) => session(ports, new Map(), [], new Map());
}
