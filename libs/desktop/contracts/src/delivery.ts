import type { ContractComparison } from '@evidence-poc/evidence-acceptance';
import type {
  DerivedFlowMeta,
  RuleCounterexampleMeta,
} from '@evidence-poc/evidence-acceptance/projection';
import type {
  DomainModelDocument,
  EvidenceKind,
} from '@evidence-poc/evidence-schema';
import type {
  ApiNetwork,
  ApiSelectionDocument,
  BoundStoryFlow,
  BoundStoryStep,
  DeliveryContract,
  HypermediaFormat,
  DeliveryRoute,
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
  baseSelection?: ApiSelectionDocument;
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

export interface DeliveryCandidateRoute extends DeliveryReviewRoute {
  readonly locked: boolean;
  readonly selected: boolean;
  readonly allowedRoleLabels: readonly string[];
}

export interface UpdateDeliverySelectionInput {
  rootPath: string;
  selectedOptionalRouteIds: readonly string[];
  revision?: number;
  expectedModelDigest?: string;
  expectedSelection?: ApiSelectionDocument;
  baseDocument?: DomainModelDocument;
  baseSelection?: ApiSelectionDocument;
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

export interface DeliveryStoryFlow
  extends Omit<BoundStoryFlow, 'steps' | 'fixtures'> {
  readonly domainSeedEntityRefs?: readonly string[];
  readonly steps: readonly DeliveryStoryStepBinding[];
}

interface NegativeDefenseEvidence {
  readonly id: string;
  readonly status: number;
  readonly title: string;
  readonly actingRoleLabel: string;
  readonly reusedSteps: readonly {
    readonly ref: string;
    readonly summary: string;
    readonly method: DeliveryRoute['method'];
    readonly path: string;
  }[];
  readonly requestBody: Readonly<Record<string, unknown>>;
  readonly responseBody: {
    readonly code: string;
    readonly failedRuleRef?: string;
  };
  readonly assertions?: Readonly<Record<string, unknown>>;
}

export type NegativeDefenseItem = NegativeDefenseEvidence &
  (
    | { readonly origin: 'derived'; readonly derivation: DerivedFlowMeta }
    | {
        readonly origin: 'rule_counterexample';
        readonly counterexample: RuleCounterexampleMeta;
      }
  );

export interface DeliveryFuzzReadiness {
  readonly ready: boolean;
  readonly errorSchemaDeclared: boolean;
  readonly badRequestDeclared: boolean;
  readonly recommendedCommand: string;
}

export interface LiveDeliveryPreview {
  savedDelivery?: DeliverySyncStatus;
  revision: number;
  modelDigest: string;
  baseModelDigest: string | null;
  preview: DeliveryPreview & {
    readonly network: ApiNetwork;
    readonly negativeDefenses: Readonly<
      Partial<Record<string, readonly NegativeDefenseItem[]>>
    >;
    readonly fuzzReadiness: DeliveryFuzzReadiness;
  };
  /** Full authoring preview. Automatic sync writes only a valid contract. */
  openapi: DeliveryContract;
  hypermediaFormat: HypermediaFormat;
  diff: ContractComparison | null;
  changeLog: string;
  apiSummary: ApiCoverageSummary;
  issues: readonly SensorIssue[];
  domainContexts: readonly DeliveryDomainContextMeta[];
  contractFlows: readonly DeliveryContractFlowMeta[];
  /** Only flows authored in the model's business stories. */
  storyFlows: readonly DeliveryStoryFlow[];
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
