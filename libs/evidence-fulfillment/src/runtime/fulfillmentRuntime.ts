import {
  type RuleExecutionOutcome,
  createDomainGraph,
  deriveValues,
  executeRule,
  resolveRuleBindings,
} from '@evidence/model-core';
import { validateTypedValue } from '@evidence/cel';
import {
  domainHierarchy,
  isAttributeSourceReference,
  isChannelEvidence,
  isDomainParticipant,
  isFulfillmentRequest,
  isTimestampText,
  timeAttributeOf,
  type DomainModelDocument,
  type EvidenceEntityAST,
  type RuleAST,
} from '@evidence/schema';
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
  const graph = createDomainGraph(document);
  const entities = new Map(
    document.entities.map((entity) => [entity.id, entity]),
  );
  const routes = buildRouteAddresses(document, graph).filter(
    (route) => route.method === 'POST',
  );
  const routesById = new Map(routes.map((route) => [route.id, route]));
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
  const pairs = graph.fulfillmentPairs();
  const domainParents = new Map<string, ReadonlySet<string>>();
  for (const context of document.entities)
    if (context.category === 'context' && context.kind === 'domain')
      for (const [child, parents] of domainHierarchy(document, context).parents)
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
  const ownerPairs = (ref: string) =>
    pairs.filter(
      (pair) =>
        pair.confirmations.some((entity) => entity.id === ref) ||
        pair.confirmationRoles.some((role) =>
          graph.playedEvidenceRolesOf(ref).some((e) => e.id === role.id),
        ),
    );

  function session(
    instances: Map<string, FactInstance>,
    history: DispatchRecord[],
    observed: Map<string, RuleExecutionOutcome>,
    advanced?: string,
  ): FulfillmentRuntime {
    let emittedCount = [...instances.values()].filter(
      (fact) => fact.emittedAt !== undefined,
    ).length;
    function lineage(
      ids: readonly string[],
      nearestFirst = false,
    ): FactInstance[] {
      const seen = new Set(ids);
      for (const id of seen)
        for (const parent of instances.get(id)?.parentRefs ?? [])
          seen.add(parent);
      if (nearestFirst)
        return [...seen].flatMap((id) => instances.get(id) ?? []);
      return [...instances.values()].filter((f) => seen.has(f.instanceId));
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
    function alreadyEmitted(entityRef: string, owner: FactInstance) {
      return [...instances.values()].some(
        (fact) =>
          fact.entityRef === entityRef &&
          nearestOfType(fact.parentRefs, owner.entityRef).includes(owner),
      );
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
      for (const f of instances.values())
        if (
          nearestOfType(f.parentRefs, request.entityRef).some(
            (p) => p.instanceId === request.instanceId,
          )
        )
          family.set(f.instanceId, f);
      if (candidate) family.set(candidate.instanceId, candidate);
      const facts = [...family.values()].filter(
        (f) =>
          f.entityRef !== request.entityRef ||
          f.instanceId === request.instanceId,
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
      outcomes: RuleExecutionOutcome[],
      candidate?: EvidenceFactInstance,
    ): RequestTransition[] {
      const hits = rules.filter((rule) => {
        const outcome = executeRule(graph, rule, () =>
          requestInputs(request, rule, asOf, candidate),
        );
        outcomes.push(outcome);
        observed.set(JSON.stringify([request.instanceId, rule.id]), outcome);
        return outcome.value === true;
      });
      const deciding = hits.find((rule) => rule.kind === 'breach') ?? hits[0];
      return deciding
        ? [
            {
              requestInstanceId: request.instanceId,
              nextState: deciding.kind === 'breach' ? 'breached' : 'completed',
              ruleRef: deciding.id,
            },
          ]
        : [];
    }
    function transition(changes: RequestTransition[]) {
      for (const change of changes) {
        const request = instances.get(change.requestInstanceId);
        if (request?.emittedAt === undefined) continue;
        instances.set(change.requestInstanceId, {
          ...request,
          requestState: change.nextState,
        });
      }
    }
    const clock = () => advanced ?? ports.clock();
    function run(command: DispatchCommand, asOf: string): DispatchResult {
      const { entityRef, actingRoleRef, callerInputs, parentInstanceIds } =
        command;
      const outcomes: RuleExecutionOutcome[] = [];
      const fail = (
        status: 403 | 409 | 422,
        code: Extract<DispatchResult, { ok: false }>['code'],
        message: string,
        failedRuleRef?: string,
      ): DispatchResult => ({
        ok: false,
        status,
        code,
        message,
        failedRuleRef,
        ruleOutcomes: outcomes,
      });
      const entity = graph.getEntity(entityRef);
      if (entity?.category !== 'evidence')
        return fail(
          422,
          'input.invalid',
          `Unknown writable entity '${entityRef}'.`,
        );
      let routeId = command.routeId;
      if (
        routeId !== undefined &&
        routesById.get(routeId)?.entityRef !== entityRef
      )
        return fail(
          422,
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
          return fail(
            422,
            'input.invalid',
            'Ambiguous channel signing entrance.',
          );
        routeId = entrances[0];
      }
      if (routeId === undefined && isChannelEvidence(entity)) {
        const entrances = routes.filter(
          (route) =>
            route.entityRef === entityRef &&
            (!route.channelBasisRef || parentTypes.has(route.channelBasisRef)),
        );
        if (
          entrances.length !== 1 &&
          routes.some((route) => route.entityRef === entityRef)
        )
          return fail(
            422,
            'input.invalid',
            'Missing or ambiguous negotiation predecessor.',
          );
        routeId = entrances[0]?.id;
      }
      const route = routeId === undefined ? undefined : routesById.get(routeId);
      if (!allowed(entity, actingRoleRef, routeId))
        return fail(403, 'role.forbidden', `Role cannot emit ${entity.label}.`);
      const basis =
        route?.channelBasisRef === undefined
          ? []
          : parentInstanceIds.filter(
              (id) => instances.get(id)?.entityRef === route.channelBasisRef,
            );
      if (route?.channelBasisRef && new Set(basis).size !== 1)
        return fail(
          422,
          'input.invalid',
          'Expected one selected negotiation predecessor.',
        );
      if (!isTimestampText(asOf))
        return fail(422, 'input.invalid', 'Invalid business clock.');
      const attributes = fields(entityRef, route);
      for (const key of Object.keys(callerInputs))
        if (
          key === 'id' ||
          attributes.find((f) => f.name === key)?.reason !== 'caller'
        )
          return fail(
            422,
            'input.forbiddenField',
            `Field '${key}' is not a caller field.`,
          );
      const missing = parentInstanceIds.find((id) => !instances.has(id));
      if (missing)
        return fail(422, 'input.invalid', `缺少前置用例 ${missing}。`);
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
          return fail(
            422,
            'input.invalid',
            `Invalid participant references in '${name}'.`,
          );
        subjectIds.push(...ids);
      }
      const parents = [...new Set([...parentInstanceIds, ...subjectIds])];
      const ancestors = lineage(parents, true);
      const basisLineage = lineage(basis, true);
      const id =
        command.injectedInstanceId ??
        ports.idGenerator(entity.key, emittedCount + 1);
      if (!id || id === '.' || id === '..' || instances.has(id))
        return fail(409, 'state.conflict', `Unavailable instance ID '${id}'.`);
      const values: Record<string, unknown> = {};
      for (const field of attributes) {
        if (field.reason === 'derived') {
          if (
            !field.ruleRef ||
            graph.getRule(field.ruleRef)?.target?.attribute !== field.name
          )
            return fail(
              422,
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
                : field.preceding
                  ? basisLineage.find(
                      (f) => f.entityRef === field.preceding!.entityRef,
                    )?.values[field.preceding.attribute]
                  : isAttributeSourceReference(source)
                    ? ancestors.find((f) => f.entityRef === source.entityRef)
                        ?.values[source.attribute]
                    : undefined;
        if (value === undefined) {
          if (field.required)
            return fail(
              422,
              'input.invalid',
              `尚未输入【${entity.label}.${field.label}】。`,
            );
          continue;
        }
        const problem = validateTypedValue(value, field.valueType);
        if (problem)
          return fail(422, 'input.invalid', `【${field.label}】：${problem}`);
        values[field.name] = structuredClone(value);
      }
      if (
        ancestors.some(
          (parent) =>
            parent.emittedAt !== undefined &&
            Date.parse(parent.emittedAt) > Date.parse(asOf),
        )
      )
        return fail(
          422,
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
        return fail(422, 'input.invalid', 'Missing upstream contract.');
      if (
        contract &&
        routes.some(
          (r) => r.entityRef === entityRef && r.uniquenessScope !== undefined,
        ) &&
        nearestOfType(parentInstanceIds, contract.id).some((owner) =>
          alreadyEmitted(entityRef, owner),
        )
      )
        return fail(
          409,
          'state.conflict',
          'Request already exists for this contract.',
        );
      const owns = ownerPairs(entityRef);
      const owners = owns.flatMap((pair) =>
        nearestOfType(parentInstanceIds, pair.request.id),
      );
      const nativeOwners = owns.filter(
        (p) => p.request.contextRef === entity.contextRef,
      );
      if (
        nativeOwners.length &&
        !owners.some((f) =>
          nativeOwners.some((p) => p.request.id === f.entityRef),
        )
      )
        return fail(422, 'input.invalid', 'Missing upstream request.');
      const receipt = graph
        .fulfillmentConfirmations()
        .find((c) => c.entity.id === entityRef);
      if (
        receipt?.topologyKind === 'exclusive_singleton' &&
        owners.some((owner) => alreadyEmitted(entityRef, owner))
      )
        return fail(409, 'state.conflict', 'Confirmation already exists.');
      if (owners.some((f) => f.requestState !== 'open'))
        return fail(409, 'state.conflict', 'Request is already closed.');
      const host = graph.channelEntryHost(entityRef);
      if (host && !ancestors.some((f) => f.entityRef === host))
        return fail(422, 'input.invalid', 'Missing domain participant.');
      const branches = routes.filter(
        (r) => r.entityRef === entityRef && r.breachBranch,
      );
      if (
        branches.length &&
        !branches.some((r) =>
          ancestors.some(
            (f) =>
              f.entityRef === r.breachBranch!.breachedRequestRef &&
              f.requestState === 'breached',
          ),
        )
      )
        return fail(
          409,
          'state.conflict',
          'This action requires a breached request.',
        );
      const capabilityFailure = invokeCapabilities(
        capabilityRequirements(graph, attributes),
        ports,
        command,
        values,
        ancestors,
        asOf,
      );
      if (capabilityFailure) return capabilityFailure;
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
      const triggered = graph
        .rules()
        .filter((rule) => rule.trigger?.subjectRef === entityRef);
      const check = (rule: RuleAST) => {
        const outcome = executeRule(graph, rule, () =>
          resolveRuleBindings(graph, rule, facts, asOf),
        );
        outcomes.push(outcome);
        return outcome.value === true
          ? undefined
          : fail(
              rule.kind === 'eligibility' ? 422 : 409,
              rule.kind === 'invariant'
                ? 'invariant.violated'
                : 'guard.rejected',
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
        return fail(422, 'derivation.failed', issue.error!, issue.ruleRef);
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
      emittedCount++;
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
      instances: () => structuredClone([...instances.values()]),
      ancestors: (id) =>
        structuredClone(lineage(instances.get(id)?.parentRefs ?? [])),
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
        const changes: RequestTransition[] = [];
        for (const request of instances.values()) {
          if (request.requestState !== 'open') continue;
          const field = timeAttributeOf(
            graph.getEntity(request.entityRef)!,
            'deadline',
          );
          const due = field && request.values[field.name];
          if (!isTimestampText(due) || Date.parse(asOf) <= Date.parse(due))
            continue;
          changes.push(
            ...decisions(
              request,
              graph
                .rules()
                .filter(
                  (r) =>
                    r.kind === 'breach' &&
                    r.trigger?.event === 'on_deadline' &&
                    r.trigger.subjectRef === request.entityRef,
                ),
              asOf,
              [],
            ),
          );
        }
        transition(changes);
        return changes;
      },
      affordancesOf(instanceId, role, asOf = clock()) {
        const fact = instances.get(instanceId);
        if (!fact) return [];
        if (fact.requestState === 'open' && asOf !== advanced) {
          const trial = runtime.fork();
          trial.advanceClock(asOf);
          return trial.affordancesOf(instanceId, role, asOf);
        }
        const ancestors = lineage([instanceId]);
        return routes.flatMap((route) => {
          const entity = graph.getEntity(route.entityRef);
          if (entity?.category !== 'evidence') return [];
          const branch = route.breachBranch;
          const relevant = branch
            ? branch.breachedRequestRef === fact.entityRef
            : route.channelBasisRef !== undefined
              ? route.channelBasisRef === fact.entityRef
              : graph
                  .outgoing(entity.id)
                  .some(
                    (e) =>
                      e.kind === 'references' &&
                      (e.flowKind ?? 'primary') === 'primary' &&
                      e.targetRef === fact.entityRef,
                  ) ||
                ownerPairs(entity.id).some(
                  (p) => p.request.id === fact.entityRef,
                );
          if (!relevant) return [];
          const signing = channelSignings.get(route.id);
          if (route.purpose === 'sign' && signing?.basisRef !== fact.entityRef)
            return [];
          let reason: string | undefined;
          if (!allowed(entity, role, route.id)) reason = 'role.forbidden';
          else if (
            (branch && fact.requestState !== 'breached') ||
            (route.purpose === 'confirm' &&
              fact.requestState &&
              fact.requestState !== 'open')
          )
            reason = 'state.conflict';
          else if (
            (route.shape === 'singleton' ||
              graph
                .fulfillmentConfirmations()
                .some(
                  (c) =>
                    c.entity.id === entity.id &&
                    c.topologyKind === 'exclusive_singleton',
                )) &&
            alreadyEmitted(entity.id, fact)
          )
            reason = 'state.conflict';
          else
            for (const rule of graph
              .rules()
              .filter(
                (r) =>
                  r.trigger?.event === 'before_emit' &&
                  r.trigger.subjectRef === entity.id,
              )) {
              // Guards reading as-yet unknown command input are checked when it is submitted.
              const outcome = executeRule(graph, rule, () =>
                resolveRuleBindings(graph, rule, ancestors, asOf),
              );
              if (outcome.value === false) {
                reason = rule.id;
                break;
              }
            }
          return [
            {
              routeId: route.id,
              entityRef: entity.id,
              purpose: route.purpose,
              status: reason ? ('blocked' as const) : ('ready' as const),
              reason,
            },
          ];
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
  return session(new Map(), [], new Map());
}
