import { describe, expect, it } from 'vitest';
import { createProcurementModel } from '../testing/modelFixture.js';
import {
  createDiagnosticIndex,
  indexSensorIssues,
  sensorOperationKey,
  splitSensorIssueTarget,
} from './diagnosticIndex.js';
import { buildSensorReport, type SensorIssue } from './sensorReport.js';

const issue = (
  id: string,
  severity: SensorIssue['severity'],
  targetNodeId?: string,
): SensorIssue => ({
  issueId: id,
  severity,
  source: 'check_fm',
  code: 'TEST',
  message: id,
  ...(targetNodeId ? { targetNodeId } : {}),
});

const report = (issues: readonly SensorIssue[]) => ({
  ...buildSensorReport({}),
  issues,
});

describe('createDiagnosticIndex', () => {
  it('deduplicates, ranks severities and does not invent references from messages', () => {
    const document = createProcurementModel();
    const id = document.entities.find(
      (item) => item.category !== 'context',
    )!.id;
    const first = issue('a', 'info', `${id}#amount`);
    const blocking = issue('b', 'block', id);
    const warning = issue('c', 'warn', id);
    const index = createDiagnosticIndex(
      report([
        first,
        first,
        blocking,
        warning,
        issue('unknown', 'warn', 'missing'),
        issue(id, 'warn'),
      ]),
      document,
    );
    expect(index.size).toBe(1);
    expect(index.get(id)).toEqual({
      severity: 'block',
      issues: [first, blocking, warning],
    });
    expect(createDiagnosticIndex(null, document).size).toBe(0);
  });

  it('indexes explicit relationship targets and falls back to known contexts', () => {
    const document = createProcurementModel();
    const edge = document.relationships[0]!.id;
    const context = document.entities.find(
      (item) => item.category === 'context',
    )!.id;
    const edgeIssue = { ...issue('edge', 'warn', edge), contextRef: context };
    const contextIssue = {
      ...issue('context', 'info', 'missing'),
      contextRef: context,
    };
    const index = createDiagnosticIndex(
      report([
        edgeIssue,
        contextIssue,
        { ...issue('unknown', 'block'), contextRef: 'missing' },
      ]),
      document,
    );
    expect(index.size).toBe(2);
    expect(index.get(edge)?.issues).toEqual([edgeIssue]);
    expect(index.get(context)?.issues).toEqual([contextIssue]);
  });
});

it('indexes exact API operations separately from broad entity and attribute findings', () => {
  const broad = issue('entity', 'warn', 'entity#amount');
  const exact = {
    ...issue('route', 'block', 'entity'),
    apiOperation: { method: 'post', path: '/orders' },
  };
  const { byOperation, byTarget } = indexSensorIssues([
    broad,
    exact,
    issue('unattached', 'info'),
  ]);
  expect(byOperation.get(sensorOperationKey('POST', '/orders'))).toEqual([
    exact,
  ]);
  expect(byTarget.get('entity')).toEqual([broad]);
  expect(byTarget.size).toBe(1);
  expect(splitSensorIssueTarget(broad)).toEqual(['entity', 'amount']);
});
