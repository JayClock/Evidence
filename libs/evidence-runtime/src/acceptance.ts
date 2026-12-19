import {
  acceptanceTiers,
  negativeDerivationRules,
} from '@evidence/acceptance-compiler';
import path from 'node:path';
import {
  openWorkspace,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  checkWorkspacePath,
  writeWorkspaceFile,
} from '@evidence/model-io';
import {
  runAcceptanceSuite,
  validateTargetUrl,
  type AcceptanceRunOptions,
} from '@evidence/acceptance/runner';
import { compileWorkspaceAcceptanceBaseline } from '@evidence/delivery-pipeline';
import { readCommandModel } from './queries.js';
import { withWorkspaceLease } from './lease.js';
import type { AcceptanceReport } from './acceptanceReport.js';
import { markdownReport, junitReport } from './markdownReporter.js';
async function healthProbe(
  target: string,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<void> {
  try {
    // Any HTTP response (including 404/405) proves reachability. Never require a
    // private health endpoint, follow redirects, or mutate state with a POST.
    const response = await fetch(target, {
      method: 'HEAD',
      redirect: 'manual',
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
        : AbortSignal.timeout(timeoutMs),
    });
    await response.body?.cancel();
  } catch (error) {
    signal?.throwIfAborted();
    throw new Error(
      `Target ${target} is unreachable. Ensure your backend service is running.\n${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export interface AcceptanceInput
  extends Pick<
    AcceptanceRunOptions,
    | 'targetUrl'
    | 'authProfiles'
    | 'asOf'
    | 'timeoutMs'
    | 'gate'
    | 'filter'
    | 'tags'
    | 'bail'
    | 'concurrency'
    | 'scope'
    | 'stubMap'
    | 'signal'
  > {
  tiers?: readonly string[];
  rules?: readonly string[];
  baselineRoot?: string;
  allowPending?: boolean;
  allowDrift?: boolean;
  writeReports?: boolean;
}
export function acceptWorkspace(root: string, input: AcceptanceInput) {
  const run = () => runWorkspaceAcceptance(root, input);
  return input.writeReports ? withWorkspaceLease([root], run) : run();
}
async function runWorkspaceAcceptance(root: string, input: AcceptanceInput) {
  const { gate, asOf, scope, signal } = input;
  signal?.throwIfAborted();
  const tiers = input.tiers?.map((value) => {
    const tier = acceptanceTiers.find((tier) => tier === value);
    if (!tier)
      throw new Error(`--tier must be one of: ${acceptanceTiers.join(', ')}`);
    return tier;
  });
  const rules = input.rules?.map((value) => {
    const rule = negativeDerivationRules.find((rule) => rule === value);
    if (!rule)
      throw new Error(
        `--rule must be one of: ${negativeDerivationRules.join(', ')}`,
      );
    return rule;
  });
  const workspace = openWorkspace(root);
  const { acceptance } = resolveWorkspaceConfig(
    readWorkspaceConfig(workspace.root),
  );
  const targetUrl = validateTargetUrl(input.targetUrl ?? acceptance.targetHost);
  const timeoutMs = input.timeoutMs ?? acceptance.timeoutMs;
  if (
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs <= 0 ||
    timeoutMs > 2147483647
  )
    throw Error(
      '--timeout must be a positive integer <= 2147483647 milliseconds',
    );
  if (input.baselineRoot && !gate)
    throw Error('--baseline-workspace requires --gate');
  if (input.allowPending && gate !== 'dod')
    throw Error('--allow-pending is only valid for --gate dod');
  const strictDrift = !(input.allowDrift ?? acceptance.allowDrift);
  const allowPending =
    gate === 'dod' && (input.allowPending ?? acceptance.allowPending);
  const baselineWorkspace = input.baselineRoot
    ? openWorkspace(input.baselineRoot)
    : undefined;
  const suitePath = workspace.acceptance;
  checkWorkspacePath(workspace.root, suitePath, 'directory');
  const baseline = baselineWorkspace
    ? await compileWorkspaceAcceptanceBaseline(
        resolveWorkspaceConfig(readWorkspaceConfig(baselineWorkspace.root)),
        await readCommandModel(baselineWorkspace.root),
      )
    : undefined;
  const suite = await runAcceptanceSuite({
    ...input,
    tiers,
    rules,
    suitePath,
    workspaceRoot: workspace.root,
    baselineWorkspaceRoot: baselineWorkspace?.root,
    targetUrl,
    timeoutMs,
    baseline,
    strictDrift,
    concurrency: input.concurrency ?? acceptance.concurrency,
    preflight: scope
      ? undefined
      : () => healthProbe(targetUrl, timeoutMs, signal),
  });
  signal?.throwIfAborted();
  const report: AcceptanceReport = {
    passed: suite.passed,
    targetUrl,
    ...(asOf === undefined ? {} : { asOf }),
    totalDurationMs: suite.totalDurationMs,
    suites: [suite],
    ...(gate ? { gate } : {}),
    pending:
      allowPending &&
      !suite.passed &&
      !suite.steps.some(
        (step) => step.errored || (strictDrift && step.driftIssues?.length),
      ),
  };
  if (input.writeReports) {
    const directory = workspace.reports;
    const name = gate ?? 'acceptance';
    for (const extension of ['json', 'md', 'xml'])
      checkWorkspacePath(
        workspace.root,
        path.join(directory, `${name}.${extension}`),
        'file',
      );
    await Promise.all([
      writeWorkspaceFile(
        workspace.root,
        path.join(directory, `${name}.json`),
        JSON.stringify(report, null, 2) + '\n',
      ),
      writeWorkspaceFile(
        workspace.root,
        path.join(directory, `${name}.md`),
        markdownReport(report) + '\n',
      ),
      writeWorkspaceFile(
        workspace.root,
        path.join(directory, `${name}.xml`),
        junitReport(report) + '\n',
      ),
    ]);
  }
  return report;
}
