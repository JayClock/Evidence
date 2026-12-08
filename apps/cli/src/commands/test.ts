import path from 'node:path';
import {
  openWorkspace,
  readRegularFile,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  checkWorkspacePath,
  writeWorkspaceFile,
} from '@evidence/model-io';
import {
  runAcceptanceSuite,
  parseAuthProfiles,
  type AcceptanceGate,
  validateAsOf,
  validateTargetUrl,
} from '@evidence/acceptance/runner';
import {
  acceptanceTiers,
  negativeDerivationRules,
} from '@evidence/acceptance-compiler';
import { compileWorkspaceAcceptanceBaseline } from '@evidence/delivery-pipeline';
import { getWorkspace, loadModel } from '../model.js';
import { markdownReport, junitReport } from '../ui/markdownReporter.js';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';
import {
  trafficLightReport,
  type AcceptanceReport,
} from '../ui/trafficLightReporter.js';

function readCredentialFile(file: string): string {
  const bytes = readRegularFile(file);
  if (!bytes) throw new Error('--auth-profiles file not found');
  return bytes.toString('utf8');
}

async function healthProbe(target: string, timeoutMs: number): Promise<void> {
  try {
    // Any HTTP response (including 404/405) proves reachability. Never require a
    // private health endpoint, follow redirects, or mutate state with a POST.
    const response = await fetch(target, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    });
    await response.body?.cancel();
  } catch (error) {
    throw new Error(
      `Target ${target} is unreachable. Ensure your backend service is running.\n${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export async function testCommand(
  values: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const gate = stringOption(values.gate);
  if (gate !== undefined && gate !== 'regression' && gate !== 'dod')
    throw new Error('--gate must be regression or dod');
  if (values.allowPending && gate !== 'dod')
    throw new Error('--allow-pending is only valid for --gate dod');
  const tiers = (values.tier as string[] | undefined)?.map((value) => {
    const tier = acceptanceTiers.find((tier) => tier === value);
    if (!tier)
      throw new Error(`--tier must be one of: ${acceptanceTiers.join(', ')}`);
    return tier;
  });
  const rules = (values.rule as string[] | undefined)?.map((value) => {
    const rule = negativeDerivationRules.find((rule) => rule === value);
    if (!rule)
      throw new Error(
        `--rule must be one of: ${negativeDerivationRules.join(', ')}`,
      );
    return rule;
  });
  const baselinePath = stringOption(values.baselineWorkspace);
  if (baselinePath && !gate)
    throw new Error('--baseline-workspace requires --gate');
  const format = stringOption(values.report);
  if (format && !['markdown', 'junit'].includes(format))
    throw new Error('--report must be markdown or junit');
  if (format && values.json)
    throw new Error('--report and --json are mutually exclusive');
  const target = stringOption(values.target);
  const clock = stringOption(values.asOf);
  const asOf = clock === undefined ? undefined : validateAsOf(clock);
  const workspace = getWorkspace(context, values);
  const { acceptance } = resolveWorkspaceConfig(
    readWorkspaceConfig(workspace.root),
  );
  const targetUrl = validateTargetUrl(target ?? acceptance.targetHost);
  const profiles = stringOption(values.authProfiles);
  const authProfiles =
    profiles === undefined
      ? undefined
      : parseAuthProfiles(
          profiles.trimStart().startsWith('{')
            ? profiles
            : readCredentialFile(path.resolve(context.cwd, profiles)),
        );
  const timeout = stringOption(values.timeout);
  const timeoutMs =
    timeout === undefined ? acceptance.timeoutMs : Number(timeout);
  if (
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs <= 0 ||
    timeoutMs > 2147483647
  )
    throw new Error(
      '--timeout must be a positive integer <= 2147483647 milliseconds',
    );
  const scope = stringOption(values.scope);
  const stubMapInput = stringOption(values.stubMap);
  function readStubMap(file: string): string {
    const absolute = path.resolve(context.cwd, file);
    const bytes = readRegularFile(absolute);
    if (!bytes) throw new Error(`Stub map not found: ${absolute}`);
    return bytes.toString('utf8');
  }
  const stubMap: unknown =
    stubMapInput === undefined
      ? undefined
      : JSON.parse(
          stubMapInput.trimStart().startsWith('{')
            ? stubMapInput
            : readStubMap(stubMapInput),
        );
  if (
    stubMap !== undefined &&
    (!stubMap ||
      typeof stubMap !== 'object' ||
      Array.isArray(stubMap) ||
      Object.values(stubMap).some((url) => typeof url !== 'string'))
  )
    throw new Error(
      '--stub-map must be a JSON object mapping business context IDs to HTTP URLs',
    );
  const baselineWorkspace =
    baselinePath && openWorkspace(path.resolve(context.cwd, baselinePath));
  const strictDrift = !(values.allowDrift ?? acceptance.allowDrift);
  const allowPending =
    gate === 'dod' &&
    (typeof values.allowPending === 'boolean'
      ? values.allowPending
      : acceptance.allowPending);
  const parallel = stringOption(values.concurrency);
  const suitePath = workspace.acceptance;
  checkWorkspacePath(workspace.root, suitePath, 'directory');
  const baseline = baselineWorkspace
    ? await compileWorkspaceAcceptanceBaseline(
        baselineWorkspace,
        await loadModel(baselineWorkspace.model),
      )
    : undefined;
  const suite = await runAcceptanceSuite({
    suitePath,
    workspaceRoot: workspace.root,
    ...(baselineWorkspace && { baselineWorkspaceRoot: baselineWorkspace.root }),
    targetUrl,
    authProfiles,
    ...(!scope && { preflight: () => healthProbe(targetUrl, timeoutMs) }),
    ...(asOf === undefined ? {} : { asOf }),
    timeoutMs,
    ...(gate ? { gate: gate as AcceptanceGate } : {}),
    ...(baseline === undefined ? {} : { baseline }),
    ...(values.filter === undefined
      ? {}
      : { filter: stringOption(values.filter)! }),
    ...(values.tag === undefined ? {} : { tags: values.tag as string[] }),
    tiers,
    rules,
    bail: typeof values.bail === 'boolean' ? values.bail : undefined,
    concurrency:
      parallel === undefined ? acceptance.concurrency : Number(parallel),
    ...(scope && { scope }),
    ...(stubMap && { stubMap: stubMap as Record<string, string> }),
    strictDrift,
  });
  const report: AcceptanceReport = {
    passed: suite.passed,
    targetUrl,
    ...(asOf === undefined ? {} : { asOf }),
    totalDurationMs: suite.totalDurationMs,
    suites: [suite],
    ...(gate ? { gate: gate as AcceptanceGate } : {}),
    pending:
      allowPending &&
      !suite.passed &&
      !suite.steps.some(
        (step) => step.errored || (strictDrift && step.driftIssues?.length),
      ),
  };
  if (values.writeReports) {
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
  context.stdout(
    values.json
      ? JSON.stringify(report, null, 2)
      : format === 'markdown'
        ? markdownReport(report)
        : format === 'junit'
          ? junitReport(report)
          : trafficLightReport(report, {
              color: context.color,
              verbose: values.verbose === true,
            }),
  );
  return report.passed || report.pending ? 0 : 1;
}
