export type CanvasArchitectureOverlayMode = 'none' | 'elasticity' | 'evolution';

export type ElasticityServiceKind =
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
export interface ArchitectureService {
  readonly id: string;
  readonly contextRef: string;
  readonly kind: ElasticityServiceKind;
  readonly routePrefixes: readonly string[];
  readonly notes: string;
}

export interface ArchitectureTopology {
  readonly services: readonly ArchitectureService[];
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

export interface ElasticityOverlaySnapshot {
  readonly contexts: ReadonlyMap<
    string,
    {
      readonly serviceId: string;
      readonly serviceKind: ElasticityServiceKind;
      readonly routePrefixes: readonly string[];
      readonly summary: string;
    }
  >;
  readonly nodes: ReadonlyMap<
    string,
    {
      readonly asyncWaitPoint: boolean;
      readonly routes: readonly ArchitectureRoute[];
    }
  >;
  readonly edges: ReadonlyMap<
    string,
    { readonly kind: ElasticityEdgeKind; readonly badge: string }
  >;
}

export type EvolutionStabilityTier =
  | 'core_skeleton'
  | 'domain_policy'
  | 'volatile_edge';
export type EvolutionEdgeStatus =
  | 'isolated_socket'
  | 'exposed_coupling'
  | 'neutral';

export interface EvolutionEdgeOverlay {
  readonly status: EvolutionEdgeStatus;
  readonly badge?: string;
  readonly actionableRoleify?: {
    readonly targetConfirmationRef: string;
    readonly providerConfirmationRef: string;
  };
}

export interface EvolutionOverlaySnapshot {
  readonly contexts: ReadonlyMap<
    string,
    { readonly tier: EvolutionStabilityTier; readonly label: string }
  >;
  readonly nodes: ReadonlyMap<
    string,
    {
      readonly tier: EvolutionStabilityTier;
      readonly isSocket: boolean;
      readonly isCalculator: boolean;
    }
  >;
  readonly edges: ReadonlyMap<string, EvolutionEdgeOverlay>;
  readonly summary: {
    readonly isolatedSocketCount: number;
    readonly exposedCouplingCount: number;
    readonly calculatorCount: number;
  };
}
