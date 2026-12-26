import type { CapabilityCallResult } from '@evidence/fulfillment';
import type { StoryKind } from '@evidence/schema';
import type {
  WorkspaceAcceptanceConfig,
  DeliveryProjectionPolicy,
} from '@evidence/delivery-contracts';
import type { StoryCallFrame, StoryFactOrigin } from '@evidence/model-core';
import type { DeliveryContract, DeliveryRoute } from '@evidence/api/delivery';

export type StepNavigation =
  | { kind: 'entry'; path: string }
  | { kind: 'follow-location'; fromStepRef: string }
  | {
      kind: 'follow-hal';
      fromStepRef: string;
      rel: string;
      name?: string;
    };

export interface HypermediaRequirements {
  requiredLinkRels: readonly string[];
  forbiddenLinkRels?: readonly string[];
}

export interface AsyncPollResult {
  readonly name: string;
  readonly afterStepRef: string;
  readonly parameters: Record<string, string>;
  readonly readerRoleRef: string;
  readonly omitAuth?: true;
}

export interface AsyncPollSpec extends Readonly<HypermediaRequirements> {
  readonly maxAttempts: number;
  readonly intervalMs: number;
  readonly results: readonly AsyncPollResult[];
  readonly omitAuth?: true;
}

export interface AcceptanceStepOrigin {
  readonly kind: 'story' | 'aggregate' | 'read' | 'fixture';
  readonly storyId: string;
  readonly stepRef: string;
  readonly sourceKind?: StoryFactOrigin;
  readonly journeyId?: string;
  readonly prerequisiteAlias?: string;
  readonly callStack?: readonly StoryCallFrame[];
  readonly purpose?: 'preflight' | 'discovery' | 'follow-up' | 'negative';
}

export interface AcceptanceStep extends HypermediaRequirements {
  expectedAllow?: string[];
  stepKind?: 'domain_read' | 'domain_write' | 'aggregate_read';
  ifMatchFrom?: string;
  staleIfMatch?: true;
  singletonLocation?: true;
  seedFallbackPath?: string;
  instanceLabel?: string;
  provenance?: AcceptanceStepOrigin;
  exampleRef?: string;
  ref: string;
  contextRef: string;

  route: DeliveryRoute;
  navigation: StepNavigation;
  dependencies: readonly string[];
  asOf: string;
  actingRoleRef: string;
  status: number;
  actorSlot?: 'primary' | 'foreign';
  omitAuth?: true;
  idempotencyMode?: 'replay' | 'conflict';
  idempotencyInitialStatus?: 201 | 202;
  idempotencyConflictInputs?: Record<string, unknown>;
  conditionalGet?: true;
  raceCount?: number;
  /** Created and accepted resources publish a canonical Location. */
  requiresLocation?: true;
  /** Story identity to bind to the server-generated response ID at execution time. */
  generatedId?: string;
  asyncPoll?: AsyncPollSpec;
  inputs: Record<string, unknown>;
  assertions: Record<string, unknown>;
  capabilityResults?: Record<string, CapabilityCallResult>;
  responseSchemaRef?: string;
  /** Path placeholder -> captured variable name. */
  parameters: Record<string, string>;
  /** Captured variable -> JSONPath in this response. */
  captures: Record<string, string>;
}

export interface DomainSeed {
  readonly ref: string;
  readonly entityRef: string;
  /** Concrete detail URI when the domain model exposes one. */
  readonly path: string | null;
  readonly dependsOn: readonly string[];
  readonly values: Record<string, unknown>;
  /** Captured variable -> JSONPath in the seeded representation. */
  readonly captures: Record<string, string>;
}

export const negativeDerivationRules = [
  'domain.before_write',
  'domain.on_write',
  'request.preconditionFailed',
  'resource.missing',
  'method.notAllowed',
  'auth.forbidden_role',
  'auth.unauthenticated',
  'auth.foreign_instance',
  'idempotency.replay',
  'idempotency.conflict',
  'cache.conditional_get',
  'concurrency.singleton_race',
  'input.missing_required',
  'input.forbidden_field',
  'state.duplicate_singleton',
  'state.breach_not_open',
  'state.deadline_expired',
  'capability.error',
] as const;

