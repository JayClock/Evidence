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
    ...(report.suites[0]?.validation
      ? [`Verification: ${report.suites[0].validation.data.conclusion}`]
      : []),
    `**${!steps.length ? 'NOT RUN' : report.passed ? 'PASSED' : report.pending ? 'PENDING — WIP, not release-ready' : 'FAILED'}** — ${passed}/${steps.length} HTTP steps passed`,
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
  const suites = report.suites.map((suite) => {
    const verification = suite.validation?.data;
    const failures = suite.steps.filter(
      (step) => !step.passed && !step.skipped,
    ).length;
    // An advisory HTTP assertion can still fail a required verification obligation.
    const verificationFailure =
      verification &&
      verification.conclusion !== 'passed' &&
      (!verification.disposition.allowContinue || report.pending) &&
      failures === 0
        ? `<testcase classname="evidence.verification" name="Verification"><failure message="${xml(verification.conclusion)}">${xml(verification.disposition.reason)}</failure></testcase>`
        : '';
    return {
      suite,
      verificationFailure,
      tests: suite.steps.length + Number(!!verificationFailure),
      failures: failures + Number(!!verificationFailure),
      skipped: suite.steps.filter((step) => step.skipped).length,
    };
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<testsuites tests="${suites.reduce((sum, suite) => sum + suite.tests, 0)}" failures="${suites.reduce((sum, suite) => sum + suite.failures, 0)}" skipped="${suites.reduce((sum, suite) => sum + suite.skipped, 0)}" time="${report.totalDurationMs / 1000}">`,
    ...suites.map(
      ({ suite, verificationFailure, tests, failures, skipped }) => {
        const properties = [property('input', acceptanceSource(report))];
        if (planDigest) properties.push(property('planDigest', planDigest));
        if (suite.validation)
          properties.push(
            property(
              'verificationConclusion',
              suite.validation.data.conclusion,
            ),
          );
        if (!suite.steps.length) properties.push(property('status', 'NOT RUN'));
        if (suite.emptyReason)
          properties.push(property('emptyReason', suite.emptyReason));
        return `<testsuite name="${xml(suite.suitePath)}" tests="${tests}" failures="${failures}" skipped="${skipped}"><properties>${properties.join('')}</properties>${verificationFailure}${suite.steps
          .map((step) => {
            const details = JSON.stringify({
              assertions: step.assertions.filter((check) => !check.passed),
              drift: step.driftIssues,
              error: step.failureDetails,
            });
            return `<testcase classname="${xml(step.flow)}" name="${xml(step.name)}" time="${step.durationMs / 1000}">${step.skipped ? (step.skipReason ? `<skipped message="${xml(step.skipReason)}"/>` : '<skipped/>') : step.passed ? '' : `<failure message="Acceptance failed">${xml(details)}</failure>`}${step.driftIssues?.length ? `<system-out>${xml(JSON.stringify(step.driftIssues))}</system-out>` : ''}</testcase>`;
          })
          .join('')}</testsuite>`;
      },
    ),
    '</testsuites>',
  ].join('\n');
}
