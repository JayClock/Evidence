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
    ({
      id,
      code,
      title,
      message,
      suggestion,
      targetNodeId,
      contextRef,
      ruleRef,
      capabilityOperation,
    }) => ({
      issueId: `${source}:${id}`,
      source,
      severity: 'info',
      code: code.toUpperCase(),
      title,
      message,
      suggestion,
      targetNodeId,
      contextRef,
      negativeCoverage: { ruleRef, capabilityOperation },
    }),
  );
}
