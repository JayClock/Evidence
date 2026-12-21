import {
  acceptanceSource,
  reportPlanDigest,
  summarizeTiers,
  type AcceptanceReport,
} from './acceptanceReport.js';
const xml = (value: unknown): string =>
  Array.from(String(value ?? ''))
    .filter((char) => {
      const code = char.codePointAt(0)!;
      return (
        code === 9 ||
        code === 10 ||
        code === 13 ||
        (code >= 32 && code <= 0xd7ff) ||
        (code >= 0xe000 && code <= 0xfffd) ||
        code >= 0x10000
      );
    })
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
  const executed = steps.filter((step) => !step.skipped).length;
  return [
    `## Evidence ${report.gate ?? 'acceptance'} gate`,
    '',
    `Input: ${md(acceptanceSource(report))}`,
    ...(report.input
      ? [
          `Executed side: ${mdInline(report.input.executedSide)}`,
          `Selection digest: ${mdInline(report.input.selectionDigest)}`,
        ]
      : []),
    ...(planDigest ? [`Plan: ${md(planDigest)}`] : []),
    ...(report.suites[0]?.validation
      ? [`Verification: ${report.suites[0].validation.data.conclusion}`]
      : []),
    `**${!steps.length ? 'NOT RUN' : report.passed ? 'PASSED' : report.pending ? 'PENDING — WIP, not release-ready' : 'FAILED'}** — ${passed}/${steps.length} HTTP steps passed`,
    '',
    `- Executed HTTP steps: ${executed}`,
    ...report.suites.flatMap((suite, index) => {
      const scope = report.suites.length > 1 ? ` (suite ${index + 1})` : '';
      const coverage = suite.validation?.data.coverage;
      return [
        ...(suite.selectedFlowCount === undefined
          ? []
          : [`- Selected flows${scope}: ${suite.selectedFlowCount}`]),
        ...(coverage
          ? [`- Executed obligations${scope}: ${coverage.executed}`]
          : []),
        ...Object.entries(suite.origins ?? {}).map(
          ([origin, { passed, total }]) =>
            `- ${mdInline(origin)} flows${scope}: ${passed}/${total} passed`,
        ),
      ];
    }),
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
        `| ${step.tier} | ${mdInline(step.flow)} / ${mdInline(step.name)} | ${step.passed ? 'PASS' : step.skipped ? `SKIPPED${step.skipReason ? ` (${mdInline(step.skipReason)})` : ''}` : report.pending ? 'PENDING' : 'FAIL'} | ${mdInline(step.method)} ${step.status ?? '-'} | ${(step.driftIssues ?? []).map((issue) => mdInline(`${issue.type} ${issue.path}: ${issue.message}`)).join('<br>')} |`,
    ),
    '',
    ...steps
      .filter((step) => !step.passed && !step.skipped)
      .flatMap((step) => [
        `- [ ] ${mdInline(step.flow)} / ${mdInline(step.name)}${step.failureDetails ? `: ${mdInline(step.failureDetails)}` : ''}`,
        ...step.assertions
          .filter((check) => !check.passed)
          .map(({ path, expected, actual }) => {
            const expectedValue = mdInline(
              JSON.stringify(expected) ?? 'undefined',
            );
            const actualValue = mdInline(JSON.stringify(actual) ?? 'undefined');
            return `  - ${mdInline(path)} — Expected: ${expectedValue}. Received: ${actualValue}`;
          }),
      ]),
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
  `<property name="evidence.${xml(name)}" value="${xml(value)}"/>`;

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
        const properties = [
          property('input', acceptanceSource(report)),
          property('executedSteps', String(suite.steps.length - skipped)),
        ];
        if (report.input)
          properties.push(
            property('executedSide', report.input.executedSide),
            property('selectionDigest', report.input.selectionDigest),
          );
        if (planDigest) properties.push(property('planDigest', planDigest));
        if (suite.selectedFlowCount !== undefined)
          properties.push(
            property('selectedFlowCount', String(suite.selectedFlowCount)),
          );
        if (suite.validation) {
          const { conclusion, coverage } = suite.validation.data;
          properties.push(
            property('verificationConclusion', conclusion),
            property('executedObligations', String(coverage.executed)),
          );
        }
        for (const [origin, { passed, total }] of Object.entries(
          suite.origins ?? {},
        ))
          properties.push(
            property(`origins.${origin}.passed`, String(passed)),
            property(`origins.${origin}.total`, String(total)),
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
