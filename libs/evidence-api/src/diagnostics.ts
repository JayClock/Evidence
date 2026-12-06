import {
  indexApiNetwork,
  type ApiNetwork,
  type ApiNetworkNode,
} from './hypermedia/network.js';

/**
 * The findings an API projection reports.
 *
 * Three severities carry three different promises, and the exit status depends
 * on them: an `error` means the design contradicts the model or the contract, a
 * `gap` means the question is still open and a reviewer has to decide, and a
 * `warning` is advice. A gap is not a failure — but it is not a pass either.
 */

export type DiagnosticSeverity = 'error' | 'gap' | 'warning';

/** Which part of the design a gap is asking about. */
export type DiagnosticCategory =
  | 'business'
  | 'design'
  | 'expression'
  | 'coverage';

export interface Diagnostic {
  code: string;
  severity: DiagnosticSeverity;
  message: string;
  targetRef?: string;
  location?: string;
  relatedRefs?: readonly string[];
  /** Stable key a reviewer tracks a gap by until it is resolved. */
  gapKey?: string;
  category?: DiagnosticCategory;
}

export const errorDiagnostic = (
  code: string,
  message: string,
  targetRef?: string,
  location?: string,
  relatedRefs: readonly string[] = [],
): Diagnostic => ({
  code,
  severity: 'error',
  message,
  ...(targetRef === undefined ? {} : { targetRef }),
  ...(location === undefined ? {} : { location }),
  ...(relatedRefs.length === 0 ? {} : { relatedRefs: [...relatedRefs] }),
});

export const gapDiagnostic = (
  code: string,
  gapKey: string,
  category: DiagnosticCategory,
  message: string,
  targetRef?: string,
  relatedRefs: readonly string[] = [],
): Diagnostic => ({
  code,
  severity: 'gap',
  message,
  ...(targetRef === undefined ? {} : { targetRef }),
  ...(relatedRefs.length === 0 ? {} : { relatedRefs: [...relatedRefs] }),
  gapKey,
  category,
});

/** Reports print `relatedRefs` as an array and drop absent optional fields. */
export const diagnosticToJson = (
  diagnostic: Diagnostic,
): Record<string, unknown> => {
  const result: Record<string, unknown> = {
    code: diagnostic.code,
    severity: diagnostic.severity,
    message: diagnostic.message,
    targetRef: diagnostic.targetRef ?? null,
    location: diagnostic.location ?? null,
    relatedRefs: [...(diagnostic.relatedRefs ?? [])],
  };

  if (diagnostic.gapKey !== undefined) {
    result['gapKey'] = diagnostic.gapKey;
  }

  if (diagnostic.category !== undefined) {
    result['category'] = diagnostic.category;
  }

  return result;
};

/** True when any finding blocks delivery. */
export const hasErrors = (diagnostics: readonly Diagnostic[]): boolean =>
  diagnostics.some((diagnostic) => diagnostic.severity === 'error');

/** Contract comparison can proceed when the only errors concern navigation. */
export const hasContractErrors = (
  diagnostics: readonly Diagnostic[],
): boolean =>
  diagnostics.some(
    ({ severity, code }) =>
      severity === 'error' && code !== 'API_OVERLAY_BROKEN_CHAIN',
  );

/** True when any question is still open. */
export const hasGaps = (diagnostics: readonly Diagnostic[]): boolean =>
  diagnostics.some((diagnostic) => diagnostic.severity === 'gap');

/** Stable text for one finding, used to dedupe without collapsing variants. */
const identityOf = (diagnostic: Diagnostic): string =>
  JSON.stringify(diagnosticToJson(diagnostic));

/**
 * Removes duplicates and orders findings by severity, code, target then message.
 *
 * The order is part of the output: `projection.json` is compared with a saved
 * one, so two runs that found the same things must print them the same way.
 */
export const normalizeDiagnostics = (
  diagnostics: readonly Diagnostic[],
): Diagnostic[] => {
  const unique = new Map<string, Diagnostic>();

  for (const diagnostic of diagnostics) {
    const identity = identityOf(diagnostic);

    if (!unique.has(identity)) {
      unique.set(identity, diagnostic);
    }
  }

  return [...unique.values()].sort((left, right) => {
    for (const difference of [
      left.severity.localeCompare(right.severity),
      left.code.localeCompare(right.code),
      (left.targetRef ?? '').localeCompare(right.targetRef ?? ''),
      left.message.localeCompare(right.message),
    ]) {
      if (difference !== 0) {
        return difference;
      }
    }

    // Findings that agree on every sorted field still have to print in a fixed
    // order, so the identity breaks the tie rather than set iteration order.
    return identityOf(left).localeCompare(identityOf(right));
  });
};

