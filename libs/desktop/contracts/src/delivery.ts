import type { ContractComparison } from '@evidence-poc/evidence-acceptance';
import type {
  DomainModelDocument,
  EvidenceKind,
} from '@evidence-poc/evidence-schema';
import type {
  BoundStoryFlow,
  BoundStoryStep,
  DeliveryContract,
  DeliveryRoute,
  HypermediaLink,
} from '@evidence-poc/evidence-api';
import type {
  ApiCoverageSummary,
  SensorIssue,
  SensorReport,
} from '@evidence-poc/evidence-agent-sensors/browser';
import type { DeliveryPreview } from './projects.js';

/** The baseline is the document at editor open; save does not silently accept changes. */
export interface LiveDeliveryInput {
  rootPath: string;
  revision: number;
  document: DomainModelDocument;
  baseDocument: DomainModelDocument;
  /** Serialize draft files when the delivery workspace is open. */
  includeArtifacts?: boolean;
}

export interface LiveDeliveryArtifact {
  path: string;
  content: string;
}

export interface DeliveryReviewRoute extends Readonly<DeliveryRoute> {
  readonly entityLabel: string;
  readonly evidenceKind?: EvidenceKind;
  readonly anchorEntityRef?: string;
  readonly anchorEntityLabel?: string;
  readonly examples: readonly (DeliveryRoute['examples'][number] & {
    readonly requestBody?: Record<string, unknown>;
    readonly responseBody: unknown;
  })[];
}

export interface DeliveryHypermediaEdge
  extends Readonly<
    Pick<HypermediaLink, 'rel' | 'method' | 'href' | 'breachBranch'>
  > {
  readonly fromRouteId: string;
  readonly toRouteId: string;
}

export interface DeliveryDomainResourceMeta {
  readonly entityRef: string;
  readonly label: string;
  readonly entityKind: 'party' | 'thing';
  /** The same-context aggregate parent, if one is modeled. */
  readonly parentEntityRef: string | null;
  /** Same-context references to resources in a different aggregate. */
  readonly relatedEntityRefs: readonly string[];
}

export interface DeliveryDomainContextMeta {
  readonly contextId: string;
  readonly label: string;
  readonly resources: readonly DeliveryDomainResourceMeta[];
}

export interface DeliveryContractFlowMeta {
  readonly contextId: string;
  readonly contractRef: string | null;
  readonly label: string;
  readonly isEntry: boolean;
  readonly preContractContextIds: readonly string[];
  readonly dependsOnContextIds: readonly string[];
}

export interface DeliveryStoryStepBinding
  extends Omit<BoundStoryStep, 'route' | 'source'> {
  readonly routeId: string | null;
}

export interface DeliveryStoryFlow extends Omit<BoundStoryFlow, 'steps'> {
  readonly steps: readonly DeliveryStoryStepBinding[];
}

export interface LiveDeliveryPreview {
  revision: number;
  modelDigest: string;
  baseModelDigest: string | null;
  preview: DeliveryPreview;
  /** Full authoring preview. Automatic sync writes only validated contexts. */
  openapi: DeliveryContract;
  artifacts?: readonly LiveDeliveryArtifact[];
  diff: ContractComparison | null;
  changeLog: string;
  apiSummary: ApiCoverageSummary;
  issues: readonly SensorIssue[];
  domainContexts: readonly DeliveryDomainContextMeta[];
  contractFlows: readonly DeliveryContractFlowMeta[];
  storyFlows: readonly DeliveryStoryFlow[];
  reviewRoutes: readonly DeliveryReviewRoute[];
  hypermedia: readonly DeliveryHypermediaEdge[];
}

export type LiveDeliveryResult =
  | { success: true; analysis: LiveDeliveryPreview }
  | { success: false; revision: number; error: string };

type ProjectionProblem = { kind: 'blocked' | 'failed'; error: string };

export type ContextDeliveryStatus =
  | { kind: 'running' }
  | {
      kind: 'synced';
      directory: string;
      synced: number;
      blocked: number;
      contexts: readonly {
        contextId: string;
        status: 'synced' | 'blocked' | 'empty';
        issues: readonly string[];
      }[];
    }
  | ProjectionProblem;

export type AcceptanceSyncStatus =
  | { kind: 'running' | 'empty' }
  | { kind: 'synced'; flows: number }
  | ProjectionProblem;

export interface ArtifactStatus {
  persistenceId: string;
  revision: number;
  sourceDigest: string;
  delivery: ContextDeliveryStatus;
  acceptance: AcceptanceSyncStatus;
  sensors:
    | { kind: 'running' }
    | { kind: 'checked'; report: SensorReport }
    | { kind: 'failed'; error: string };
}
