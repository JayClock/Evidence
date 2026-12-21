import { expect, it } from 'vitest';
import { resolveDefaultProducts } from '@evidence/acceptance-compiler';
import {
  requireAcceptanceReportFormats,
  renderAcceptanceReport,
} from './acceptanceReportFormats.js';
import type { AcceptanceReport } from './acceptanceReport.js';

it('rejects a report renderer bound to the wrong implementation', () => {
  const inventory = resolveDefaultProducts('report').map((product) =>
    product.id === 'report.markdown'
      ? { ...product, implementation: { id: 'runtime.missing', version: '1' } }
      : product,
  );
  expect(() => requireAcceptanceReportFormats(inventory)).toThrow(
    'DEFAULT_PRODUCT_REGISTRATION: report.markdown requires runtime.markdownReport@1',
  );
});

it('keeps the terminal renderer as a registered report format', () => {
  const report = {
    passed: true,
    targetUrl: 'http://localhost',
    totalDurationMs: 0,
    suites: [],
  } as AcceptanceReport;
  expect(renderAcceptanceReport(report, 'terminal')).toContain('NOT RUN');
});

it('preserves escaped failure evidence and counts execution separately from skips', () => {
  const failed = {
    id: 'flow/1',
    flow: 'flow',
    tier: 'smoke',
    name: 'flow#sign | <step>\u0000\uffff 🧾',
    method: 'POST',
    url: 'http://localhost/procurements?private=unreported',
    passed: false,
    skipped: false,
    durationMs: 1,
    assertions: [
      {
        path: '$["amount|tax"]',
        expected: '<amount> & *total*',
        actual: undefined,
        passed: false,
      },
      {
        path: 'private passing check',
        expected: 'unreported',
        actual: 'unreported',
        passed: true,
      },
    ],
  } satisfies AcceptanceReport['suites'][number]['steps'][number];
  const empty = { passed: 0, failed: 0, skipped: 0, total: 0 };
  const report: AcceptanceReport = {
    gate: 'dod',
    passed: false,
    pending: true,
    targetUrl: 'http://localhost',
    totalDurationMs: 1,
    suites: [
      {
        suitePath: 'suite & "baseline"',
        targetUrl: 'http://localhost',
        passed: false,
        totalDurationMs: 1,
        selectedFlowCount: 2,
        tiers: {
          smoke: { ...empty, failed: 1, skipped: 1, total: 2 },
          happy: empty,
          derived_negative: empty,
          rule_counterexample: empty,
        },
        steps: [
          failed,
          {
            ...failed,
            id: 'other/1',
            flow: 'other',
            name: 'other#sign',
            skipped: true,
            assertions: [],
          },
        ],
      },
    ],
  };

  const markdown = renderAcceptanceReport(report, 'markdown');
  expect(markdown).toContain('**PENDING');
  expect(markdown).toContain('Executed HTTP steps: 1');
  expect(markdown).toContain('Selected flows: 2');
  expect(markdown).toContain('flow#sign &#124; &lt;step&gt; 🧾');
  expect(markdown).toContain(
    '$\\[&quot;amount&#124;tax&quot;\\] — Expected: &quot;&lt;amount&gt; &amp; \\*total\\*&quot;. Received: undefined',
  );
  expect(markdown).not.toContain('unreported');

  const junit = renderAcceptanceReport(report, 'junit');
  expect(junit).toContain('tests="2" failures="1" skipped="1"');
  expect(junit).toContain('name="evidence.executedSteps" value="1"');
  expect(junit).toContain('name="suite &amp; &quot;baseline&quot;"');
  expect(junit).toContain('name="flow#sign | &lt;step&gt; 🧾"');
  expect(junit).toContain('&lt;amount&gt; &amp; *total*');
  expect(junit).not.toContain('unreported');
});
