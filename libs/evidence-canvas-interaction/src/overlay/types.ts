export type ArchitectureContextKind =
  | 'channel'
  | 'fulfillment'
  | 'domain'
  | 'capability';
export type ElasticityEdgeKind =
  | 'sync_sign'
  | 'async_wait'
  | 'async_capability'
  | 'domain_read';

/** The parts of the delivery projection consumed by the canvas. */
export interface ArchitectureContext {
  readonly id: string;
  readonly kind: ArchitectureContextKind;
  readonly routePrefixes: readonly string[];
  readonly notes: string;
}

export interface ArchitectureTopology {
  readonly contexts: readonly ArchitectureContext[];
  readonly links: readonly {
    readonly from: string;
    readonly to: string;
    readonly kind: 'signs' | 'capability' | 'reads' | 'subject';
    readonly mode: 'sync' | 'async' | 'reference';
    readonly viaRef: string;
  }[];
}

export interface ArchitectureRoute {
  readonly method: string;
  readonly path: string;
  readonly exposure: 'internal' | 'external';
}

/** Structural view of the API projection, consumed without a dependency on the API layer. */
export interface ApiNetworkProjection {
  readonly nodes: readonly {
    readonly id: string;
    readonly kind: 'route' | 'capability';
    readonly entityRef?: string;
    readonly method?: string;
    readonly path?: string;
    readonly exposure?: ArchitectureRoute['exposure'];
    readonly reachable: boolean;
    readonly pruned: boolean;
    readonly isEntrypoint: boolean;
  }[];
  readonly edges: readonly ProjectionEdge[];
  readonly prunedEdges: readonly ProjectionEdge[];
}

type ProjectionEdge = {
  readonly sourceEntityRef?: string;
  readonly targetEntityRef?: string;
  readonly rel: string;
  readonly layer:
    | 'transition'
    | 'breach'
    | 'navigation'
    | 'reference'
    | 'capability';
  readonly brokenByOverlay: boolean;
  readonly affordance?: {
    readonly breachBranch?: { readonly relationshipRef: string };
  };
};

export type ProjectionHealth =
  | 'reachable'
  | 'partial_pruned'
  | 'unreachable'
  | 'broken';
export type HypermediaStatus = 'active' | 'breach' | 'broken_overlay';

export type EvolutionStabilityTier =
  | 'core_skeleton'
  | 'domain_policy'
  | 'volatile_edge';
export type EvolutionEdgeStatus =
  | 'isolated_socket'
  | 'exposed_coupling'
  | 'neutral';

export interface DevEdgeOverlay {
  readonly flowMode?: ElasticityEdgeKind;
  readonly couplingStatus: EvolutionEdgeStatus;
  readonly badge?: string;
  readonly hypermediaStatus?: HypermediaStatus;
  readonly rels?: readonly string[];
  readonly actionableRoleify?: {
    readonly targetConfirmationRef: string;
    readonly providerConfirmationRef: string;
  };
}

export interface DevNodeOverlay {
  readonly stabilityTier?: EvolutionStabilityTier;
  readonly asyncWaitPoint: boolean;
  readonly isSocket: boolean;
  readonly isCalculator: boolean;
  readonly routes: readonly ArchitectureRoute[];
  readonly projectionHealth?: ProjectionHealth;
  readonly isEntrypoint: boolean;
}

export interface DevOverlaySnapshot {
  readonly contexts: ReadonlyMap<
    string,
    {
      readonly contextId: string;
      readonly contextKind: ArchitectureContextKind;
      readonly stabilityTier: EvolutionStabilityTier;
      readonly routePrefixes: readonly string[];
      readonly summary: string;
    }
  >;
  readonly nodes: ReadonlyMap<string, DevNodeOverlay>;
  readonly edges: ReadonlyMap<string, DevEdgeOverlay>;
  readonly protocolEdges: readonly {
    id: string;
    sourceRef: string;
    targetRef: string;
  }[];
  readonly brokenEntityRefs: readonly string[];
  readonly unreachableEntityRefs: readonly string[];
  readonly summary: {
    readonly contextCount: number;
    readonly isolatedSocketCount: number;
    readonly exposedCouplingCount: number;
    readonly calculatorCount: number;
    readonly reachableRouteCount: number;
    readonly totalRouteCount: number;
    readonly brokenChainCount: number;
    readonly unreachableRouteCount: number;
  };
}
