import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  createDomainGraph,
  type SensorReport,
  type SensorIssue,
  createDiagnosticIndex,
} from '@evidence-poc/evidence-model-core';
import { computeFulfillmentLayout } from '@evidence-poc/evidence-canvas-interaction';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import { DiagnosticMarkers } from './DiagnosticMarkers';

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
const report = (issues: SensorIssue[]): SensorReport => ({
  issues,
  timestamp: new Date().toISOString(),
  passed: true,
  blockCount: 0,
  warnCount: 0,
  infoCount: 0,
  keyDataSummary: {
    totalItems: 0,
    resolvedCount: 0,
    decisionOwedCount: 0,
    unresolvedItems: [],
  },
  isStageGateReady: false,
  unavailableSensors: [],
});

describe('diagnostic projection', () => {
  it('locates context and edge findings and activates sibling controls without selecting cards', () => {
    const document = createDesktopFixture();
    const layout = computeFulfillmentLayout(createDomainGraph(document));
    const edge = layout.edges[0]!;
    const context = layout.contextGroups[0]!;
    const items = [
      issue('edge', 'warn', edge.relationshipId),
      { ...issue('context', 'info'), contextRef: context.contextId },
    ];
    const index = createDiagnosticIndex(report(items), document);
    const open = vi.fn();
    const { container } = render(
      <DiagnosticMarkers
        index={index}
        layout={layout}
        scope={null}
        onOpen={open}
      />,
    );
    expect(container.querySelectorAll('[data-diagnostic-for]')).toHaveLength(2);
    fireEvent.click(
      screen.getByRole('button', { name: `${edge.relationshipId}：警告 1 项` }),
    );
    expect(open).toHaveBeenCalledWith([items[0]]);
  });
});
