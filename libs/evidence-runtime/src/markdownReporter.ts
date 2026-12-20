import {
  acceptanceSource,
  reportPlanDigest,
  summarizeTiers,
  type AcceptanceReport,
} from './acceptanceReport.js';
const xml = (value: unknown): string =>
  Array.from(String(value ?? ''))
    .filter(
      (char) => char.charCodeAt(0) >= 32 || ['\t', '\n', '\r'].includes(char),
    )
    .join('')
    .replace(
      /[<>&"']/g,
      (char) =>
        ({
          '<': '&lt;',
          '>': '&gt;',
          '&': '&amp;',
          '"': '&quot;',
          "'": '&apos;',
        })[char]!,
    );
const md = (value: unknown): string =>
  xml(value)
    .replace(/\|/g, '&#124;')
    .replace(/[\r\n]/g, ' ');
const mdInline = (value: string): string =>
  md(value).replace(/[\\`*_[\]~]/g, '\\$&');

export function markdownReport(report: AcceptanceReport): string {
  const planDigest = reportPlanDigest(report);
  const steps = report.suites.flatMap((suite) => suite.steps);
  const passed = steps.filter((step) => step.passed).length;
  return [
    `## Evidence ${report.gate ?? 'acceptance'} gate`,
    `Input: ${md(acceptanceSource(report))}`,
    ...(planDigest ? [`Plan: ${md(planDigest)}`] : []),
    `**${!steps.length ? 'NOT RUN' : report.passed ? 'PASSED' : report.pending ? 'PENDING — WIP, not release-ready' : 'FAILED'}** — ${passed}/${steps.length} steps passed`,
    '',
    '| Tier | Passed flows | Failed flows | Skipped flows | Total flows |',
    '| --- | --- | --- | --- | --- |',
    ...summarizeTiers(report).map(
      ({ tier, passed, failed, skipped, total }) =>
        `| ${tier} | ${passed} | ${failed} | ${skipped} | ${total} |`,
    ),
    '',
    '| Tier | Flow / Step | Result | HTTP | Drift |',
    '| --- | --- | --- | --- | --- |',
    ...steps.map(
      (step) =>
        `| ${step.tier} | ${md(step.flow)} / ${md(step.name)} | ${step.passed ? 'PASS' : step.skipped ? `SKIPPED${step.skipReason ? ` (${md(step.skipReason)})` : ''}` : report.pending ? 'PENDING' : 'FAIL'} | ${md(step.method)} ${step.status ?? '-'} | ${(step.driftIssues ?? []).map((issue) => md(`${issue.type} ${issue.path}: ${issue.message}`)).join('<br>')} |`,
    ),
    '',
    ...steps
      .filter((step) => !step.passed && !step.skipped)
      .map(
        (step) =>
          `- [ ] ${md(step.flow)} / ${md(step.name)}${step.failureDetails ? `: ${md(step.failureDetails)}` : ''}`,
      ),
    ...report.suites.flatMap((suite) => [
      ...(suite.emptyReason ? [md(suite.emptyReason)] : []),
      ...(suite.skippedDerivations ?? []).map(
        ({ rule, sourceFlowId, sourceStepRef, reason }) =>
          `- SKIPPED ${md(rule)} (${mdInline(sourceFlowId)} / ${mdInline(sourceStepRef)}): ${mdInline(reason)}`,
      ),
    ]),
  ].join('\n');
}

const property = (name: string, value: string) =>
  `<property name="evidence.${name}" value="${xml(value)}"/>`;

/** JUnit retains failures even when an explicit WIP policy permits exit zero. */
export function junitReport(report: AcceptanceReport): string {
  const planDigest = reportPlanDigest(report);
  const steps = report.suites.flatMap((suite) => suite.steps);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<testsuites tests="${steps.length}" failures="${steps.filter((step) => !step.passed && !step.skipped).length}" skipped="${steps.filter((step) => step.skipped).length}" time="${report.totalDurationMs / 1000}">`,
    ...report.suites.map((suite) => {
      const properties = [property('input', acceptanceSource(report))];
      if (planDigest) properties.push(property('planDigest', planDigest));
      if (!suite.steps.length) properties.push(property('status', 'NOT RUN'));
      if (suite.emptyReason)
        properties.push(property('emptyReason', suite.emptyReason));
      return `<testsuite name="${xml(suite.suitePath)}" tests="${suite.steps.length}" failures="${suite.steps.filter((step) => !step.passed && !step.skipped).length}" skipped="${suite.steps.filter((step) => step.skipped).length}"><properties>${properties.join('')}</properties>${suite.steps
        .map((step) => {
          const details = JSON.stringify({
            assertions: step.assertions.filter((check) => !check.passed),
            drift: step.driftIssues,
            error: step.failureDetails,
          });
          return `<testcase classname="${xml(step.flow)}" name="${xml(step.name)}" time="${step.durationMs / 1000}">${step.skipped ? (step.skipReason ? `<skipped message="${xml(step.skipReason)}"/>` : '<skipped/>') : step.passed ? '' : `<failure message="Acceptance failed">${xml(details)}</failure>`}${step.driftIssues?.length ? `<system-out>${xml(JSON.stringify(step.driftIssues))}</system-out>` : ''}</testcase>`;
        })
        .join('')}</testsuite>`;
    }),
    '</testsuites>',
  ].join('\n');
}
