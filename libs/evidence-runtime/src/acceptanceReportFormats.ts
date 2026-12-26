import {
  requireDefaultProduct,
  resolveDefaultProducts,
} from '@evidence/acceptance-compiler/products';
import type { AcceptanceReport } from './acceptanceReport.js';
import { acceptanceEvidence, withReportDigest } from './reportJson.js';
import { junitReport, markdownReport } from './markdownReporter.js';
import {
  trafficLightReport,
  type TerminalReportOptions,
} from './trafficLightReporter.js';

const terminalDefaults = { color: false, verbose: false };
const formats = {
  json: {
    implementation: 'runtime.acceptanceReportJson',
    extension: 'json',
    render: (
      report: AcceptanceReport,
      options: TerminalReportOptions & { pretty?: boolean },
    ) =>
      JSON.stringify(
        withReportDigest(report),
        null,
        options.pretty ? 2 : undefined,
      ),
  },
  markdown: {
    implementation: 'runtime.markdownReport',
    extension: 'md',
    render: markdownReport,
  },
  junit: {
    implementation: 'runtime.junitReport',
    extension: 'xml',
    render: junitReport,
  },
  terminal: {
    implementation: 'runtime.trafficLightReport',
    extension: undefined,
    render: trafficLightReport,
  },
};
export type AcceptanceReportFormat = keyof typeof formats;

const products = resolveDefaultProducts('report');

export function requireAcceptanceReportFormats(
  inventory: typeof products = products,
) {
  for (const [format, { implementation, render }] of Object.entries(formats)) {
    const id = `report.${format}`;
    const product = requireDefaultProduct(
      'report',
      id,
      implementation,
      inventory,
    );
    if (
      product.format !== format ||
      product.applicability !== 'acceptance-result' ||
      typeof render !== 'function'
    )
      throw new Error(
        `DEFAULT_PRODUCT_REGISTRATION: ${id} has a mismatched report format`,
      );
  }
  if (
    inventory.filter(
      ({ applicability }) => applicability === 'acceptance-result',
    ).length !== Object.keys(formats).length
  )
    throw new Error(
      'DEFAULT_PRODUCT_REGISTRATION: unexpected current report renderer',
    );
  return formats;
}

export function renderAcceptanceReport(
  report: AcceptanceReport,
  format: AcceptanceReportFormat,
  options: TerminalReportOptions = terminalDefaults,
) {
  return requireAcceptanceReportFormats()[format].render(
    acceptanceEvidence(report, true),
    options,
  );
}

export function renderAcceptanceReportFiles(report: AcceptanceReport) {
  const options = { ...terminalDefaults, pretty: true };
  const evidence = acceptanceEvidence(report, true);
  return Object.values(requireAcceptanceReportFormats()).flatMap(
    ({ extension, render }) =>
      extension
        ? [{ extension, content: render(evidence, options) + '\n' }]
        : [],
  );
}
