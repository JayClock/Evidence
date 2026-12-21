import { rootEntries } from '../hypermedia/discovery.js';
import { problemCategories, problemCodes } from '../hypermedia/problem.js';
import { allowedCallerRoleRefs } from '../projection/addressing.js';
import type { DeliveryRoute } from '../projection/routes.js';
import type { EvidenceApiSnapshot } from '../types.js';

const entriesOf = (bundle: EvidenceApiSnapshot) =>
  bundle.openapi.paths['/']?.get ? rootEntries(bundle.routes) : [];

/** A route may be advertised both at the root and by several business resources. */
export function operationRelsOf(bundle: EvidenceApiSnapshot) {
  const rels = new Map<string, Set<string>>();
  function add(id: string, rel: string) {
    if (!rel.startsWith('ev:')) return;
    const names = rels.get(id) ?? new Set<string>();
    names.add(rel);
    rels.set(id, names);
  }
  for (const { route, rel } of entriesOf(bundle)) add(route.id, rel);
  for (const { targetRouteId, rel } of [
    ...bundle.affordances,
    ...bundle.hypermedia,
  ])
    add(targetRouteId, rel);
  return rels;
}

function rolesOf(bundle: EvidenceApiSnapshot) {
  const entries = entriesOf(bundle);
  const rootRequiresAuth = !!bundle.openapi.paths['/']?.get?.security?.length;
  const rels = operationRelsOf(bundle);
  const roles = new Set(bundle.routes.flatMap(allowedCallerRoleRefs));
  // Disabling transport authentication does not bypass a business role check.
  const isPublic = (route: DeliveryRoute) =>
    route.requiresAuth === false && !allowedCallerRoleRefs(route).length;
  if (!roles.size && bundle.routes.some((route) => route.requiresAuth))
    roles.add('authenticated');
  if (bundle.routes.some(isPublic)) roles.add('anonymous');
  return [...roles].sort().map((roleRef) => {
    const visible = bundle.routes.filter((route) => {
      if (roleRef === 'anonymous') return isPublic(route);
      const allowed = allowedCallerRoleRefs(route);
      return !allowed.length || allowed.includes(roleRef);
    });
    return {
      roleRef,
      label: bundle.network.roleLabels[roleRef] ?? roleRef,
      entryRels:
        roleRef === 'anonymous' && rootRequiresAuth
          ? []
          : entries
              .filter(({ route }) => visible.includes(route))
              .map(({ rel }) => rel)
              .sort(),
      resources: [...new Set(visible.map((route) => route.entityKey))].sort(),
      operations: visible.map(
        ({ id, operationId, method, path, entityKey, domainWrite }) => {
          const [halRel = null, ...otherRels] = rels.get(id) ?? [];
          return {
            operationId,
            method,
            path,
            resource: entityKey,
            ...(domainWrite && { domainWrite }),
            halRel,
            ...(otherRels.length && { otherRels }),
          };
        },
      ),
    };
  });
}

type State = 'recorded' | 'open' | 'completed' | 'breached';
export const requestLifecycle = {
  stateField: 'requestState',
  initialState: 'open',
  terminalStates: ['completed', 'breached'],
} as const;
const requestStates = [
  requestLifecycle.initialState,
  ...requestLifecycle.terminalStates,
] as const;
const initial = (route: DeliveryRoute) =>
  route.requestRef === route.entityRef
    ? requestLifecycle.initialState
    : 'recorded';

