import type {
  ApiNetwork,
  ApiNetworkEdge,
  DeliveryRoute,
} from '@evidence-poc/evidence-api/delivery';
import { networkCoverageOf } from './networkCoverage.js';
import type { AcceptanceFlow, AcceptanceStep } from './types.js';

const step = (
  id: string,
  overrides: Partial<AcceptanceStep> = {},
): AcceptanceStep => ({
  ref: id,
  status: 201,
  route: { id } as DeliveryRoute,
  navigation: { kind: 'entry', path: `/${id}` },
  contextRef: 'orders',
  dependencies: [],
  asOf: '2025-01-01T00:00:00Z',
  actingRoleRef: 'buyer',
  requiredLinkRels: [],
  inputs: {},
  assertions: {},
  parameters: {},
  captures: {},
  ...overrides,
});

function edge(
  sourceId: string,
  targetId: string,
  key: string,
  layer: ApiNetworkEdge['layer'],
): ApiNetworkEdge {
  const rel = `ev:${key}` as const;
  return {
    id: `${sourceId}-${key}`,
    sourceId,
    targetId,
    rel,
    layer,
    allowedRoleRefs: [],
    brokenByOverlay: false,
    affordance: {
      sourceRouteId: sourceId,
      targetRouteId: targetId,
      rel,
      templateKey: key,
      title: key,
      target: `/${targetId}`,
      contentType: 'application/json',
      properties: [],
    },
  };
}

it('reports each active edge and counts authored navigation and bound breach actions', () => {
  const confirm = edge('request', 'confirm', 'confirm', 'transition');
  const otherEntrance = edge('alternate', 'confirm', 'confirm', 'transition');
  const refund = edge('request-read', 'refund', 'refund', 'breach');
  const escalation = edge('request-read', 'escalate', 'escalate', 'breach');
  const network: ApiNetwork = {
    nodes: [],
    clusters: [],
    entrypoints: [],
    breachDeclarations: [],
    roleLabels: {},
    edges: [
      confirm,
      otherEntrance,
      refund,
      escalation,
      {
        id: 'self',
        sourceId: 'request',
        targetId: 'request-read',
        layer: 'navigation',
        rel: 'self',
        allowedRoleRefs: [],
        brokenByOverlay: false,
      },
    ],
    prunedEdges: [edge('request', 'omitted', 'omitted', 'transition')],
  };
  const authored: AcceptanceFlow = {
    id: 'main',
    origin: 'authored',
    storyKind: 'primary',
    tier: 'smoke',
    domainSeeds: [],
    steps: [
      step('request'),
      step('confirm', {
        dependencies: ['request'],
        navigation: {
          kind: 'follow-template',
          fromStepRef: 'request',
          key: 'confirm',
        },
      }),
      step('refund', { dependencies: ['request'] }),
      step('escalate', { status: 409, dependencies: ['request'] }),
    ],
  };
  const derived: AcceptanceFlow = {
    ...authored,
    id: 'generated',
    origin: 'derived',
    tier: 'derived_negative',
    steps: [
      step('alternate', { requiredLinkRels: ['ev:confirm'] }),
      step('request'),
      step('escalate', { dependencies: ['request'] }),
    ],
  };
  expect(networkCoverageOf(network, [authored, derived])).toEqual({
    transition: {
      total: 2,
      covered: 1,
      ratio: 0.5,
      uncovered: [
        {
          id: otherEntrance.id,
          sourceId: 'alternate',
          targetId: 'confirm',
          rel: 'ev:confirm',
        },
      ],
    },
    breach: {
      total: 2,
      covered: 1,
      ratio: 0.5,
      uncovered: [
        {
          id: escalation.id,
          sourceId: 'request-read',
          targetId: 'escalate',
          rel: 'ev:escalate',
        },
      ],
    },
  });
});
