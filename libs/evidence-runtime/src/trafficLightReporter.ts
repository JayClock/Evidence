import {
  acceptanceSource,
  summarizeTiers,
  type AcceptanceReport,
} from './acceptanceReport.js';
import type { StepExecutionResult } from '@evidence/acceptance/runner';
const display = (value: unknown): string =>
  JSON.stringify(value) ?? 'undefined';
const terminalText = (value: string): string =>
  value.replace(
    /[\p{Cc}\u2028\u2029]/gu,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );

export interface TerminalReportOptions {
  color: boolean;
  verbose: boolean;
}

export function trafficLightReport(
  report: AcceptanceReport,
  options: TerminalReportOptions,
): string {
  const paint = (code: number, value: string) =>
    options.color ? `\u001b[${code}m${value}\u001b[0m` : value;
  const lines = [
    'Evidence Acceptance Test Runner',
    `Target: ${report.targetUrl}`,
    `Input: ${acceptanceSource(report)}`,
    ...(report.gate
      ? [
          `Gate: ${report.gate} (${report.pending ? 'WIP; not release-ready' : 'strict'})`,
        ]
      : []),
    ...(report.asOf
      ? [
          `Logical Clock: ${report.asOf} (request override; compiled assertions unchanged)`,
        ]
      : []),
  ];
  const all: StepExecutionResult[] = [];
  for (const suite of report.suites) {
    lines.push(`Suite: ${suite.suitePath}`);
    if (suite.emptyReason) lines.push(`  ${suite.emptyReason}`);
    for (const {
      rule,
      sourceFlowId,
      sourceStepRef,
      reason,
    } of suite.skippedDerivations ?? [])
      lines.push(
        `  SKIPPED ${rule} (${terminalText(sourceFlowId)} / ${terminalText(sourceStepRef)}): ${terminalText(reason)}`,
      );
    const flows = new Map<string, StepExecutionResult[]>();
    for (const step of suite.steps) {
      all.push(step);
      const steps = flows.get(step.flow) ?? [];
      steps.push(step);
      flows.set(step.flow, steps);
    }
    let previousTier: StepExecutionResult['tier'] | undefined;
    for (const [flow, steps] of flows) {
      const { tier } = steps[0]!;
      if (tier !== previousTier) {
        lines.push(`  Tier: ${tier}`);
        previousTier = tier;
      }
      lines.push(`  Flow: ${flow}`);
      for (const step of steps) {
        const symbol = step.skipped
          ? paint(33, '↳')
          : step.passed
            ? paint(32, '✓')
            : paint(31, '✗');
        lines.push(
          `    ${symbol} [${step.method || 'HTTP'} ${step.status ?? '-'}] ${step.url || step.name} (${step.durationMs}ms)${step.skipped ? ` SKIPPED${step.skipReason ? ` (${step.skipReason})` : ''}` : ''}`,
        );
        for (const issue of step.driftIssues ?? [])
          lines.push(
            paint(
              33,
              `        ↳ DRIFT: ${issue.type} ${issue.path || '/'}: ${issue.message}`,
            ),
          );
        if (!step.passed && !step.skipped && report.pending)
          lines.push(paint(33, '        [PENDING (DoD)]'));
        if (step.failureDetails) lines.push(`        ${step.failureDetails}`);
        for (const check of step.assertions) {
          if (check.passed && !options.verbose) continue;
          lines.push(
            `        ↳ Assert: ${check.path} == ${display(check.expected)} [${check.passed ? 'OK' : 'FAILED'}]`,
          );
          if (!check.passed)
            lines.push(
              `            Expected: ${display(check.expected)}`,
              `            Received: ${display(check.actual)}`,
            );
        }
      }
    }
  }
  const passed = all.filter((step) => step.passed).length;
  const skipped = all.filter((step) => step.skipped).length;
  lines.push(
    '',
    'Test Summary:',
    `  Status:   ${!all.length ? 'NOT RUN' : report.passed ? paint(32, 'PASSED (Green)') : report.pending ? paint(33, 'PENDING (DoD WIP; not passed)') : paint(31, 'FAILED (Red)')}`,
    ...(report.gate === 'dod' && all.length
      ? [
          `  Completion: ${Math.floor((100 * passed) / all.length)}% (${passed}/${all.length} steps passed)`,
        ]
      : []),
    ...summarizeTiers(report).map(
      ({ tier, passed, failed, skipped, total }) =>
        `  ${tier}: ${passed} passed, ${failed} failed, ${skipped} skipped, ${total} flows`,
    ),
    `  Steps:    ${passed} passed, ${all.length - passed - skipped} failed, ${skipped} skipped, ${all.length} total`,
    `  Duration: ${report.totalDurationMs}ms`,
  );
  return lines.join('\n');
}
