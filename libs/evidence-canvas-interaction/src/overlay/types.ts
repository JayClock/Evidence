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

export interface ArchitectureRouteBinding extends ArchitectureRoute {
  readonly entityRef: string;
}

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
  readonly badge: string;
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
  readonly summary: {
    readonly contextCount: number;
    readonly isolatedSocketCount: number;
    readonly exposedCouplingCount: number;
    readonly calculatorCount: number;
  };
}
