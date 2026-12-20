import type { ContractComparison } from '@evidence/acceptance';
import type {
  AcceptanceStep,
  AcceptanceOccurrence,
  RouteNegativeCase,
  StoryReadinessReport,
} from '@evidence/acceptance-compiler';
import type { DeliveryFuzzReadiness } from '@evidence/api/delivery';
export type { RouteNegativeCase } from '@evidence/acceptance-compiler';
export type { DeliveryFuzzReadiness } from '@evidence/api/delivery';
import type {
  DeliveryCandidateRoute,
  DeliveryReviewRoute,
  DeliveryStoryFlow,
} from '@evidence/api/delivery';
export type {
  DeliveryCandidateRoute,
  DeliveryReviewRoute,
  DeliveryStoryFlow,
  DeliveryStoryStepBinding,
} from '@evidence/api/delivery';
import type {
  ApiNetwork,
  DeliveryContract,
  DeliveryContractFlowMeta,
  DeliveryDomainContextMeta,
} from '@evidence/api';
import type {
  ApiCoverageSummary,
  SensorIssue,
  SensorReport,
} from '@evidence/model-core';
import type { DeliveryPreview } from './projects.js';

export {
  LiveDeliveryInputSchema,
  type LiveDeliveryInput,
} from '@evidence/protocol/agent';
export type {
  DeliveryDomainContextMeta,
  DeliveryContractFlowMeta,
} from '@evidence/api';

export interface DeliveryAcceptanceFlow {
  readonly id: string;
  readonly steps: readonly (Pick<
    AcceptanceStep,
    | 'ref'
    | 'status'
    | 'navigation'
    | 'inputs'
    | 'assertions'
    | 'captures'
    | 'provenance'
  > & {
    readonly occurrence?: AcceptanceOccurrence;
    readonly method: AcceptanceStep['route']['method'];
    readonly parameters?: AcceptanceStep['parameters'];
    readonly path: string;
  })[];
}

export interface ReadRouteBinding {
  ref: string;
  storyId: string;
  stepId: string;
  routeId: string;
  contextRef: string;
  allowedPartyRoleRefs: readonly string[];
}
export interface LiveDeliveryPreview {
  readBindings?: readonly ReadRouteBinding[];
  savedDelivery?: DeliverySyncStatus;
  revision: number;
  modelDigest: string;
  baseModelDigest: string | null;
  preview: DeliveryPreview & {
    readonly network: ApiNetwork;
    readonly negativeDefenses: Readonly<
      Partial<Record<string, readonly RouteNegativeCase[]>>
    >;
    readonly fuzzReadiness: DeliveryFuzzReadiness;
  };
  /** Full authoring preview. Automatic sync writes only a valid contract. */
  openapi: DeliveryContract;
  diff: ContractComparison | null;
  changeLog: string;
  apiSummary: ApiCoverageSummary;
  issues: readonly SensorIssue[];
  domainContexts: readonly DeliveryDomainContextMeta[];
  contractFlows: readonly DeliveryContractFlowMeta[];
  /** Only flows authored in the model's business stories. */
  storyFlows: readonly DeliveryStoryFlow[];
  storyReadiness?: readonly StoryReadinessReport[];
  acceptanceCompilation?: 'empty' | 'compiled' | 'compilation-gap';
  acceptanceFlows?: readonly DeliveryAcceptanceFlow[];
  uncoveredCapabilities: readonly DeliveryCandidateRoute[];
  candidateRoutes: readonly DeliveryCandidateRoute[];
  reviewRoutes: readonly DeliveryReviewRoute[];
}

export type LiveDeliveryResult =
  | { success: true; analysis: LiveDeliveryPreview }
  | { success: false; revision: number; error: string };

type ProjectionProblem = { kind: 'blocked' | 'failed'; error: string };

export type DeliverySyncStatus =
  | { kind: 'running' }
  | { kind: 'synced'; directory: string; issues: readonly string[] }
  | ProjectionProblem;

export type AcceptanceSyncStatus =
  | { kind: 'running' | 'empty' }
  | { kind: 'synced'; flows: number }
  | ProjectionProblem;

export interface ArtifactStatus {
  persistenceId: string;
  revision: number;
  sourceDigest: string;
  delivery: DeliverySyncStatus;
  acceptance: AcceptanceSyncStatus;
  sensors:
    | { kind: 'running' }
    | { kind: 'checked'; report: SensorReport }
    | { kind: 'failed'; error: string };
}
