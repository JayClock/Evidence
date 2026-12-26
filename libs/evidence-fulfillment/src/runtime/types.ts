import type { RuleExecutionOutcome } from '@evidence/model-core';
import type {
  DomainStoryAST,
  RuleAST,
  RuleRejectionContract,
} from '@evidence/schema';
import type {
  ProblemCode,
  ProblemResponse,
} from '@evidence/delivery-contracts';
import type { DeliveryRoutePurpose } from '../delivery/routeAddressing.js';

export interface CapabilityInvocation {
  readonly roleRef: string;
  readonly roleKey: string;
  readonly operation: string;
  /** Declared inputs use assembled fields, then causal parents nearest first. `as_of` reads the dispatch clock. */
  readonly inputs: Readonly<Record<string, unknown>>;
  readonly asOf: string;
  readonly idempotencyKey?: string;
}
export type CapabilityCallResult =
  | { readonly ok: true; readonly outputs: Readonly<Record<string, unknown>> }
  | {
      readonly ok: false;
      readonly errorCode: string;
      readonly message?: string;
    };
export interface CapabilityProvider {
  invoke(invocation: CapabilityInvocation): CapabilityCallResult;
}
export type CapabilityRegistry = Readonly<Record<string, CapabilityProvider>>;
export interface CapabilityRef {
  readonly roleRef: string;
  readonly operation: string;
  readonly errorCode?: string;
  readonly retryable?: boolean;
}
export interface RuntimePorts {
  clock(): string;
  idGenerator(entityKey: string, sequence: number): string;
  readonly capabilities?: CapabilityProvider | CapabilityRegistry;
}
export type RequestLifecycleState = 'open' | 'completed' | 'breached';
export interface DomainFactSeed {
  readonly instanceId: string;
  readonly entityRef: string;
  readonly parentRefs: readonly string[];
  readonly values: Readonly<Record<string, unknown>>;
}

interface FactIdentity extends DomainFactSeed {
  readonly entityKey: string;
  readonly contextRef?: string;
}
export interface DomainFactInstance extends FactIdentity {
  readonly emittedAt?: never;
  readonly actingRoleRef?: never;
  readonly requestState?: never;
  readonly matchedRuleRefs?: never;
}
export interface EvidenceFactInstance extends FactIdentity {
  readonly creationRouteId?: string;
  readonly actingRoleRef?: string;
  readonly emittedAt: string;
  readonly requestState?: RequestLifecycleState;
  /** All rules that matched the event closing this request. */
  readonly matchedRuleRefs?: readonly string[];
}
export type FactInstance = DomainFactInstance | EvidenceFactInstance;

export interface DispatchCommand {
  readonly entityRef: string;
  /** The selected operation when dispatching an addressed command. */
  readonly routeId?: string;
  readonly actingRoleRef?: string;
  readonly callerInputs: Readonly<Record<string, unknown>>;
  readonly parentInstanceIds: readonly string[];
  readonly asOf?: string;
  readonly injectedCapabilityResults?: Readonly<
    Record<string, CapabilityCallResult>
  >;
  readonly injectedInstanceId?: string;
  /** Rehearsal assertion: the chosen request was breached by this exact rule. Not a caller field. */
  readonly expectedBreachRuleRef?: string;
}
export interface RequestTransition {
  requestInstanceId: string;
  previousState: RequestLifecycleState;
  nextState: RequestLifecycleState;
  /** Set only when one rule of the winning decision kind matched. */
  ruleRef?: string;
  matchedRuleRefs: readonly string[];
}
export interface DynamicAffordance {
  routeId: string;
  entityRef: string;
  purpose: DeliveryRoutePurpose;
  status: 'ready' | 'blocked';
  reason?: string;
}
type FulfillmentProblemCode = Extract<
  ProblemCode,
  | 'role.forbidden'
  | 'input.forbiddenField'
  | 'input.invalid'
  | RuleRejectionContract['code']
  | 'derivation.failed'
  | 'capability.missingProvider'
  | 'capability.rejected'
  | 'capability.contractViolation'
  | 'state.conflict'
>;

type DispatchFailure = ProblemResponse<FulfillmentProblemCode> & {
  ok: false;
  capabilityRef?: CapabilityRef;
  message: string;
  failedRuleRef?: string;
  ruleOutcomes: RuleExecutionOutcome[];
};

export type DispatchResult =
  | {
      ok: true;
      status: 201 | 202;
      instance: EvidenceFactInstance;
      affordances: DynamicAffordance[];
      ruleOutcomes: RuleExecutionOutcome[];
      transitionedRequests: RequestTransition[];
    }
  | DispatchFailure;
export interface FulfillmentRuntime {
  /** Load a read-only domain fact and its already seeded parents. */
  seedDomainFact(seed: DomainFactSeed): DomainFactInstance;
  dispatch(command: DispatchCommand): DispatchResult;
  advanceClock(asOf: string): RequestTransition[];
  clock(): string;
  get(instanceId: string): FactInstance | undefined;
  instances(entityRef?: string): readonly FactInstance[];
  ancestors(instanceId: string): readonly FactInstance[];
  /** Transitive descendants of the given type, in fact insertion order. */
  descendants?(instanceId: string, entityRef: string): readonly FactInstance[];
  affordancesOf(
    instanceId: string,
    actingRoleRef?: string,
    asOf?: string,
  ): DynamicAffordance[];
  /** Inspect a rule against a recorded request, including its own receipts. */
  ruleInputs(
    instanceId: string,
    rule: RuleAST,
    asOf: string,
  ): import('@evidence/cel').ExampleRuleInputs;
  /** Latest decision actually fired for this request and rule in this branch. */
  lastDecision(
    instanceId: string,
    ruleRef: string,
  ): RuleExecutionOutcome | undefined;
  fork(): FulfillmentRuntime;
  exportStoryDraft(title: string): DomainStoryAST;
}
