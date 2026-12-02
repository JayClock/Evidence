import path from 'node:path';
import { readAcceptanceSuite } from '../renderer/acceptanceSuite.js';
import {
  selectAcceptanceFlows,
  type SuiteSelection,
} from './suiteSelection.js';
import type { DriftIssue } from './driftInspector.js';
import { runHttpFlows, sliceFlow } from './httpRunner.js';
import { loadStubContracts } from './contractStubs.js';
import { webUrl } from './httpNavigation.js';
export type { AcceptanceGate } from './suiteSelection.js';
export type { DriftIssue } from './driftInspector.js';

export interface AcceptanceRunOptions extends SuiteSelection {
  readonly strictDrift?: boolean;
  /** Directory containing the generated acceptance manifest. */
  readonly suitePath: string;
  readonly targetUrl: string;
  /** Overrides request clocks only; compiled business assertions remain unchanged. */
  readonly asOf?: string;
  readonly timeoutMs?: number;
  readonly concurrency?: number;
  readonly scope?: string;
  readonly stubMap?: Readonly<Record<string, string>>;
  readonly workspaceRoot?: string;
  readonly baselineWorkspaceRoot?: string;
  /** Optional preflight called only after validation and non-empty selection. */
  readonly preflight?: () => Promise<void>;
}
export interface AssertionResult {
  readonly path: string;
  readonly expected: unknown;
  readonly actual: unknown;
  readonly passed: boolean;
}
export interface StepExecutionResult {
  readonly id: string;
  readonly flow: string;
  readonly name: string;
  readonly method: string;
  readonly url: string;
  readonly status?: number;
  readonly expectedStatus?: unknown;
  readonly passed: boolean;
  readonly skipped: boolean;
  readonly errored?: boolean;
  readonly durationMs: number;
  readonly assertions: readonly AssertionResult[];
  readonly failureDetails?: string;
  readonly driftIssues?: readonly DriftIssue[];
}
export interface AcceptanceRunReport {
  readonly suitePath: string;
  readonly targetUrl: string;
  readonly passed: boolean;
  readonly totalDurationMs: number;
  readonly steps: readonly StepExecutionResult[];
  readonly gate?: 'regression' | 'dod';
  readonly selectedFlowCount?: number;
  readonly emptyReason?: string;
}

export function validateTargetUrl(value: string): string {
  const url = webUrl(value);
  if (url.search)
    throw new Error(
      'Target must be an HTTP(S) URL without credentials, query or fragment',
    );
  return url.href.replace(/\/$/, '');
}

/** Strict UTC RFC3339, rejecting normalized dates such as February 30. */
export function validateAsOf(value: string): string {
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().replace('.000Z', 'Z') !==
      value.replace('.000Z', 'Z')
  )
    throw new Error(
      '--as-of must be a valid UTC timestamp, e.g. 2026-03-31T10:00:00Z',
    );
  return value;
}

/** Select flows and run their HTTP steps in memory. */
export async function runAcceptanceSuite(
  options: AcceptanceRunOptions,
): Promise<AcceptanceRunReport> {
  const targetUrl = validateTargetUrl(options.targetUrl);
  const asOf =
    options.asOf === undefined ? undefined : validateAsOf(options.asOf);
  const timeoutMs = options.timeoutMs ?? 5000;
  if (
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs <= 0 ||
    timeoutMs > 2147483647
  )
    throw new Error('timeoutMs must be a positive integer <= 2147483647');
  const concurrency = options.concurrency ?? 4;
  if (!Number.isSafeInteger(concurrency) || concurrency <= 0)
    throw new Error('Concurrency must be a positive integer');
  const { scope } = options;
  if (options.stubMap && !scope) throw new Error('--stub-map requires --scope');
  const stubMap = new Map(
    Object.entries(options.stubMap ?? {}).map(([id, url]) => [
      id,
      validateTargetUrl(url),
    ]),
  );
  const suitePath = path.resolve(options.suitePath);
  const current = await readAcceptanceSuite(suitePath);
  const relevant = (projection: typeof current) => ({
    ...projection,
    flows: projection.flows.filter((flow) =>
      flow.steps.some((step) => step.contextRef === scope),
    ),
  });
  if (
    scope &&
    !relevant(
      options.gate === 'regression' && options.baseline
        ? options.baseline
        : current,
    ).flows.length
  )
    throw new Error(`No acceptance steps for context '${scope}'`);
  const slice = (projection: typeof current) => ({
    ...relevant(projection),
    flows: relevant(projection).flows.map((flow) => sliceFlow(flow, scope!)),
  });
  const projection = scope
    ? selectAcceptanceFlows(slice(current), {
        ...options,
        ...(options.baseline && { baseline: slice(options.baseline) }),
      })
    : selectAcceptanceFlows(current, options);
  const selectedFlowCount = projection.flows.length;
  const summary = {
    suitePath,
    targetUrl,
    selectedFlowCount,
    ...(options.gate && { gate: options.gate }),
  };
  if (!selectedFlowCount)
    return {
      ...summary,
      passed: true,
      totalDurationMs: 0,
      steps: [],
      emptyReason:
        'No incremental flows; baseline and current acceptance requirements are identical.',
    };
  const external = scope
    ? [
        ...new Set(
          projection.flows.flatMap(({ steps }) =>
            steps
              .filter(
                ({ contextRef, serviceId }) =>
                  contextRef !== scope && !stubMap.has(serviceId),
              )
              .map(({ serviceId }) => serviceId),
          ),
        ),
      ]
    : [];
  const stubWorkspace =
    (options.gate === 'regression' && options.baseline
      ? options.baselineWorkspaceRoot
      : undefined) ??
    options.workspaceRoot ??
    path.resolve(suitePath, '../..');
  const stubContracts = await loadStubContracts(
    stubWorkspace,
    external,
    projection.modelId,
    projection.hypermediaFormat,
  );
  await options.preflight?.();
  const started = performance.now();
  const steps = await runHttpFlows(projection.flows, {
    targetUrl,
    timeoutMs,
    concurrency,
    strictDrift: options.strictDrift ?? true,
    hypermediaFormat: projection.hypermediaFormat,
    stubMap,
    stubContracts,
    ...(asOf && { asOf }),
    ...(scope && { scope }),
  });
  return {
    ...summary,
    steps,
    passed: steps.every((step) => step.passed),
    totalDurationMs: Math.round(performance.now() - started),
  };
}
