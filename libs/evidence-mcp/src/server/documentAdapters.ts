import type { SensorReport } from '@evidence-poc/evidence-model-core';
import type { DeliveryBundle } from '@evidence-poc/evidence-api';
import type {
  McpAppState,
  McpOpenApiContract,
  McpStageGateResult,
} from '../types.js';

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

export function toMcpStageGateResult({
  passed,
  errors,
}: {
  passed: boolean;
  errors: readonly string[];
}): McpStageGateResult {
  return { passed, exitCode: passed ? 0 : 1, blockingReasons: errors };
}
