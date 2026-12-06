import {
  createDomainGraph,
  negativeCoverageGaps,
} from '@evidence-poc/evidence-model-core';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import type { SensorIssue } from '../sensorReport.js';

export function runNativeNegativeCoverage(
  model: DomainModelDocument,
): SensorIssue[] {
  const source = 'audit_negative_coverage';
  return negativeCoverageGaps(createDomainGraph(model)).map(
    ({ id, code, message, suggestion, targetNodeId, contextRef }) => ({
      issueId: `${source}:${id}`,
      source,
      severity: 'info',
      code: code.toUpperCase(),
      message,
      suggestion,
      targetNodeId,
      contextRef,
    }),
  );
}
