import { expect, it } from 'vitest';
import { markdownReport, junitReport } from '@evidence/runtime';
import {
  trafficLightReport,
  type AcceptanceReport,
} from './trafficLightReporter.js';
it('escapes report data and preserves pending failures and drift in machine reports', () => {
  const report: AcceptanceReport = {
    passed: false,
    pending: true,
    gate: 'dod',
    targetUrl: 'http://localhost',
    totalDurationMs: 10,
    suites: [
      {
        passed: false,
        suitePath: 'suite',
        targetUrl: 'http://localhost',
        totalDurationMs: 10,
        tiers: {
          smoke: { passed: 0, failed: 1, skipped: 0, total: 1 },
          happy: { passed: 0, failed: 0, skipped: 1, total: 1 },
          rule_counterexample: { passed: 0, failed: 0, skipped: 0, total: 0 },
          derived_negative: { passed: 0, failed: 0, skipped: 0, total: 0 },
        },
        steps: [
          {
            id: 'id',
            flow: '<flow|>',
            tier: 'smoke',
            name: '"step"',
            method: 'GET',
            url: 'http://localhost',
            passed: false,
            skipped: false,
            durationMs: 10,
            assertions: [],
            driftIssues: [
              {
                type: 'missing_required',
                path: '/amount',
                keyword: 'required',
                message: 'missing',
              },
            ],
          },
          {
            id: 'skipped',
            flow: 'child',
            tier: 'happy',
            name: 'step',
            method: 'GET',
            url: 'http://localhost',
            passed: false,
            skipped: true,
            skipReason: 'upstream failed: <flow|>',
            durationMs: 0,
            assertions: [],
          },
        ],
      },
    ],
  };
  const markdown = markdownReport(report);
  expect(markdown).toContain('Input: unrecorded');
  expect(junitReport(report)).toContain(
    'name="evidence.input" value="unrecorded"',
  );
  expect(markdown).toContain('PENDING — WIP');
  expect(markdown).toContain('&lt;flow&#124;&gt;');
  expect(markdown).toContain('- [ ]');
  expect(markdown).toContain('| happy | 0 | 0 | 1 | 1 |');
  expect(markdown).toContain('SKIPPED (upstream failed: &lt;flow&#124;&gt;)');
  expect(junitReport(report)).toContain('failures="1"');
  expect(junitReport(report)).toContain('name="&quot;step&quot;"');
  expect(junitReport(report)).toContain(
    '<skipped message="upstream failed: &lt;flow|&gt;"/>',
  );
  const terminal = trafficLightReport(report, { color: false, verbose: false });
  expect(terminal).toContain('Input: unrecorded');
  expect(terminal).toContain('DRIFT: missing_required /amount');
  expect(terminal).toContain('PENDING (DoD WIP; not passed)');
  expect(terminal).toContain('Completion: 0%');
  expect(terminal).toContain('SKIPPED (upstream failed: <flow|>)');
  expect(terminal).not.toContain('\u001b');
});

it('shows an unchanged gate as not run in every text format', () => {
  const empty = { passed: 0, failed: 0, skipped: 0, total: 0 };
  const result = {
    passed: true,
    targetUrl: 'http://localhost',
    totalDurationMs: 0,
  };
  const report: AcceptanceReport = {
    ...result,
    gate: 'dod',
    suites: [
      {
        ...result,
        suitePath: 'suite',
        tiers: {
          smoke: empty,
          happy: empty,
          rule_counterexample: empty,
          derived_negative: empty,
        },
        selectedFlowCount: 0,
        steps: [],
        emptyReason: 'No changes <today>',
      },
    ],
  };
  const terminal = trafficLightReport(report, { color: false, verbose: false });
  expect(terminal).not.toContain('Completion:');
  for (const text of [terminal, markdownReport(report), junitReport(report)]) {
    expect(text).toContain('NOT RUN');
    expect(text).toContain('No changes');
  }
  expect(junitReport(report)).toContain('value="No changes &lt;today&gt;"');
});
