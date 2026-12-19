import path from 'node:path';
import { z } from 'zod';
import { readPublishedContract } from '@evidence/api';
import {
  acceptanceTiers,
  type AcceptanceTier,
  type SuiteProjection,
} from '@evidence/acceptance-compiler';
import { readAcceptanceSuite } from '../suite/io.js';
import {
  selectAcceptanceFlows,
  type SuiteSelection,
} from '../suite/selection.js';
import type { DriftIssue } from './driftInspector.js';
import { compactCanonicalJson, digestBytes } from '@evidence/schema';
import { preparePlaywrightSuite } from './playwright/runSuite.js';
import { sliceFlow } from './flowIsolation.js';
import {
  loadStubContracts,
  type StubContract,
} from './stubs/loadStubContracts.js';
import { webUrl } from './webUrl.js';
import {
  authHeaders,
  authProfilesEnv,
  parseAuthProfiles,
  type AuthProfiles,
} from './authProfiles.js';
export {
  authProfilesEnv,
  parseAuthProfiles,
  type AuthProfiles,
} from './authProfiles.js';
export type { StubContract } from './stubs/loadStubContracts.js';
export type { AcceptanceGate } from '../suite/selection.js';
export type { DriftIssue } from './driftInspector.js';

export interface AcceptanceRunOptions extends SuiteSelection {
  readonly signal?: AbortSignal;
  readonly strictDrift?: boolean;
  /** Directory containing the generated acceptance manifest. */
  readonly suitePath: string;
  readonly targetUrl?: string;
  readonly authProfiles?: AuthProfiles;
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
  readonly skippedDerivations?: SuiteProjection['skippedDerivations'];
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

// Temporary adapter for the existing CLI and disk fixtures during migration.
export async function runAcceptanceSuite(
  options: AcceptanceRunOptions,
): Promise<AcceptanceRunReport> {
  options.signal?.throwIfAborted();
  const suitePath = path.resolve(options.suitePath);
  const current = await readAcceptanceSuite(suitePath);
  const root = options.workspaceRoot ?? path.resolve(suitePath, '../..');
  const side = async (suite: SuiteProjection, root: string) => {
    const openApi = readPublishedContract(root);
    const stubSource =
      options.scope && openApi
        ? await loadStubContracts(
            root,
            [
              ...new Set(
                suite.flows.flatMap((f) => f.steps.map((s) => s.contextRef)),
              ),
            ],
            suite.modelId,
          )
        : undefined;
    return { suite, openApi, stubSource };
  };
  const prepared = await prepareAcceptanceSuite({
    ...options,
    suitePath,
    authProfiles:
      options.authProfiles ?? parseAuthProfiles(process.env[authProfilesEnv]),
    current: await side(current, root),
    baseline:
      options.baseline &&
      (await side(options.baseline, options.baselineWorkspaceRoot ?? root)),
  });
  return prepared.execute();
}

export interface AcceptanceSide {
  readonly suite: SuiteProjection;
  readonly openApi?: object;
  readonly stubSource?: Omit<StubContract, 'contextIds'>;
}
export interface PreparedAcceptanceOptions
  extends Omit<
    AcceptanceRunOptions,
    'workspaceRoot' | 'baselineWorkspaceRoot' | 'baseline'
  > {
  readonly current: AcceptanceSide;
  readonly baseline?: AcceptanceSide;
}
export interface PreparedAcceptance {
  readonly selectionDigest: string;
  execute(): Promise<AcceptanceRunReport>;
}
/** Resolve every executable input, including validators, before the caller's last revision check. */
export async function prepareAcceptanceSuite(
  options: PreparedAcceptanceOptions,
): Promise<PreparedAcceptance> {
  options.signal?.throwIfAborted();
  const { suitePath, signal, preflight } = options;
  const current = options.current.suite;
  const { acceptance } = current.execution;
  const targetUrl = validateTargetUrl(
    options.targetUrl ?? acceptance.targetHost,
  );
  const asOf =
    options.asOf === undefined ? undefined : validateAsOf(options.asOf);
  const timeoutMs = options.timeoutMs ?? acceptance.timeoutMs;
  if (
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs <= 0 ||
    timeoutMs > 2147483647
  )
    throw new Error('timeoutMs must be a positive integer <= 2147483647');
  const concurrency = options.concurrency ?? acceptance.concurrency;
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
  const slice = (suite: typeof current) =>
    scope
      ? {
          ...suite,
          flows: suite.flows
            .filter(
              (flow) =>
                flow.origin === 'authored' ||
                flow.steps.at(-1)!.contextRef === scope,
            )
            .map((flow) => {
              if (flow.origin !== 'authored') return flow;
              return sliceFlow(flow, (step) => step.contextRef === scope);
            })
            .filter((flow) => flow.steps.length),
        }
      : suite;
  const currentSlice = slice(current);
  const baseline = options.baseline && slice(options.baseline.suite);
  const regression = options.gate === 'regression' && !!baseline;
  if (scope && !(regression ? baseline : currentSlice).flows.length)
    throw new Error(`No acceptance steps for scope '${scope}'`);
  const side = regression ? options.baseline! : options.current;
  const lineage = side.suite.flows;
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
  const selectedFlowCount = projection.flows.length;
  const summary = {
    suitePath,
    targetUrl,
    selectedFlowCount,
    ...(projection.skippedDerivations?.length && {
      skippedDerivations: projection.skippedDerivations,
    }),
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
    rule_counterexample: { passed: 0, total: 0 },
    derived: { passed: 0, total: 0 },
  };
  const strictDrift = options.strictDrift ?? !acceptance.allowDrift;
  const selectionDigest = digestBytes(
    compactCanonicalJson({
      flows: projection.flows.map((flow) => [
        flow.id,
        flow.steps.map((step) => step.ref),
      ]),
      gate: options.gate,
      scope,
      asOf,
      targetUrl,
      stubMap: Object.fromEntries(stubMap),
      timeoutMs,
      concurrency,
      strictDrift,
      stages: projection.stages.map((stage) => ({
        ...stage,
        bailOnFailure: options.bail ?? stage.bailOnFailure,
      })),
    }),
  );
  if (!selectedFlowCount)
    return {
      selectionDigest,
      execute: async () => ({
        ...summary,
        passed: true,
        totalDurationMs: 0,
        steps: [],
        tiers,
        origins,
        emptyReason: options.tiers?.length
          ? 'No acceptance flows in the selected tiers.'
          : 'No incremental flows; baseline and current acceptance requirements are identical.',
      }),
    };
  if (
    asOf !== undefined &&
    projection.execution.acceptance.clockHeader === null
  )
    throw new Error('--as-of requires acceptance.clockHeader.');
  const profiles =
    options.authProfiles && structuredClone(options.authProfiles);
  for (const flow of projection.flows) {
    for (const step of flow.steps) {
      if (scope && step.contextRef !== scope && !stubMap.has(step.contextRef))
        continue;
      authHeaders(step, projection.execution, profiles);
      for (const result of step.asyncPoll?.results ?? []) {
        const confirmation = flow.steps.find(
          ({ ref }) => ref === result.afterStepRef,
        )!;
        if (
          !scope ||
          confirmation.contextRef === scope ||
          stubMap.has(confirmation.contextRef)
        )
          authHeaders(
            {
              ...confirmation,
              actingRoleRef: result.readerRoleRef,
              omitAuth: result.omitAuth,
            },
            projection.execution,
            profiles,
          );
      }
    }
  }
  const external = new Set<string>();
  if (scope) {
    for (const flow of projection.flows) {
      for (const step of flow.steps) {
        const id = step.contextRef;
        if (id !== scope && !stubMap.has(id)) external.add(id);
      }
    }
  }
  const { stubSource, openApi } = side;
  if (
    external.size &&
    (!stubSource ||
      !openApi ||
      stubSource.model.manifest.id !== projection.modelId ||
      [...external].some(
        (id) => !stubSource.routes.some((route) => route.contextRef === id),
      ))
  )
    throw Error(
      'Cannot load the stub contract. Run evidence export --openapi or supply --stub-map.',
    );
  const stubContract =
    external.size && stubSource
      ? { ...stubSource, contextIds: [...external] }
      : undefined;
  options.signal?.throwIfAborted();
  const run = await preparePlaywrightSuite(projection, {
    signal: options.signal,
    authProfiles: profiles,
    openApi,
    targetUrl,
    timeoutMs,
    concurrency,
    bail: options.bail,
    parents,
    strictDrift,
    stubMap,
    stubContract,
    ...(asOf && { asOf }),
    ...(scope && { scope }),
  });
  let startedOnce = false;
  return {
    selectionDigest,
    async execute() {
      if (startedOnce) throw Error('Acceptance execution already started');
      startedOnce = true;
      signal?.throwIfAborted();
      await preflight?.();
      signal?.throwIfAborted();
      const started = performance.now();
      const steps = await run();
      signal?.throwIfAborted();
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
    },
  };
}
