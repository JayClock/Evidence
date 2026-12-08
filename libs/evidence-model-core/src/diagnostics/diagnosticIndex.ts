import {
  groupDefinedBy,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import type {
  SensorIssue,
  SensorReport,
  SensorSeverity,
} from './sensorReport.js';

export interface DiagnosticStatus {
  severity: SensorSeverity;
  issues: readonly SensorIssue[];
}
export type DiagnosticIndex = ReadonlyMap<string, DiagnosticStatus>;
const priority = { info: 0, warn: 1, block: 2 } as const;

export function splitSensorIssueTarget({
  targetNodeId,
}: Pick<SensorIssue, 'targetNodeId'>): readonly [string?, string?] {
  const [id, attribute] = targetNodeId?.split('#', 2) ?? [];
  return [id, attribute];
}

export const sensorOperationKey = (method: string, path: string) =>
  `${method.toUpperCase()} ${path}`;

/** Route-specific findings take priority over broad model targets. */
export function indexSensorIssues(issues: readonly SensorIssue[]) {
  return {
    byOperation: groupDefinedBy(
      issues,
      ({ apiOperation }) =>
        apiOperation &&
        sensorOperationKey(apiOperation.method, apiOperation.path),
    ),
    byTarget: groupDefinedBy(issues, (issue) =>
      issue.apiOperation ? undefined : splitSensorIssueTarget(issue)[0],
    ),
  };
}

/** Explicit references only: a message mentioning an id is not an attachment. */
export const createDiagnosticIndex = (
  report: SensorReport | null,
  document: DomainModelDocument,
): DiagnosticIndex => {
  if (!report?.issues.length) return new Map();
  const known = new Set(
    [...document.entities, ...document.relationships].map((item) => item.id),
  );
  const contexts = new Set(
    document.entities
      .filter((item) => item.category === 'context')
      .map((item) => item.id),
  );
  const index = new Map<string, DiagnosticStatus>();
  for (const issue of report.issues) {
    const [target] = splitSensorIssueTarget(issue);
    const id =
      target && known.has(target)
        ? target
        : issue.contextRef && contexts.has(issue.contextRef)
          ? issue.contextRef
          : undefined;
    if (!id) continue;
    const previous = index.get(id);
    if (previous?.issues.some((item) => item.issueId === issue.issueId))
      continue;
    index.set(id, {
      severity:
        previous && priority[previous.severity] > priority[issue.severity]
          ? previous.severity
          : issue.severity,
      issues: [...(previous?.issues ?? []), issue],
    });
  }
  return index;
};
