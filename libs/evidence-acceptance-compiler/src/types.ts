import type { CapabilityCallResult } from '@evidence-poc/evidence-fulfillment';
import type { StoryKind } from '@evidence-poc/evidence-schema';
import type {
  DeliveryRoute,
  HypermediaFormat,
} from '@evidence-poc/evidence-api/delivery';

export type StepNavigation =
  | { kind: 'entry'; path: string }
  | { kind: 'follow-location'; fromStepRef: string }
  | {
      kind: 'follow-hal';
      fromStepRef: string;
      rel: string;
      name?: string;
      optional?: true;
    }
  | {
      kind: 'follow-template';
      fromStepRef: string;
      key: string;
      optional?: true;
    };

export interface HypermediaRequirements {
  requiredLinkRels: readonly string[];
  requiredTemplateKeys?: readonly string[];
}

export interface AsyncPollResult {
  readonly name: string;
  readonly afterStepRef: string;
  readonly parameters: Record<string, string>;
  readonly readerRoleRef: string;
}

export interface AsyncPollSpec extends Readonly<HypermediaRequirements> {
  readonly maxAttempts: number;
  readonly intervalMs: number;
  readonly results: readonly AsyncPollResult[];
}

export interface AcceptanceStep extends HypermediaRequirements {
  ref: string;
  contextRef: string;

  route: DeliveryRoute;
  navigation: StepNavigation;
  dependencies: readonly string[];
  asOf: string;
  actingRoleRef: string;
  status: number;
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
  'auth.forbidden_role',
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
  readonly transition: NetworkLayerCoverage;
  readonly breach: NetworkLayerCoverage;
}

export interface AcceptanceProjection {
  responseSchemas?: Record<string, Record<string, unknown>>;
  modelId: string;
  hypermediaFormat: HypermediaFormat;
  stages: readonly SuiteStage[];
  flows: AcceptanceFlow[];
  networkCoverage: NetworkCoverage;
}

export type SuiteVersion = 16;

/** The persisted runner manifest only needs the HTTP method and path. */
export type SuiteStep = Omit<AcceptanceStep, 'route'> & {
  route: Pick<DeliveryRoute, 'method' | 'path' | 'cacheContract'> &
    Partial<Pick<DeliveryRoute, 'operationId'>>;
};

export type SuiteFlow = Omit<AcceptanceFlow, 'steps'> & { steps: SuiteStep[] };

export type SuiteProjection = Omit<
  AcceptanceProjection,
  'flows' | 'networkCoverage'
> & {
  networkCoverage?: NetworkCoverage;
  flows: SuiteFlow[];
};
