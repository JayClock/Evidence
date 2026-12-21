import {
  acceptanceTiers,
  negativeDerivationRules,
} from '@evidence/acceptance-compiler';
import path from 'node:path';
import { checkWorkspacePath, writeWorkspaceFile } from '@evidence/model-io';
import {
  authProfilesEnv,
  BlockedAcceptance,
  MissingAuthProfileError,
  parseAuthProfiles,
  prepareAcceptancePlan,
  validateTargetUrl,
  type AcceptanceRunOptions,
} from '@evidence/acceptance/runner';
import {
  acceptanceInputs,
  AcceptanceInputError,
  type AcceptanceBinding,
} from './acceptanceInputs.js';
import { withWorkspaceLease } from './lease.js';
import type { AcceptanceReport } from './acceptanceReport.js';
import {
  renderAcceptanceReportFiles,
  requireAcceptanceReportFormats,
} from './acceptanceReportFormats.js';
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
    | 'gatePrerequisites'
    | 'requireExplicitTarget'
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
  binding?: AcceptanceBinding;
  writeReports?: boolean;
}
export function acceptWorkspace(root: string, input: AcceptanceInput) {
  const run = async () => {
    const inputs = await acceptanceInputs(
      root,
      input.baselineRoot,
      input.binding,
      input.signal,
    );
    return (await prepareWorkspaceAcceptance(inputs, input)).execute();
  };
  return input.writeReports ? withWorkspaceLease([root], run) : run();
}
export async function prepareWorkspaceAcceptance(
  inputs: Awaited<ReturnType<typeof acceptanceInputs>>,
  input: AcceptanceInput,
) {
  const { gate, asOf, scope, signal } = input;
  signal?.throwIfAborted();
  requireAcceptanceReportFormats();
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
  const { workspace, acceptance, current, baseline } = inputs;
  const target = input.requireExplicitTarget
    ? input.targetUrl
    : (input.targetUrl ?? inputs.configuredTarget);
  if (!input.requireExplicitTarget && target === undefined)
    throw new AcceptanceInputError(
      'ACCEPTANCE_INPUT_MISSING',
      'Pass --target or configure acceptance.targetHost.',
    );
  const targetUrl =
    target === undefined ? undefined : validateTargetUrl(target);
  const timeoutMs = input.timeoutMs ?? acceptance.timeoutMs;
  if (
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs <= 0 ||
    timeoutMs > 2147483647
  )
    throw new AcceptanceInputError(
      'ACCEPTANCE_INPUT_INVALID',
      '--timeout must be a positive integer <= 2147483647 milliseconds',
    );
  if (input.baselineRoot && !gate)
    throw Error('--baseline-workspace requires --gate');
  if (input.allowPending && gate !== 'dod')
    throw Error('--allow-pending is only valid for --gate dod');
  const strictDrift = !(input.allowDrift ?? acceptance.allowDrift);
  const allowPending =
    gate === 'dod' && (input.allowPending ?? acceptance.allowPending);
  const prepare = async () =>
    prepareAcceptancePlan({
      asOf,
      gate,
      gatePrerequisites: input.gatePrerequisites,
      requireExplicitTarget: input.requireExplicitTarget,
      baselineRequired: !!input.baselineRoot,
      scope,
      signal,
      allowPending,
      filter: input.filter,
      tags: input.tags,
      bail: input.bail,
      stubMap: input.stubMap,
      current,
      authProfiles:
        input.authProfiles ?? parseAuthProfiles(process.env[authProfilesEnv]),
      tiers,
      rules,
      suitePath: workspace.acceptance,
      targetUrl,
      timeoutMs,
      baseline,
      strictDrift,
      concurrency: input.concurrency ?? acceptance.concurrency,
      preflight:
        scope || !targetUrl
          ? undefined
          : () => healthProbe(targetUrl, timeoutMs, signal),
    });
  const prepared = await prepare().catch((error: unknown) => {
    signal?.throwIfAborted();
    if (error instanceof BlockedAcceptance) throw error;
    if (error instanceof MissingAuthProfileError)
      throw new AcceptanceInputError('ACCEPTANCE_INPUT_MISSING', error.message);
    // Keep actionable selection and auth diagnostics, never echo parser or validator inputs.
    const detail =
      error instanceof Error &&
      /^(No acceptance |Foreign auth profile|Invalid auth profiles|Cannot load the stub contract|--as-of|--stub-map|Concurrency must)/.test(
        error.message,
      )
        ? error.message
        : undefined;
    throw new AcceptanceInputError('ACCEPTANCE_INPUT_INVALID', detail);
  });
  return { plan: prepared.verificationPlan, execute };

  async function execute() {
    await inputs.verify();
    const suite = await prepared.execute();
    signal?.throwIfAborted();
    const { conclusion, disposition } = suite.validation.data;
    const report = {
      input: {
        version: 1,
        current: current.identity,
        ...(baseline && { baseline: baseline.identity }),
        executedSide:
          gate === 'regression' && baseline ? 'baseline' : 'current',
        selectionDigest: prepared.selectionDigest,
      },
      passed: conclusion === 'passed',
      targetUrl: suite.targetUrl,
      ...(asOf === undefined ? {} : { asOf }),
      totalDurationMs: suite.totalDurationMs,
      suites: [suite] as const,
      ...(gate ? { gate } : {}),
      pending: conclusion === 'failed' && disposition.allowContinue,
    } satisfies AcceptanceReport;
    if (input.writeReports) {
      const files = renderAcceptanceReportFiles(report);
      const directory = workspace.reports;
      const name = gate ?? 'acceptance';
      for (const { extension } of files)
        checkWorkspacePath(
          workspace.root,
          path.join(directory, `${name}.${extension}`),
          'file',
        );
      await Promise.all(
        files.map(({ extension, content }) =>
          writeWorkspaceFile(
            workspace.root,
            path.join(directory, `${name}.${extension}`),
            content,
          ),
        ),
      );
    }
    return report;
  }
}