/** A receipt may leave its owner open. Only a deciding rule can close a request. */
export function transitionsByRequest(
  byEntity: ReadonlyMap<string, readonly DeliveryRoute[]>,
) {
  const changes = [];
  for (const routes of byEntity.values()) {
    const commands = routes.filter((route) => route.method === 'POST');
    for (const { id, kind, trigger } of routes[0]!.rules) {
      if (!trigger || (kind !== 'breach' && kind !== 'completion')) continue;
      changes.push({
        requestRef: trigger.requestRef ?? trigger.subjectRef,
        from: requestLifecycle.initialState,
        to:
          kind === 'completion'
            ? ('completed' as const)
            : ('breached' as const),
        event: trigger.event,
        ruleRef: id,
        operationIds:
          trigger.event === 'on_emit'
            ? commands.map((route) => route.operationId)
            : [],
      });
    }
  }
  return Map.groupBy(changes, (change) => change.requestRef);
}

function resourcesOf(bundle: EvidenceApiSnapshot) {
  const byId = new Map(bundle.routes.map((route) => [route.id, route]));
  const byEntity = Map.groupBy(bundle.routes, (route) => route.entityRef);
  const changes = transitionsByRequest(byEntity);
  const labels = new Map(
    bundle.network.nodes.map((node) => [node.id, node.label]),
  );
  const outgoing = Map.groupBy(
    [...bundle.affordances, ...bundle.hypermedia].filter((edge) =>
      edge.rel.startsWith('ev:'),
    ),
    (edge) => byId.get(edge.sourceRouteId)!.entityRef,
  );
  return [...byEntity].map(([entityRef, routes]) => {
    const route =
      routes.find((route) => route.id === `route.read.${entityRef}`) ??
      routes[0]!;
    const edges = new Map(
      (outgoing.get(entityRef) ?? []).map((edge) => [
        `${edge.rel}\0${edge.targetRouteId}`,
        edge,
      ]),
    );
    const request = initial(route) === 'open';
    const names: readonly State[] = request ? requestStates : ['recorded'];
    const transitions = changes.get(entityRef) ?? [];
    const states = names.map((state) => ({
      state,
      terminal: state === 'completed' || state === 'breached',
      links: [...edges.values()].flatMap((edge) => {
        const target = byId.get(edge.targetRouteId)!;
        const action = 'actionKey' in edge;
        if (
          request &&
          (((target.breachBranch || edge.rel === 'ev:remedy') &&
            state !== 'breached') ||
            (action && target.purpose === 'confirm' && state !== 'open'))
        )
          return [];
        const outcomes = transitions.filter(
          (change) =>
            change.from === state &&
            change.operationIds.includes(target.operationId),
        );
        return [
          {
            halRel: edge.rel,
            title: action ? edge.title : target.summary,
            operationId: target.operationId,
            method: target.method,
            path: target.path,
            targetResource: target.entityKey,
            ...(action && { targetState: initial(target) }),
            ...(outcomes.length && {
              transitions: outcomes.map(({ to, ruleRef }) => ({ to, ruleRef })),
            }),
          },
        ];
      }),
    }));
    const mermaid = [
      'stateDiagram-v2',
      `  [*] --> ${initial(route)}`,
      ...transitions.map(
        ({ from, to, event, operationIds }) =>
          `  ${from} --> ${to} : ${operationIds.join(', ') || event}`,
      ),
      ...states.flatMap(({ state, links }) =>
        links
          .filter((link) => link.method === 'POST' && !link.transitions)
          .map((link) => `  ${state} : ${link.halRel} / ${link.operationId}`),
      ),
      ...states
        .filter(({ terminal }) => terminal)
        .map(({ state }) => `  ${state} --> [*]`),
    ].join('\n');
    return {
      entityRef,
      entityKey: route.entityKey,
      label: labels.get(route.id),
      initialState: initial(route),
      ...(request && { stateField: requestLifecycle.stateField }),
      states,
      transitions,
      mermaid,
    };
  });
}

/** Static possibilities only. A live response is authoritative for the current actor and instance. */
export function interactionProjection(bundle: EvidenceApiSnapshot) {
  return {
    modelId: bundle.modelId,
    roles: rolesOf(bundle),
    resources: resourcesOf(bundle),
    problems: problemCodes.map((code) => ({
      code,
      category: problemCategories[code],
    })),
  };
}
