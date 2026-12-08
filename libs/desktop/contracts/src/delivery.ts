import type { ContractComparison } from '@evidence-poc/evidence-acceptance';
import type {
  DerivedFlowMeta,
  RuleCounterexampleMeta,
} from '@evidence-poc/evidence-acceptance/projection';
import {
  isDomainModelDocumentShape,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import { z } from 'zod';
import type {
  DeliveryCandidateRoute,
  DeliveryReviewRoute,
  DeliveryStoryFlow,
} from '@evidence-poc/evidence-api/delivery';
export type {
  DeliveryCandidateRoute,
  DeliveryReviewRoute,
  DeliveryStoryFlow,
  DeliveryStoryStepBinding,
} from '@evidence-poc/evidence-api/delivery';
import type {
  ApiNetwork,
  ApiSelectionDocument,
  DeliveryContract,
  DeliveryContractFlowMeta,
  DeliveryDomainContextMeta,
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
      schemaVersion: z.literal('1.0'),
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
} from '@evidence-poc/evidence-api';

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

export type RouteNegativeCase = NegativeDefenseEvidence &
  (
    | { readonly origin: 'derived'; readonly derivation: DerivedFlowMeta }
    | {
        readonly origin: 'rule_counterexample';
        readonly counterexample: RuleCounterexampleMeta;
      }
  );

export function routeNegativeCasesOf(
  route: Pick<DeliveryReviewRoute, 'method'>,
  defenses: readonly RouteNegativeCase[],
): RouteNegativeCase[] {
  return route.method === 'POST' ? [...defenses] : [];
}

const statusLabels: Partial<Record<number, string>> = {
  403: '权限拒绝',
  422: '入参校验',
  409: '状态冲突',
  502: '外部能力错误',
  503: '外部能力不可用',
};
const statusOrder = [403, 409, 422, 502, 503];
const rank = (status: number) => {
  const index = statusOrder.indexOf(status);
  return index === -1 ? status : index;
};
export const byNegativeStatus = (
  a: { status: number },
  b: { status: number },
) => rank(a.status) - rank(b.status);

export function groupRouteNegativeCases(cases: readonly RouteNegativeCase[]) {
  const groups = Map.groupBy(
    cases.toSorted(byNegativeStatus),
    (item) => item.status,
  );
  return Array.from(groups, ([status, items]) => ({
    status,
    label: [status, statusLabels[status]].filter(Boolean).join(' · '),
    items,
  }));
}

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
      Partial<Record<string, readonly RouteNegativeCase[]>>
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
