import { scopeRouting, type ScopeRouting } from './deploymentScope.js';
import path from 'node:path';
import { readAcceptanceSuite } from '../suite/io.js';
import {
  selectAcceptanceFlows,
  type SuiteSelection,
} from '../suite/selection.js';
import type { DriftIssue } from './driftInspector.js';
import { runHttpFlows } from './concurrency.js';
import { sliceFlow } from './flowIsolation.js';
import { loadStubContracts } from './stubs/loadStubContracts.js';
import { webUrl } from './httpNavigation.js';
export type { AcceptanceGate } from '../suite/selection.js';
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
  readonly origins?: Readonly<
    Record<
      'authored' | 'derived',
      { readonly passed: number; readonly total: number }
    >
  >;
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
  const root = options.workspaceRoot ?? path.resolve(suitePath, '../..');
  const baselineRoot = options.baselineWorkspaceRoot ?? root;
  const routing = scope
    ? scopeRouting(root, current.modelId, scope, stubMap)
    : undefined;
  const baselineRouting =
    scope && options.baseline
      ? scopeRouting(baselineRoot, options.baseline.modelId, scope, stubMap)
      : routing;
  const resultRefs = (flow: (typeof current.flows)[number]) =>
    new Set(
      flow.steps.flatMap(
        (step) =>
          step.asyncPoll?.results.map((result) => result.afterStepRef) ?? [],
      ),
    );
  const slice = (suite: typeof current, routing?: ScopeRouting) =>
    routing
      ? {
          ...suite,
          flows: suite.flows
            .filter(
              (flow) =>
                flow.origin === 'authored' ||
                routing.destination(flow.steps.at(-1)!) === scope,
            )
            .map((flow) => {
              if (flow.origin === 'derived') return flow;
              const results = resultRefs(flow);
              return sliceFlow(
                flow,
                (step) =>
                  routing.destination(step) === scope ||
                  ((!!step.asyncPoll || results.has(step.ref)) &&
                    routing.destination(step, true) === scope),
              );
            })
            .filter((flow) => flow.steps.length),
        }
      : suite;
  const currentSlice = slice(current, routing);
  const baseline = options.baseline && slice(options.baseline, baselineRouting);
  const regression = options.gate === 'regression' && !!baseline;
  if (scope && !(regression ? baseline : currentSlice).flows.length)
    throw new Error(`No acceptance steps for scope '${scope}'`);
  const projection = selectAcceptanceFlows(currentSlice, {
    ...options,
    baseline,
  });
  const selectedRouting = regression ? baselineRouting : routing;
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
      origins: {
        authored: { passed: 0, total: 0 },
        derived: { passed: 0, total: 0 },
      },
      emptyReason:
        'No incremental flows; baseline and current acceptance requirements are identical.',
    };
  const external = new Set<string>();
  if (selectedRouting) {
    const add = (destination: string) => {
      if (destination !== scope && !stubMap.has(destination))
        external.add(destination);
    };

    for (const flow of projection.flows) {
      const results = resultRefs(flow);
      for (const step of flow.steps) {
        add(selectedRouting.destination(step));
        if (step.asyncPoll || results.has(step.ref))
          add(selectedRouting.destination(step, true));
      }
    }
  }
  const stubContracts = await loadStubContracts(
    regression ? baselineRoot : root,
    [...external],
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
    destination: selectedRouting?.destination,
    ...(asOf && { asOf }),
    ...(scope && { scope }),
  });
  const failed = new Set(
    steps.filter((step) => !step.passed).map((step) => step.flow),
  );
  const origins = {
    authored: { passed: 0, total: 0 },
    derived: { passed: 0, total: 0 },
  };
  for (const flow of projection.flows) {
    origins[flow.origin].total++;
    if (!failed.has(flow.id)) origins[flow.origin].passed++;
  }
  return {
    ...summary,
    origins,
    steps,
    passed: steps.every((step) => step.passed),
    totalDurationMs: Math.round(performance.now() - started),
  };
}