export type DerivedRule = (typeof negativeDerivationRules)[number];

export const acceptanceTiers = [
  'smoke',
  'happy',
  'rule_counterexample',
  'derived_negative',
] as const;

export type AcceptanceTier = (typeof acceptanceTiers)[number];

export interface SuiteStage {
  readonly tier: AcceptanceTier;
  readonly bailOnFailure: boolean;
  readonly maxConcurrency?: number;
}

export interface DerivedFlowMeta {
  rule: DerivedRule;
  sourceFlowId: string;
  sourceStepRef: string;
  distinguishingKey: string;
}

export interface RuleCounterexampleMeta {
  ruleRef: string;
  counterexampleId: string;
  title: string;
  sourceFlowId: string;
  sourceStepRef: string;
}

export interface AcceptanceFlow {
  id: string;
  origin: 'authored' | 'derived' | 'rule_counterexample';
  primaryContextRef?: string;
  storyKind: StoryKind;
  tier: AcceptanceTier;
  parentFlowId?: string;
  dependsOnFlows?: readonly string[];
  derivation?: DerivedFlowMeta;
  counterexample?: RuleCounterexampleMeta;
  tags?: string[];
  domainSeeds: readonly DomainSeed[];
  steps: AcceptanceStep[];
}

interface NetworkLayerCoverage {
  readonly total: number;
  readonly covered: number;
  readonly ratio: number;
  readonly uncovered: readonly {
    id: string;
    sourceId: string;
    targetId: string;
    rel: string;
  }[];
}

export interface NetworkCoverage {
  readonly domainWrite?: NetworkLayerCoverage;
  readonly domainRead?: NetworkLayerCoverage;
  readonly transition: NetworkLayerCoverage;
  readonly breach: NetworkLayerCoverage;
}

export interface AcceptanceExecutionPolicy {
  curieHrefTemplate?: string;
  auth: DeliveryProjectionPolicy['auth'];
  acceptance: WorkspaceAcceptanceConfig;
}

export interface SkippedDerivation {
  rule: DerivedRule;
  sourceFlowId: string;
  sourceStepRef: string;
  reason: string;
}

export interface CompiledExample {
  readonly origin: AcceptanceStepOrigin;
  readonly value: Record<string, unknown>;
}

export interface AcceptanceProjection {
  /** Compiled facts may be shared. Each occurrence keeps its own execution context. */
  examples: ReadonlyMap<string, CompiledExample>;
  storyReadiness: readonly import('./storyReadiness.js').StoryReadinessReport[];
  partialStories: readonly import('./storyReadiness.js').StoryReadinessReport[];
  incompleteStories: readonly import('./storyReadiness.js').StoryReadinessReport[];
  execution: AcceptanceExecutionPolicy;
  skippedDerivations?: readonly SkippedDerivation[];
  responseSchemas?: Record<string, Record<string, unknown>>;
  modelId: string;
  /** Content identity of the model used for executable compilation. */
  modelDigest?: string;
  /** Source of the operation response contracts used by the compiled plan. */
  openApi: DeliveryContract;
  stages: readonly SuiteStage[];
  flows: AcceptanceFlow[];
  networkCoverage: NetworkCoverage;
}

/** The persisted runner manifest only needs the HTTP method and path. */
export type SuiteStep = Omit<
  AcceptanceStep,
  'route' | 'provenance' | 'exampleRef'
> & {
  route: Pick<DeliveryRoute, 'method' | 'path' | 'cacheContract'> &
    Partial<
      Pick<DeliveryRoute, 'operationId' | 'requiresAuth' | 'idempotencyHeader'>
    >;
};

export type SuiteFlow = Omit<AcceptanceFlow, 'steps' | 'dependsOnFlows'> & {
  steps: SuiteStep[];
};

export type SuiteProjection = Omit<
  AcceptanceProjection,
  | 'flows'
  | 'networkCoverage'
  | 'storyReadiness'
  | 'partialStories'
  | 'incompleteStories'
  | 'examples'
  | 'modelDigest'
  | 'openApi'
> & {
  networkCoverage?: NetworkCoverage;
  flows: SuiteFlow[];
};