export const API_NETWORK_DIAGNOSTIC_CODES = [
  'API_OVERLAY_BROKEN_CHAIN',
  'API_ROUTE_UNREACHABLE',
  'API_DEAD_END_REQUEST',
  'API_ROLE_ISOLATED_STEP',
  'API_BREACH_UNWIRED',
] as const;

export function validateApiNetwork(network: ApiNetwork): Diagnostic[] {
  const { nodes, incoming, outgoing } = indexApiNetwork(network);
  const findings: Diagnostic[] = [];
  const reachableActions = (route: ApiNetworkNode) => {
    const direct = outgoing.get(route.id) ?? [];
    const readBack = direct.find(({ rel }) => rel === 'self');
    return [
      ...direct,
      ...(readBack ? (outgoing.get(readBack.targetId) ?? []) : []),
    ].filter(({ affordance }) => affordance !== undefined);
  };
  for (const edge of network.prunedEdges) {
    if (!edge.brokenByOverlay) continue;
    const source = nodes.get(edge.sourceId)!;
    const target = nodes.get(edge.targetId)!;
    const cut = target.pruned ? target : source;
    const anchor = source.pruned ? target : source;
    findings.push(
      errorDiagnostic(
        'API_OVERLAY_BROKEN_CHAIN',
        `裁剪路由 ${cut.path} 导致下游迁移边 ${edge.rel} 断裂，客户端无法通过超媒体继续推进。`,
        anchor.entityRef,
        anchor.id,
        [...new Set([source.entityRef!, target.entityRef!])].filter(
          (ref) => ref !== anchor.entityRef,
        ),
      ),
    );
  }
  for (const route of network.nodes) {
    if (route.kind !== 'route' || route.pruned) continue;
    if (!route.reachable)
      findings.push({
        ...gapDiagnostic(
          'API_ROUTE_UNREACHABLE',
          `unreachable:${route.id}`,
          'design',
          `路由 ${route.method} ${route.path} 无法从任何入口通过 HATEOAS 链接到达，调用方将被迫硬编码地址。`,
          route.entityRef,
        ),
        location: route.id,
      });
    if (
      route.purpose === 'request' &&
      !reachableActions(route).some(({ targetId }) =>
        ['confirm', 'compensate', 'escalate'].includes(
          nodes.get(targetId)?.purpose ?? '',
        ),
      )
    )
      findings.push({
        ...gapDiagnostic(
          'API_DEAD_END_REQUEST',
          `dead-end:${route.id}`,
          'design',
          `履约请求「${route.label}」缺少后续确认或违约处置入口，流程在此处形成死胡同。`,
          route.entityRef,
        ),
        location: route.id,
      });
    if (route.method !== 'POST') continue;
    const reads = (incoming.get(route.id) ?? []).filter(
      ({ sourceId, affordance }) =>
        affordance !== undefined && nodes.get(sourceId)?.method === 'GET',
    );
    const actions = reachableActions(route);
    for (const role of route.allowedRoleRefs) {
      const isolatedEntry =
        !route.isEntrypoint &&
        !reads.some(({ sourceId }) => {
          const allowed = nodes.get(sourceId)!.allowedRoleRefs;
          return !allowed.length || allowed.includes(role);
        });
      const isolatedExit =
        actions.length > 0 &&
        !actions.some(({ allowedRoleRefs }) => allowedRoleRefs.includes(role));
      if (!isolatedEntry && !isolatedExit) continue;
      const roleLabel = network.roleLabels[role] ?? role;
      findings.push({
        code: 'API_ROLE_ISOLATED_STEP',
        severity: 'warning',
        targetRef: route.entityRef,
        location: route.id,
        message: isolatedEntry
          ? `角色「${roleLabel}」虽有权执行 ${route.path}，但无法从其可见的上游资源获取到该动作入口。`
          : `角色「${roleLabel}」虽有权执行 ${route.path}，但无法从执行结果推进任何下游动作。`,
      });
    }
  }
  const wired = new Set(
    network.edges.flatMap(({ affordance }) =>
      affordance?.breachBranch ? [affordance.breachBranch.relationshipRef] : [],
    ),
  );
  for (const branch of network.breachDeclarations) {
    if (wired.has(branch.id)) continue;
    findings.push({
      code: 'API_BREACH_UNWIRED',
      severity: 'warning',
      targetRef: branch.requestRef,
      relatedRefs: [branch.outcomeRef],
      message: `「${branch.label}」已建模违约分支，但当前 API 投影中未接通对应的补偿或升级链接。`,
    });
  }
  return findings;
}
