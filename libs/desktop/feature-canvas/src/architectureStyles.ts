import type {
  ElasticityEdgeKind,
  ArchitectureContextKind,
  EvolutionStabilityTier,
} from '@evidence-poc/evidence-canvas-interaction';

const fulfillment = {
  variant: 'info',
  stroke: 'var(--color-info)',
  fill: 'var(--color-info-subtle)',
} as const;
const domain = {
  variant: 'participant',
  stroke: 'var(--color-domain-participant)',
  fill: 'var(--color-domain-participant-subtle)',
} as const;
const volatile = {
  variant: 'warning',
  stroke: 'var(--color-warning)',
  fill: 'var(--color-warning-subtle)',
} as const;

export const ARCHITECTURE_CONTEXTS = {
  channel: { ...volatile, label: '渠道上下文', borderStyle: 'dashed' },
  fulfillment: { ...fulfillment, label: '核心履约', borderStyle: 'solid' },
  domain: { ...domain, label: '领域上下文', borderStyle: 'dotted' },
  capability: {
    variant: 'role',
    stroke: 'var(--color-domain-role)',
    fill: 'var(--color-domain-role-subtle)',
    label: '能力支撑',
    borderStyle: 'dashed',
  },
} as const satisfies Record<ArchitectureContextKind, object>;

export const EVOLUTION_TIERS = {
  core_skeleton: fulfillment,
  domain_policy: domain,
  volatile_edge: volatile,
} satisfies Record<EvolutionStabilityTier, object>;

export interface ArchitectureEdgeStyle {
  readonly stroke: string;
  readonly dash?: string;
  readonly label: string;
}

export const ELASTICITY_EDGES: Record<
  ElasticityEdgeKind,
  ArchitectureEdgeStyle
> = {
  sync_sign: { stroke: fulfillment.stroke, label: '同步签约切换' },
  async_wait: {
    stroke: 'var(--color-primary)',
    dash: '7 4',
    label: '异步履约窗口',
  },
  async_capability: {
    stroke: ARCHITECTURE_CONTEXTS.capability.stroke,
    dash: '7 4',
    label: '异步能力协作',
  },
  domain_read: {
    stroke: domain.stroke,
    dash: '8 3 2 3',
    label: '领域只读调用与引用',
  },
};

export const EVOLUTION_EDGES: Record<
  'isolated_socket' | 'exposed_coupling',
  ArchitectureEdgeStyle
> = {
  isolated_socket: {
    stroke: 'var(--color-success)',
    dash: '6 4',
    label: '已隔离插槽',
  },
  exposed_coupling: { stroke: volatile.stroke, label: '未隔离直连' },
};

export const HYPERMEDIA_EDGES = {
  active: { stroke: 'var(--color-info)', label: '超媒体迁移' },
  breach: { stroke: 'var(--color-warning)', label: '违约条件' },
  broken_overlay: {
    stroke: 'var(--color-destructive)',
    dash: '6 4',
    label: 'Overlay 断链',
  },
} as const satisfies Record<string, ArchitectureEdgeStyle>;
