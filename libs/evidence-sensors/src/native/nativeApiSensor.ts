import {
  compareContracts,
  compareOpenApiContracts,
  type ContractComparison,
} from '@evidence/acceptance';
import {
  digestOf,
  type DomainGraph,
  type ApiCoverageSummary,
  type SensorIssue,
} from '@evidence/model-core';
import {
  isEvidenceEntity,
  type DeliveryProjectionPolicy,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  buildDelivery,
  buildProjection,
  loadModelFromDocument,
  type DeliveryRoute,
  hasContractErrors,
  type EvidenceApiSnapshot,
} from '@evidence/api';

export interface ApiSensorInput {
  currentDocument: DomainModelDocument;
  publishedContract?: Record<string, unknown>;
  policy?: DeliveryProjectionPolicy;
  baseDocument?: DomainModelDocument;
  mode?: 'draft' | 'release';
  includeExample?: Parameters<typeof buildDelivery>[2];
}

export interface ApiSensorOutcome {
  graph: DomainGraph;
  uncoveredCapabilities: readonly DeliveryRoute[];
  issues: readonly SensorIssue[];
  summary: ApiCoverageSummary;
  snapshot: EvidenceApiSnapshot;
  diff: ContractComparison | null;
}

/** Read-only analysis. Reprojection never acknowledges or repairs a contract. */
export const checkNativeApiSensor = async ({
  currentDocument,
  baseDocument,
  publishedContract,
  policy,
  mode = 'draft',
  includeExample,
}: ApiSensorInput): Promise<ApiSensorOutcome> => {
  const index = loadModelFromDocument(currentDocument).index!;
  const { projection: snapshot, uncoveredCapabilities } = buildProjection({
    index,
    policy,
    includeExample,
  });
  const baseline =
    baseDocument === undefined || publishedContract
      ? undefined
      : buildDelivery(baseDocument, policy);
  const invalidBaseline =
    baseline !== undefined && hasContractErrors(baseline.diagnostics);
  const diff =
    invalidBaseline || hasContractErrors(snapshot.diagnostics)
      ? null
      : publishedContract
        ? {
            ...(await compareOpenApiContracts(publishedContract, {
              ...snapshot.openapi,
            })),
            baseModelDigest: digestOf(publishedContract),
            targetModelDigest: snapshot.digests.model,
          }
        : baseline
          ? await compareContracts(baseline, snapshot)
          : null;
  const candidateRoutes = [...snapshot.routes, ...uncoveredCapabilities].map(
    (route) => ({ route }),
  );
  const covered = new Set(candidateRoutes.map(({ route }) => route.entityRef));
  // Roles and participants are not automatically public CRUD resources.
  const active = new Set([
    ...currentDocument.stories.flatMap((s) =>
      [...(s.fixtures ?? []), ...s.steps].map((t) => t.workObjectRef),
    ),
    ...currentDocument.readStories.flatMap((s) =>
      s.steps.map((t) => t.targetEntityRef),
    ),
  ]);
  const expected = currentDocument.entities
    .filter(isEvidenceEntity)
    .filter((e) => active.has(e.id));
  const uncovered = expected.filter((entity) => !covered.has(entity.id));
  const issues: SensorIssue[] = uncovered.map((entity) => ({
    issueId: `audit_api:API_COVERAGE_GAP:${entity.id}`,
    source: 'audit_api',
    severity: 'warn',
    code: 'API_COVERAGE_GAP',
    message: `${entity.label} 尚无模型路由覆盖。`,
    targetNodeId: entity.id,
    ...(entity.contextRef === undefined
      ? {}
      : { contextRef: entity.contextRef }),
    suggestion: '检查履约结构与责任角色；重新投影不会自动补造业务接口。',
  }));
  const byRouteId = new Map(
    candidateRoutes.map(({ route }) => [route.id, route]),
  );
  for (const diagnostic of snapshot.diagnostics) {
    const route = byRouteId.get(diagnostic.location ?? '');
    issues.push({
      issueId: `audit_api:${diagnostic.code}:${diagnostic.targetRef ?? ''}:${diagnostic.message}`,
      source: 'audit_api',
      severity: diagnostic.severity === 'error' ? 'block' : 'warn',
      code: diagnostic.code,
      message: diagnostic.message,
      ...(route && {
        apiOperation: { method: route.method, path: route.path },
        contextRef: route.contextRef,
      }),
      ...(diagnostic.targetRef === undefined
        ? {}
        : { targetNodeId: diagnostic.targetRef }),
    });
  }
  if (invalidBaseline)
    issues.push({
      issueId: 'audit_api:API_BASELINE_INVALID',
      source: 'audit_api',
      severity: mode === 'release' ? 'block' : 'warn',
      code: 'API_BASELINE_INVALID',
      message: '会话基线未通过校验，无法计算契约兼容性。',
    });
  for (const [index, change] of (diff?.changes ?? []).entries()) {
    if (change.level < 2) continue;
    const route = [
      ...candidateRoutes.map((entry) => entry.route),
      ...(baseline?.routes ?? []),
    ].find(
      (item) => item.path === change.path && item.method === change.operation,
    );
    issues.push({
      issueId: `audit_api:API_BREAKING_CHANGE:${change.id}:${index}`,
      source: 'audit_api',
      severity: mode === 'release' ? 'block' : 'warn',
      code: 'API_BREAKING_CHANGE',
      message: `${change.operation ?? ''} ${change.path ?? ''}: ${change.text}`,
      ...(change.operation && change.path
        ? { apiOperation: { method: change.operation, path: change.path } }
        : {}),
      ...(route === undefined ? {} : { targetNodeId: route.entityRef }),
    });
  }
  if (issues.length === 0)
    issues.push({
      issueId: 'audit_api:API_ALIGNED',
      source: 'audit_api',
      severity: 'info',
      code: 'API_ALIGNED',
      message: '当前模型投影无 API 缺口；不代表已通过发布审查。',
    });
  return {
    graph: index.graph,
    snapshot,
    uncoveredCapabilities,
    diff,
    issues,
    summary: {
      totalRoutes: snapshot.routes.length,
      coverageRatio:
        expected.length === 0
          ? 1
          : (expected.length - uncovered.length) / expected.length,
      uncoveredEntities: uncovered.map((entity) => entity.id).sort(),
      breakingChangeCount:
        diff?.changes.filter((change) => change.level >= 2).length ?? 0,
      hasBaseline:
        baseDocument !== undefined || publishedContract !== undefined,
      modelDigest: snapshot.digests.model,
    },
  };
};
