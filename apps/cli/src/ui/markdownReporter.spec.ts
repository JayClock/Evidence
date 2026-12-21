import { expect, it } from 'vitest';
import {
  renderAcceptanceReport,
  type AcceptanceReport,
} from '@evidence/runtime';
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
  const markdown = renderAcceptanceReport(report, 'markdown');
  expect(markdown).toContain('Input: unrecorded');
  expect(renderAcceptanceReport(report, 'junit')).toContain(
    'name="evidence.input" value="unrecorded"',
  );
  expect(markdown).toContain('PENDING — WIP');
  expect(markdown).toContain('&lt;flow&#124;&gt;');
  expect(markdown).toContain('- [ ]');
  expect(markdown).toContain('| happy | 0 | 0 | 1 | 1 |');
  expect(markdown).toContain('SKIPPED (upstream failed: &lt;flow&#124;&gt;)');
  expect(renderAcceptanceReport(report, 'junit')).toContain('failures="1"');
  expect(renderAcceptanceReport(report, 'junit')).toContain(
    'name="&quot;step&quot;"',
  );
  expect(renderAcceptanceReport(report, 'junit')).toContain(
    '<skipped message="upstream failed: &lt;flow|&gt;"/>',
  );
  const terminal = renderAcceptanceReport(report, 'terminal');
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
        skippedDerivations: [
          {
            rule: 'state.deadline_expired',
            sourceFlowId: '[journey](https://example.test)|<flow>',
            sourceStepRef: 'story#`confirm`\nnext',
            reason: 'Clock & **off**\r\n\u001b[31m',
          },
        ],
      },
    ],
  };
  const terminal = renderAcceptanceReport(report, 'terminal');
  expect(terminal).not.toContain('Completion:');
  expect(terminal).toContain(
    '  SKIPPED state.deadline_expired ([journey](https://example.test)|<flow> / story#`confirm`\\u000anext): Clock & **off**\\u000d\\u000a\\u001b[31m',
  );
  expect(terminal).not.toContain('\u001b');
  const markdown = renderAcceptanceReport(report, 'markdown');
  expect(markdown).toContain(
    '- SKIPPED state.deadline_expired (\\[journey\\](https://example.test)&#124;&lt;flow&gt; / story#\\`confirm\\` next): Clock &amp; \\*\\*off\\*\\*  \\[31m',
  );
  for (const text of [
    terminal,
    markdown,
    renderAcceptanceReport(report, 'junit'),
  ]) {
    expect(text).toContain('NOT RUN');
    expect(text).toContain('No changes');
  }
  expect(renderAcceptanceReport(report, 'junit')).toContain(
    'value="No changes &lt;today&gt;"',
  );
});
