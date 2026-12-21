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
