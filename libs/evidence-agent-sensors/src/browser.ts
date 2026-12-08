export type {
  ApiCoverageSummary,
  KeyDataAuditReport,
  SensorIssue,
  SensorReport,
  SensorSeverity,
} from '@evidence-poc/evidence-model-core';

export {
  createDiagnosticIndex,
  indexSensorIssues,
  sensorOperationKey,
  splitSensorIssueTarget,
  type DiagnosticIndex,
  type DiagnosticStatus,
} from '@evidence-poc/evidence-model-core';
