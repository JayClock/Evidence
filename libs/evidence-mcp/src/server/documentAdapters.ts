import type {
  KeyDataAuditReport,
  SensorReport,
} from '@evidence-poc/evidence-agent-sensors/browser';
import type { DeliveryBundle } from '@evidence-poc/evidence-api';
import type {
  McpAppState,
  McpContextTopology,
  McpKeyDataAudit,
  McpOpenApiContract,
  McpStageGateResult,
} from '../types.js';

/** Expose review topology without internal context or link references. */
export function toMcpContextTopology(
  bundle: DeliveryBundle,
): McpContextTopology {
  const { modelId, modelName, modelVersion, contexts, links, limitations } =
    bundle;
  return {
    modelId,
    modelName,
    modelVersion,
    contexts: contexts.map(
      ({ id, name, kind, routePrefixes, routes, supplies, consumes }) => ({
        id,
        name,
        kind,
        routePrefixes,
        routes,
        supplies,
        consumes,
        routeCount: routes.length,
      }),
    ),
    links: links.map(({ from, to, kind, mode, label }) => ({
      from,
      to,
      kind,
      mode,
      label,
    })),
    limitations,
  };
}

export function toMcpOpenApiContract(
  bundle: DeliveryBundle,
): McpOpenApiContract {
  const { modelId, modelVersion, openapi, limitations } = bundle;
  return {
    modelId,
    modelVersion,
    document: openapi,
    pathCount: Object.keys(openapi.paths).length,
    limitations,
  };
}

export function toMcpSensorsSummary(
  report?: SensorReport | null,
): McpAppState['sensorsSummary'] {
  return report
    ? {
        blockCount: report.blockCount,
        warnCount: report.warnCount,
        decisionOwedCount: report.keyDataSummary.decisionOwedCount,
        isStageGateReady: report.isStageGateReady,
      }
    : null;
}

export function toMcpKeyDataAudit(
  report?: KeyDataAuditReport,
): McpKeyDataAudit {
  return {
    producedBy: report ? 'native' : 'unavailable',
    keyDataCount: report?.keyDataCount ?? 0,
    counts: report?.counts ?? {},
    needsDecision: report?.needsDecision ?? [],
    derived: report?.derived ?? [],
    note:
      report?.note ??
      '关键数据台账暂不可用：模型目录未通过读取，或检查尚未运行。',
  };
}

export function toMcpStageGateResult({
  passed,
  errors,
}: {
  passed: boolean;
  errors: readonly string[];
}): McpStageGateResult {
  return { passed, exitCode: passed ? 0 : 1, blockingReasons: errors };
}
