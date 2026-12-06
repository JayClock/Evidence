import {
  buildDeliveryRoutes,
  type DeliveryRoute,
} from '../projection/routes.js';
import { createAcceptanceModel } from '../testing/acceptance.js';
import { buildSelectedDelivery } from '../testing/selectedRoutes.js';
import { validateApiNetwork } from '../diagnostics.js';
import { validateProjection } from '../model/designOverlay.js';
import type { HypermediaAffordance, HypermediaGraph } from './format.js';
import { buildApiNetwork } from './network.js';

const model = createAcceptanceModel();
const post = (purpose: DeliveryRoute['purpose']) =>
  buildDeliveryRoutes(model).find((route) => route.purpose === purpose)!;
const sign = buildDeliveryRoutes(model).find(({ id }) =>
  id.startsWith('route.sign.'),
)!;
const request = post('request');
const confirm = post('confirm');
const read = (route: DeliveryRoute) =>
  buildDeliveryRoutes(model).find(
    ({ id }) => id === `route.read.${route.entityRef}`,
  )!;
const item = read(request);
const candidates = [sign, request, item, confirm];
const action = (
  source: DeliveryRoute,
  target: DeliveryRoute,
): HypermediaAffordance => ({
  sourceRouteId: source.id,
  targetRouteId: target.id,
  rel: `ev:${target.purpose}`,
  templateKey: target.purpose,
  target: target.path,
  contentType: 'application/json',
  title: target.summary,
  properties: [],
});
const graph: HypermediaGraph = {
  links: [request, item].map((route) => ({
    sourceRouteId: route.id,
    targetRouteId: item.id,
    rel: 'self',
    href: item.path,
    templated: true,
    cardinality: 'single',
  })),
  affordances: [action(sign, request), action(item, confirm)],
};

it('walks transitions and representation links, dropping only self loops', () => {
  const network = buildApiNetwork(model, candidates, candidates, graph);
  expect(network.entrypoints).toEqual([sign.id]);
  expect(
    network.nodes.filter(({ reachable }) => reachable).map(({ id }) => id),
  ).toEqual(candidates.map(({ id }) => id));
  expect(network.edges.filter(({ rel }) => rel === 'self')).toEqual([
    expect.objectContaining({ sourceId: request.id, targetId: item.id }),
  ]);
  expect(validateApiNetwork(network)).not.toContainEqual(
    expect.objectContaining({ severity: 'gap' }),
  );
});

it('retains Overlay cuts through intermediate routes and reports the retained orphan', () => {
  const network = buildApiNetwork(
    model,
    [sign, item, confirm],
    candidates,
    graph,
  );
  expect(network.prunedEdges).toContainEqual(
    expect.objectContaining({
      sourceId: sign.id,
      targetId: request.id,
      brokenByOverlay: true,
    }),
  );
  expect(validateApiNetwork(network)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        code: 'API_OVERLAY_BROKEN_CHAIN',
        severity: 'error',
        targetRef: sign.entityRef,
      }),
      expect.objectContaining({
        code: 'API_ROUTE_UNREACHABLE',
        severity: 'gap',
        location: confirm.id,
      }),
    ]),
  );
  const leaf = buildApiNetwork(model, [sign, request, item], candidates, graph);
  expect(leaf.prunedEdges).toContainEqual(
    expect.objectContaining({ targetId: confirm.id, brokenByOverlay: false }),
  );
  expect(validateApiNetwork(leaf)).toContainEqual(
    expect.objectContaining({
      code: 'API_DEAD_END_REQUEST',
      location: request.id,
    }),
  );
});

it('does not follow references and reports an authorized role with no visible action source', () => {
  const island = {
    ...read(confirm),
    parameterEntityRefs: { contractId: sign.entityRef },
  };
  const routes = [...candidates, island];
  const network = buildApiNetwork(model, routes, routes, {
    ...graph,
    links: [
      ...graph.links,
      {
        sourceRouteId: item.id,
        targetRouteId: island.id,
        href: island.path,
        rel: 'ev:related',
        templated: true,
        cardinality: 'many',
      },
    ],
  });
  expect(network.nodes.find(({ id }) => id === island.id)?.reachable).toBe(
    false,
  );
  expect(validateApiNetwork(network)).toContainEqual(
    expect.objectContaining({
      code: 'API_ROLE_ISOLATED_STEP',
      severity: 'warning',
      location: request.id,
    }),
  );
});

it('checks each modeled breach relationship against the active branch affordances', () => {
  const ref = 'test-breach';
  const document = {
    ...model,
    relationships: [
      ...model.relationships,
      {
        ...model.relationships[0]!,
        id: ref,
        kind: 'references' as const,
        sourceRef: confirm.entityRef,
        targetRef: request.entityRef,
        flowKind: 'escalation' as const,
      },
    ],
  };
  const missing = buildApiNetwork(document, candidates, candidates, graph);
  expect(validateApiNetwork(missing)).toContainEqual(
    expect.objectContaining({
      code: 'API_BREACH_UNWIRED',
      targetRef: request.entityRef,
    }),
  );
  const linked = buildApiNetwork(document, candidates, candidates, {
    ...graph,
    affordances: [
      graph.affordances[0]!,
      {
        ...action(item, confirm),
        breachBranch: {
          kind: 'escalation',
          relationshipRef: ref,
          breachedRequestRef: request.entityRef,
          remedyKind: 'arbitration',
        },
      },
    ],
  });
  expect(linked.edges).toContainEqual(
    expect.objectContaining({ layer: 'breach', targetId: confirm.id }),
  );
  expect(validateApiNetwork(linked)).not.toContainEqual(
    expect.objectContaining({ code: 'API_BREACH_UNWIRED' }),
  );
});

it.each(['hal', 'hal-forms'] as const)(
  'keeps network and fixture routing headers out of %s OpenAPI',
  (format) => {
    const snapshot = buildSelectedDelivery(model, format);
    expect(snapshot.openapi.openapi).toBe('3.1.0');
    expect(JSON.stringify(snapshot.openapi)).not.toMatch(
      /"(?:network|prunedEdges|brokenByOverlay|x-evidence-role|x-evidence-asof)"/,
    );
    expect(validateProjection(snapshot)).toEqual([]);
    const { network: _network, ...withoutNetwork } = snapshot;
    expect(validateProjection(withoutNetwork)).not.toEqual([]);
    expect(
      validateProjection({ ...snapshot, schemaVersion: '12.0' }),
    ).not.toEqual([]);
  },
);
