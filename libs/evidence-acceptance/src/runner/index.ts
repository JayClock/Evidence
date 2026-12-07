import { scopeRouting, type ScopeRouting } from './deploymentScope.js';
import path from 'node:path';
import { z } from 'zod';
import { acceptanceTiers, type AcceptanceTier } from '../compiler/types.js';
import { readAcceptanceSuite } from '../suite/io.js';
import {
  selectAcceptanceFlows,
  type SuiteSelection,
} from '../suite/selection.js';
import type { DriftIssue } from './driftInspector.js';
import { runPlaywrightSuite } from './playwright/configBuilder.js';
import { sliceFlow } from './flowIsolation.js';
import { loadStubContracts } from './stubs/loadStubContracts.js';
import { webUrl } from './httpNavigation.js';
import { readDriftContract } from './suiteDrift.js';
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
  /** Override the suite's stage bail policies. */
  readonly bail?: boolean;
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
  readonly tier: AcceptanceTier;
  readonly name: string;
  readonly method: string;
  readonly url: string;
  readonly status?: number;
  readonly expectedStatus?: unknown;
  readonly passed: boolean;
  readonly skipped: boolean;
  readonly skipReason?: string;
  readonly errored?: boolean;
  readonly durationMs: number;
  readonly assertions: readonly AssertionResult[];
  readonly failureDetails?: string;
  readonly driftIssues?: readonly DriftIssue[];
}
interface TierCounts {
  passed: number;
  failed: number;
  skipped: number;
  total: number;
}
export interface AcceptanceRunReport {
  readonly suitePath: string;
  readonly targetUrl: string;
  readonly passed: boolean;
  readonly totalDurationMs: number;
  readonly steps: readonly StepExecutionResult[];
  readonly gate?: 'regression' | 'dod';
  readonly selectedFlowCount?: number;
  readonly tiers: Readonly<Record<AcceptanceTier, Readonly<TierCounts>>>;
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

const asOfTimestamp = z.union([
  z.iso.datetime({ precision: 0 }),
  z.iso.datetime({ precision: 3 }),
]);

/** Strict UTC RFC3339, rejecting normalized dates such as February 30. */
export function validateAsOf(value: string): string {
  if (!asOfTimestamp.safeParse(value).success)
    throw new Error(
      '--as-of must be a valid UTC timestamp, e.g. 2026-03-31T10:00:00Z',
    );
  return value;
}

/** Select flows and run their HTTP steps in isolated Playwright API tests. */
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
  const lineage = regression ? options.baseline!.flows : current.flows;
  const parents = new Map(
    lineage.map(({ id, parentFlowId }) => [id, parentFlowId]),
  );
  const projection = selectAcceptanceFlows(
    currentSlice,
    {
      ...options,
      baseline,
    },
    parents,
  );
  const selectedRouting = regression ? baselineRouting : routing;
  const selectedFlowCount = projection.flows.length;
  const summary = {
    suitePath,
    targetUrl,
    selectedFlowCount,
    ...(options.gate && { gate: options.gate }),
  };
  const tiers = Object.fromEntries(
    acceptanceTiers.map((tier) => [
      tier,
      { passed: 0, failed: 0, skipped: 0, total: 0 },
    ]),
  ) as Record<AcceptanceTier, TierCounts>;
  const origins = {
    authored: { passed: 0, total: 0 },
    derived: { passed: 0, total: 0 },
  };
  if (!selectedFlowCount)
    return {
      ...summary,
      passed: true,
      totalDurationMs: 0,
      steps: [],
      tiers,
      origins,
      emptyReason: options.tiers?.length
        ? 'No acceptance flows in the selected tiers.'
        : 'No incremental flows; baseline and current acceptance requirements are identical.',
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
  const openApi = await readDriftContract(regression ? baselineRoot : root);
  await options.preflight?.();
  const started = performance.now();
  const steps = await runPlaywrightSuite(projection, {
    openApi,
    targetUrl,
    timeoutMs,
    concurrency,
    bail: options.bail,
    parents,
    strictDrift: options.strictDrift ?? true,
    hypermediaFormat: projection.hypermediaFormat,
    stubMap,
    stubContracts,
    destination: selectedRouting?.destination,
    ...(asOf && { asOf }),
    ...(scope && { scope }),
  });
  const outcomes = new Map<string, 'passed' | 'failed' | 'skipped'>();
  for (const step of steps) {
    if (outcomes.get(step.flow) === 'failed') continue;
    if (!step.skipped)
      outcomes.set(step.flow, step.passed ? 'passed' : 'failed');
    else if (!outcomes.has(step.flow)) outcomes.set(step.flow, 'skipped');
  }
  for (const flow of projection.flows) {
    const outcome = outcomes.get(flow.id)!;
    tiers[flow.tier].total++;
    tiers[flow.tier][outcome]++;
    origins[flow.origin].total++;
    if (outcome === 'passed') origins[flow.origin].passed++;
  }
  return {
    ...summary,
    tiers,
    origins,
    steps,
    passed: steps.every((step) => step.passed || step.skipped),
    totalDurationMs: Math.round(performance.now() - started),
  };
}
