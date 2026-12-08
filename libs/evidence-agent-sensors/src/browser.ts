export type {
  ApiCoverageSummary,
  KeyDataAuditReport,
  SensorIssue,
  SensorReport,
  SensorSeverity,
} from './sensors/sensorReport.js';

export {
  createDiagnosticIndex,
  indexSensorIssues,
  sensorOperationKey,
  splitSensorIssueTarget,
  type DiagnosticIndex,
  type DiagnosticStatus,
} from './sensors/diagnosticIndex.js';
