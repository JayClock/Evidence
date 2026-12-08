import type {
  JSONReport,
  JSONReportSuite,
  JSONReportTestResult,
} from '@playwright/test/reporter';
import type { StepExecutionResult } from '../index.js';
import type { SuiteFlow } from '@evidence-poc/evidence-acceptance-compiler';
import { testTitle, type RunPlan } from './protocol.js';

function skipped(
  flow: SuiteFlow,
  targetUrl: string,
  skipReason: string,
): StepExecutionResult[] {
  return flow.steps.map((step, index) => ({
    id: `${flow.id}/${index + 1}`,
    flow: flow.id,
    tier: flow.tier,
    name: step.ref,
    method: step.route.method,
    url: `${targetUrl}${step.route.path}`,
    expectedStatus: step.status,
    passed: false,
    skipped: true,
    skipReason,
    durationMs: 0,
    assertions: [],
  }));
}

function attachment(result: JSONReportTestResult | undefined, name: string) {
  const body = result?.attachments.find((item) => item.name === name)?.body;
  return body === undefined
    ? undefined
    : Buffer.from(body, 'base64').toString('utf8');
}

export function mapReport(
  plan: RunPlan,
  report: JSONReport,
): StepExecutionResult[] {
  const results = new Map<string, JSONReportTestResult>();
  const visit = (suite: JSONReportSuite) => {
    for (const spec of suite.specs) {
      const result = spec.tests[0]?.results.at(-1);
      if (result) results.set(spec.title, result);
    }
    suite.suites?.forEach(visit);
  };
  report.suites.forEach(visit);
  const { targetUrl } = plan.http;
  const failures = new Map<number, string>();
  const stageBails = new Set(
    plan.stages.filter(({ bail }) => bail).map(({ tier }) => tier),
  );
  const entries = plan.projection.flows.map((flow, index) => {
    const result = results.get(testTitle(index));
    const source = attachment(result, 'evidence-steps');
    const error = attachment(result, 'evidence-error');
    const steps =
      source === undefined
        ? undefined
        : (JSON.parse(source) as StepExecutionResult[]);
    const failed =
      steps?.some((step) => !step.passed && !step.skipped) ?? false;
    return { flow, result, steps, failed, error };
  });
  // Establish the bail trigger before mapping cancelled siblings. A faster
  // worker can fail after a slower, earlier flow has already started.
  const trigger = entries.find(
    ({ flow, result }) =>
      stageBails.has(flow.tier) && result?.status === 'failed',
  );
  const bailReason =
    trigger && `stage ${trigger.flow.tier} failed: ${trigger.flow.id}`;
  return entries.flatMap(({ flow, result, steps, failed, error }, index) => {
    if (
      steps &&
      error === undefined &&
      (failed || result?.status === 'passed')
    ) {
      if (failed) failures.set(index, flow.id);
      return steps;
    }
    const ancestor = plan.flows[index]?.ancestor;
    const upstream =
      ancestor === undefined ? undefined : failures.get(ancestor);
    const stopped = result?.annotations.find(
      ({ type }) => type === 'skip',
    )?.description;
    if (stopped?.startsWith('upstream failed: ')) {
      failures.set(index, stopped.slice('upstream failed: '.length));
      return skipped(flow, targetUrl, stopped);
    }
    if (
      (!result ||
        result.status === 'skipped' ||
        result.status === 'interrupted') &&
      bailReason
    )
      return skipped(flow, targetUrl, bailReason);
    if (result?.status === 'skipped' && upstream !== undefined) {
      failures.set(index, upstream);
      return skipped(flow, targetUrl, `upstream failed: ${upstream}`);
    }
    failures.set(index, flow.id);
    const [first, ...rest] = skipped(
      flow,
      targetUrl,
      `upstream step failed: ${flow.steps[0]?.ref}`,
    );
    return [
      {
        ...first!,
        skipped: false,
        skipReason: undefined,
        errored: true,
        durationMs: result?.duration ?? 0,
        failureDetails:
          error ??
          result?.error?.message ??
          'Playwright did not report step evidence for this flow',
      },
      ...rest,
    ];
  });
}
