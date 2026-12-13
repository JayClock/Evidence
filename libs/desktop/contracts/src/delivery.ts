import type { ContractComparison } from '@evidence/acceptance';
import type {
  AcceptanceStep,
  RouteNegativeCase,
  StoryReadinessReport,
} from '@evidence/acceptance-compiler';
import type { DeliveryFuzzReadiness } from '@evidence/api/delivery';
export type { RouteNegativeCase } from '@evidence/acceptance-compiler';
export type { DeliveryFuzzReadiness } from '@evidence/api/delivery';
import {
  isDomainModelDocumentShape,
  type DomainModelDocument,
} from '@evidence/schema';
import { z } from 'zod';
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
  ApiSelectionDocument,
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

/** The baseline is the document at editor open; save does not silently accept changes. */
const liveModelSchema = z.custom<DomainModelDocument>(
  isDomainModelDocumentShape,
);
export const LiveDeliveryInputSchema = z.strictObject({
  rootPath: z.string().min(1),
  revision: z.number().int().nonnegative(),
  document: liveModelSchema,
  baseDocument: liveModelSchema,
  baseSelection: z
    .strictObject({
      selectedOptionalRouteIds: z.array(z.string().min(1)).readonly(),
    })
    .optional(),
});
export type LiveDeliveryInput = z.infer<typeof LiveDeliveryInputSchema>;

export interface UpdateDeliverySelectionInput {
  rootPath: string;
  selectedOptionalRouteIds: readonly string[];
  revision?: number;
  expectedModelDigest?: string;
  expectedSelection?: ApiSelectionDocument;
  baseDocument?: DomainModelDocument;
  baseSelection?: ApiSelectionDocument;
}

export type {
  DeliveryDomainContextMeta,
  DeliveryContractFlowMeta,
} from '@evidence/api';

export interface DeliveryAcceptanceFlow {
  readonly id: string;
  readonly steps: readonly (Pick<
    AcceptanceStep,
    'ref' | 'status' | 'navigation' | 'inputs' | 'assertions' | 'captures'
  > & {
    readonly method: AcceptanceStep['route']['method'];
    readonly path: string;
  })[];
}

export interface LiveDeliveryPreview {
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
  acceptanceFlows?: readonly DeliveryAcceptanceFlow[];
  selection: ApiSelectionDocument;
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
