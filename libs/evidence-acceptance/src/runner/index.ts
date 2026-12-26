import { z } from 'zod';
import {
  acceptanceTiers,
  acceptanceExecutionDigest,
  acceptancePlanDigest,
  AcceptancePlanError,
  suiteAcceptanceObligations,
  validateSuiteReferences,
  type AcceptanceExecutionObligation,
  type AcceptancePlan,
  type AcceptancePlanSource,
  type AcceptanceTier,
  type SuiteProjection,
} from '@evidence/acceptance-compiler';
import {
  ExtensionCapabilityError,
  type ExtensionValidationOptions,
} from '@evidence/acceptance-compiler/extensions';
import {
  buildVerificationPlan,
  verificationPlanDigest,
  type ValidationReport,
  type VerificationPlan,
} from '@evidence/acceptance-compiler/verification';
import {
  selectAcceptanceFlows,
  type SuiteSelection,
} from '../suite/selection.js';
import type { DriftIssue } from './driftInspector.js';
import {
  compactCanonicalJson,
  digestBytes,
  freezeContractData,
} from '@evidence/schema';
import { validatePlanOpenApi } from '../suite/planOpenApi.js';
import { consumeSuitePlan } from '../suite/schema.js';
import { digestOf } from '@evidence/model-core';
import { acceptanceExtensionRegistry } from '../extensions.js';
import { sliceFlow } from './flowIsolation.js';
import type { StubContract } from './stubs/stubContract.js';
import { webUrl } from './webUrl.js';
import { probeTarget } from './realTarget.js';
import {
  authHeaders,
  MissingAuthProfileError,
  type AuthProfiles,
} from './authProfiles.js';
import {
  missingAcceptanceCapabilities,
  playwrightStateGroup,
  playwrightValidatorId,
} from './acceptanceValidationReport.js';
export {
  authProfilesEnv,
  MissingAuthProfileError,
  parseAuthProfiles,
  type AuthProfiles,
} from './authProfiles.js';
export { MockTargetError, probeTarget } from './realTarget.js';
export type { StubContract } from './stubs/stubContract.js';
export type { AcceptanceGate } from '../suite/selection.js';
export type { DriftIssue } from './driftInspector.js';

export interface AcceptanceRunOptions extends Omit<SuiteSelection, 'baseline'> {
  readonly current: AcceptanceSide;
  readonly baseline?: AcceptanceSide;
  readonly baselineRequired?: boolean;
  readonly signal?: AbortSignal;
  readonly strictDrift?: boolean;
  /** Permit eligible DoD failures to continue without changing the verdict. */
  readonly allowPending?: boolean;
  /** Display label for reports only. Execution never opens this path. */
  readonly suitePath: string;
  readonly targetUrl?: string;
  readonly authProfiles?: AuthProfiles;
  /** Overrides request clocks only; compiled business assertions remain unchanged. */
  readonly asOf?: string;
  readonly timeoutMs?: number;
  readonly concurrency?: number;
  /** Require smoke before DoD and successful authored flows before derived checks. */
  readonly gatePrerequisites?: boolean;
  /** Verification must not fall back to a saved deployment for an omitted target. */
  readonly requireExplicitTarget?: boolean;
  /** Override the suite's stage bail policies. */
  readonly bail?: boolean;
  readonly scope?: string;
  readonly stubMap?: Readonly<Record<string, string>>;
  /** Optional preflight called only after validation and non-empty selection. */
  readonly preflight?: () => Promise<void>;
}
export interface AssertionResult {
  readonly path: string;
  readonly obligationId?: string;
  readonly initiatingOccurrenceId?: string;
  readonly expected: unknown;
  readonly actual: unknown;
  readonly passed: boolean;
}
export interface StepExecutionResult {
  readonly id: string;
  readonly flow: string;
  readonly tier: AcceptanceTier;
  readonly name: string;
  readonly occurrenceId?: string;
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
  readonly planDigest?: string;
  readonly validation?: ValidationReport;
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

export async function runAcceptanceSuite(
  options: AcceptanceRunOptions,
): Promise<ValidatedAcceptanceRun> {
  return (await prepareAcceptanceSuite(options)).execute();
}

export interface AcceptanceSide {
  readonly suite: SuiteProjection;
  readonly openApi?: object;
  readonly stubSource?: Omit<StubContract, 'contextIds'>;
}
export class BlockedAcceptance extends Error {
  constructor(
    readonly plan: VerificationPlan,
    reason: string,
    readonly invalid = false,
  ) {
    super(reason);
  }
}

export interface PreparedAcceptance {
  readonly selectionDigest: string;
  execute(): Promise<AcceptanceRunReport>;
}

type ValidatedAcceptanceRun = AcceptanceRunReport & {
  readonly validation: ValidationReport;
};

export interface PreparedPlanAcceptance extends PreparedAcceptance {
  readonly verificationPlan: VerificationPlan;
  execute(): Promise<ValidatedAcceptanceRun>;
}

interface PreparedSuite extends PreparedPlanAcceptance {
  readonly flows: SuiteProjection['flows'];
  readonly targetUrl: string;
  readonly delegatedTargets: ReadonlyMap<string, string>;
  readonly strictDrift: boolean;
  readonly concurrency: number;
}
interface AcceptancePlanSide extends Omit<AcceptanceSide, 'suite'> {
  readonly plan: AcceptancePlan;
  readonly expectedSource?: AcceptancePlanSource;
}

function nativeAssertionPath({
  kind,
  target,
  expected,
}: AcceptanceExecutionObligation['assertion']): string {
  switch (kind) {
    case 'status':
      return 'res.status';
    case 'json-equal':
      return `jsonpath.${target}`;
    case 'link':
      return `_links.${target}.${expected ? 'href' : 'absent'}`;
    case 'problem':
      return `problem.${target}`;
    case 'schema':
      return 'schema';
    case 'location':
      return 'Location';
    case 'identity':
      return 'identity matches Location and self';
    case 'allow':
      return `Allow.${target}`;
    case 'etag':
      return expected === 'strong'
        ? 'strong aggregate ETag'
        : 'aggregate version advanced';
    case 'conditional-get':
      if (target === 'initial-status') return 'initial.res.status';
      return target === 'initial-etag'
        ? 'initial.ETag present'
        : 'conditional response has no body';
    case 'idempotency':
      if (target === 'initial-status') return 'initial.res.status';
      return target === 'location' ? 'replay.Location' : 'replay.id';
    case 'concurrent':
      return `race.${target}`;
    case 'poll':
      return target === undefined
        ? 'poll.res.status'
        : `result.ev:result[${target}].res.status`;
    case 'if-match':
      return 'request.If-Match';
  }
}

export interface AcceptancePlanRunOptions
  extends Omit<AcceptanceRunOptions, 'current' | 'baseline'> {
  readonly current: AcceptancePlanSide;
  readonly baseline?: AcceptancePlanSide;
}

/** Prepare native execution from the plan used by delivery, with the runtime
 * transport and authentication supplied separately. */
export async function prepareAcceptancePlan(
  options: AcceptancePlanRunOptions,
): Promise<PreparedPlanAcceptance> {
  options.signal?.throwIfAborted();
  const adopt = ({
    plan,
    expectedSource,
    openApi,
    stubSource,
  }: AcceptancePlanSide) => ({
    ...consumeSuitePlan(plan, expectedSource),
    openApi,
    stubSource,
  });
  return preparePlan(
    options,
    adopt(options.current),
    options.baseline && adopt(options.baseline),
  );
}

async function preparePlan(
  options: Omit<AcceptancePlanRunOptions, 'current' | 'baseline'>,
  current: AcceptanceSide & { readonly plan: AcceptancePlan },
  baseline?: AcceptanceSide & { readonly plan: AcceptancePlan },
): Promise<PreparedPlanAcceptance> {
  if (
    baseline &&
    (!options.gate ||
      baseline.plan.source.modelId !== current.plan.source.modelId)
  )
    throw new Error(
      'VERIFICATION_PLAN_BASELINE: baseline must describe the candidate model and requires a gate',
    );
  function bindSide(
    side: AcceptanceSide & { readonly plan: AcceptancePlan },
  ): AcceptanceSide {
    const { plan, openApi, stubSource } = side;
    if (stubSource && digestOf(stubSource.model) !== plan.source.modelDigest)
      throw new AcceptancePlanError(
        'SNAPSHOT',
        'Stub model does not match the plan',
      );
    // The caller can edit its document while asynchronous validators are prepared.
    const document = openApi && structuredClone(openApi);
    if (document) validatePlanOpenApi(plan, document);
    return { suite: side.suite, stubSource, openApi: document };
  }
  return prepareVerification(
    {
      ...options,
      current: bindSide(current),
      baseline: baseline && bindSide(baseline),
    },
    current.plan,
    baseline?.plan,
  );
}

export function acceptanceRevision({ plan, openApi }: AcceptancePlanSide) {
  const planDigest = acceptancePlanDigest(plan);
  return {
    planDigest,
    revision: {
      source: plan.source,
      inputDigest: acceptanceExecutionDigest(plan, openApi),
    },
  };
}

function verificationRevision(
  { suite, openApi }: AcceptanceSide,
  plan?: AcceptancePlan,
): { revision: VerificationPlan['data']['candidate']; planDigest: string } {
  if (plan) return acceptanceRevision({ plan, openApi });
  const artifactDigest = digestOf(suite);
  const inputDigest = openApi
    ? digestOf({ artifactDigest, openApi })
    : artifactDigest;
  return {
    planDigest: inputDigest,
    revision: {
      source: {
        kind: 'acceptance-suite',
        modelId: suite.modelId,
        artifactDigest,
        policyDigest: digestOf(suite.execution),
      },
      inputDigest,
    },
  };
}

/** Resolve every executable input, including validators, before the caller's last revision check. */
export async function prepareAcceptanceSuite(
  options: AcceptanceRunOptions,
): Promise<PreparedSuite> {
  options.signal?.throwIfAborted();
  function snapshot({
    suite,
    openApi,
    stubSource,
  }: AcceptanceSide): AcceptanceSide {
    const snapshot = structuredClone(suite);
    validateSuiteReferences(snapshot);
    return {
      suite: snapshot,
      openApi: openApi && structuredClone(openApi),
      stubSource,
    };
  }
  return prepareVerification({
    ...options,
    current: snapshot(options.current),
    baseline: options.baseline && snapshot(options.baseline),
  });
}

function bindObservations(
  report: AcceptanceRunReport,
  assertions: ReadonlyMap<string, ReadonlyMap<string, string>>,
): AcceptanceRunReport {
  return {
    ...report,
    steps: report.steps.map((step) => {
      const checks = assertions.get(JSON.stringify([step.flow, step.name]));
      return {
        ...step,
        occurrenceId: step.name,
        assertions: step.assertions.map((assertion) => {
          const owner =
            assertion.initiatingOccurrenceId === undefined
              ? checks
              : assertions.get(
                  JSON.stringify([step.flow, assertion.initiatingOccurrenceId]),
                );
          const missingResult =
            !assertion.passed &&
            /^poll\._links\.ev:result\[(.+)\]\.href$/.exec(assertion.path);
          const obligationId =
            owner?.get(assertion.path) ??
            (missingResult
              ? owner?.get(`result.ev:result[${missingResult[1]}].res.status`)
              : undefined);
          return obligationId ? { ...assertion, obligationId } : assertion;
        }),
      };
    }),
  };
}

function selectedObligations(
  flows: SuiteProjection['flows'],
  plan?: AcceptancePlan,
) {
  if (!plan) return suiteAcceptanceObligations(flows);
  const occurrences = new Map(
    flows.map(({ id, steps }) => [id, new Set(steps.map(({ ref }) => ref))]),
  );
  return plan.data.obligations.filter(({ flowId, occurrenceId }) =>
    occurrences.get(flowId)?.has(occurrenceId),
  );
}

async function prepareVerification(
  options: AcceptanceRunOptions,
  currentPlan?: AcceptancePlan,
  baselinePlan?: AcceptancePlan,
): Promise<PreparedSuite> {
  const selected = prepareSuiteSelection(options);
  const {
    scope,
    filter,
    exactFlowId,
    gate,
    bail,
    allowPending,
    signal,
    tiers,
    rules,
    tags,
  } = options;
  const current = verificationRevision(options.current, currentPlan);
  const previous =
    gate && options.baseline
      ? verificationRevision(options.baseline, baselinePlan)
      : undefined;
  const candidate = current.revision;
  const baseline = previous?.revision;
  const executed = gate === 'regression' && previous ? previous : current;
  const plan =
    gate === 'regression' && baselinePlan ? baselinePlan : currentPlan;
  const { planDigest } = executed;
  const obligations = selectedObligations(selected.flows, plan);
  const {
    targetUrl,
    delegatedTargets,
    selectionDigest,
    strictDrift,
    concurrency,
  } = selected;
  const verificationPlan = buildVerificationPlan(
    {
      stage: gate ?? 'acceptance',
      candidate,
      ...(baseline && { baseline }),
      baselineRequired: !!baseline || !!options.baselineRequired,
      ...(targetUrl && { target: targetUrl }),
      ...(targetUrl &&
        delegatedTargets.size && {
          delegatedTargets: Object.fromEntries(delegatedTargets),
        }),
      scope: {
        selectionDigest: `sha256:${selectionDigest}`,
        ...(scope && { contextRef: scope }),
        ...(tiers && { tiers: [...tiers] }),
        ...(rules && { rules: [...rules] }),
        ...(filter && { filter }),
        ...(tags && { tags: [...tags] }),
        ...(exactFlowId && { exactFlowId }),
      },
      policy: {
        allowPending:
          gate === 'dod' &&
          (allowPending ??
            options.current.suite.execution.acceptance.allowPending),
        strictDrift,
        concurrency,
        ...(options.gatePrerequisites && { gatePrerequisites: true }),
        ...(bail !== undefined && { bail }),
      },
    },
    {
      candidate,
      baseline,
      authorizedTargets: new Set(
        targetUrl ? [targetUrl, ...delegatedTargets.values()] : [],
      ),
      acceptanceObligations: obligations.map(
        ({ obligationId }) => obligationId,
      ),
      executionIdentity: selected.missingIdentity ? 'missing' : 'available',
    },
  );
  if (options.baselineRequired && !baseline)
    throw new BlockedAcceptance(
      verificationPlan,
      'The required baseline workspace has no model.',
    );
  if (selected.selectionError)
    throw new BlockedAcceptance(
      verificationPlan,
      selected.selectionError,
      true,
    );
  if (!targetUrl || selected.missingIdentity) {
    throw new BlockedAcceptance(
      verificationPlan,
      !targetUrl
        ? 'Authorized target is missing. Pass --target. No HTTP requests were sent.'
        : selected.missingIdentity!.message,
    );
  }
  const digest = verificationPlanDigest(verificationPlan);
  const source = verificationPlan.source;
  const runId = crypto.randomUUID();
  const validationOptions: ExtensionValidationOptions = {
    input: { kind: 'NativeAcceptanceObservation', digest },
    provenance: {
      sourceDigest:
        source.kind === 'acceptance-suite'
          ? source.artifactDigest
          : source.modelDigest,
      modelId: source.modelId,
      planDigest: digest,
      sourceKind: source.kind,
    },
    authorization: { allowed: true, scope: targetUrl },
    environment: {
      kind: 'node',
      version: 'runtime',
      capabilities: ['playwright'],
    },
    signal,
    verification: {
      plan: verificationPlan,
      runId,
      obligations: obligations.map(({ obligationId, requires }) => ({
        id: obligationId,
        ownerId: playwrightValidatorId,
        stateGroup: playwrightStateGroup,
        requires,
      })),
    },
  };
  let blocked: ExtensionCapabilityError | undefined;
  try {
    acceptanceExtensionRegistry.preflight(
      playwrightValidatorId,
      validationOptions,
    );
  } catch (error) {
    if (!(error instanceof ExtensionCapabilityError)) throw error;
    blocked = error;
  }
  const { prepare, emptyReport, ...prepared } = selected;
  const run = blocked ? undefined : await prepare();
  const assertions = new Map<string, Map<string, string>>();
  if (run) {
    for (const {
      flowId,
      occurrenceId,
      obligationId,
      assertion,
    } of obligations) {
      const key = JSON.stringify([flowId, occurrenceId]);
      const checks = assertions.get(key) ?? new Map<string, string>();
      checks.set(nativeAssertionPath(assertion), obligationId);
      assertions.set(key, checks);
    }
  }
  let started = false;
  return {
    ...prepared,
    verificationPlan,
    async execute() {
      signal?.throwIfAborted();
      if (started) throw Error('Acceptance execution already started');
      started = true;
      const startedAt = new Date().toISOString();
      if (blocked) {
        return {
          ...emptyReport,
          planDigest,
          passed: false,
          validation: missingAcceptanceCapabilities(
            verificationPlan,
            obligations,
            runId,
            startedAt,
            blocked,
          ),
        };
      }
      let report: AcceptanceRunReport | undefined;
      let observing = false;
      const validation = await acceptanceExtensionRegistry.validate(
        playwrightValidatorId,
        {
          obligations,
          startedAt,
          async observe() {
            if (observing) throw Error('Acceptance execution already started');
            observing = true;
            // The validator binds its observation to the executable inputs.
            const observed = {
              ...(await run!()),
              planDigest: executed.revision.inputDigest,
            };
            const bound = bindObservations(observed, assertions);
            report = plan ? bound : observed;
            return bound;
          },
        },
        validationOptions,
      );
      if (!report)
        throw Error(
          'Acceptance validator returned without observing the execution',
        );
      return { ...report, planDigest, validation };
    },
  };
}

function prepareSuiteSelection(options: AcceptanceRunOptions) {
  options.signal?.throwIfAborted();
  const { suitePath, signal, preflight } = options;
  const current = options.current.suite;
  const { acceptance } = current.execution;
  const targetUrl =
    options.requireExplicitTarget && !options.targetUrl
      ? undefined
      : validateTargetUrl(options.targetUrl ?? acceptance.targetHost);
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
  const emptyScope =
    scope && !(regression ? baseline : currentSlice).flows.length;
  const side = regression ? options.baseline! : options.current;
  const lineage = side.suite.flows;
  const parents = new Map(
    lineage.map(({ id, parentFlowId }) => [id, parentFlowId]),
  );
  const requireSmoke = options.gatePrerequisites && options.gate === 'dod';
  let projection: SuiteProjection;
  let selectionError: string | undefined;
  try {
    if (emptyScope) throw new Error(`No acceptance steps for scope '${scope}'`);
    projection = selectAcceptanceFlows(
      currentSlice,
      {
        ...options,
        baseline,
        gate: options.baselineRequired && !baseline ? undefined : options.gate,
      },
      parents,
    );
  } catch (error) {
    if (
      !options.requireExplicitTarget ||
      !(error instanceof Error) ||
      !error.message.startsWith('No acceptance ')
    )
      throw error;
    selectionError = error.message;
    projection = { ...(regression ? baseline : currentSlice), flows: [] };
  }
  if (requireSmoke && projection.flows.some((flow) => flow.tier !== 'smoke')) {
    const smoke = selectAcceptanceFlows(currentSlice, { tiers: ['smoke'] });
    projection.flows = [
      ...smoke.flows,
      ...projection.flows.filter((flow) => flow.tier !== 'smoke'),
    ];
  }
  freezeContractData(projection.flows);
  const selectedFlowCount = projection.flows.length;
  if (
    selectedFlowCount &&
    asOf !== undefined &&
    projection.execution.acceptance.clockHeader === null
  )
    throw new Error('--as-of requires acceptance.clockHeader.');

  const profiles =
    options.authProfiles && structuredClone(options.authProfiles);
  const external = new Set<string>();
  let missingIdentity: MissingAuthProfileError | undefined;
  const checkIdentity = (step: Parameters<typeof authHeaders>[0]) => {
    try {
      authHeaders(step, projection.execution, profiles);
    } catch (error) {
      if (
        !options.requireExplicitTarget ||
        !(error instanceof MissingAuthProfileError)
      )
        throw error;
      missingIdentity ??= error;
    }
  };
  // Preflight every real request using the policy of the selected execution side.
  for (const { steps } of projection.flows) {
    for (const step of steps) {
      const { asyncPoll: poll, contextRef } = step;
      if (scope && contextRef !== scope && !stubMap.has(contextRef))
        external.add(contextRef);
      else checkIdentity(step);
      // A poll can omit the initiating credentials. Its named result can use a different role and target.
      for (const result of poll?.results ?? []) {
        const confirmation = steps.find(
          ({ ref }) => ref === result.afterStepRef,
        )!;
        if (
          !scope ||
          confirmation.contextRef === scope ||
          stubMap.has(confirmation.contextRef)
        )
          checkIdentity({
            ...confirmation,
            actingRoleRef: result.readerRoleRef,
            omitAuth: result.omitAuth,
          });
      }
    }
  }
  const summary = {
    suitePath,
    targetUrl: targetUrl ?? '',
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
        flow.steps.map((step) => [step.ref, asOf ?? step.asOf]),
      ]),
      gate: options.gate,
      executedSide: regression ? 'baseline' : 'current',
      allowPending:
        options.gate === 'dod' &&
        (options.allowPending ?? acceptance.allowPending),
      scope,
      asOf,
      targetUrl,
      stubMap: Object.fromEntries(stubMap),
      timeoutMs,
      concurrency,
      strictDrift,
      ...(options.gatePrerequisites && { gatePrerequisites: true }),
      stages: projection.stages.map((stage) => ({
        ...stage,
        bailOnFailure:
          requireSmoke && stage.tier === 'smoke'
            ? true
            : (options.bail ?? stage.bailOnFailure),
      })),
    }),
  );
  const prepared = {
    selectionDigest,
    flows: projection.flows,
    targetUrl: targetUrl ?? '',
    missingIdentity,
    selectionError,
    delegatedTargets: new Map(stubMap),
    strictDrift,
    concurrency,
  };
  const emptyReport = {
    ...summary,
    passed: false,
    totalDurationMs: 0,
    steps: [],
    tiers,
    origins,
  } satisfies AcceptanceRunReport;
  return {
    ...prepared,
    emptyReport,
    async prepare(): Promise<() => Promise<AcceptanceRunReport>> {
      if (!selectedFlowCount) {
        const emptyReason = options.tiers?.length
          ? 'No acceptance flows in the selected tiers.'
          : 'No incremental flows; baseline and current acceptance requirements are identical.';
        return async () => {
          // An empty stage may allow continuation. Check the target even when
          // there will be no business request to observe its response headers.
          await probeTarget(prepared.targetUrl, timeoutMs, signal);
          return { ...emptyReport, emptyReason };
        };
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
      // The Node-only transport is loaded on execution paths, away from renderer imports.
      const { preparePlaywrightSuite } = await import(
        './playwright/runSuite.js'
      );
      const run = await preparePlaywrightSuite(projection, {
        signal: options.signal,
        authProfiles: profiles,
        openApi,
        targetUrl: prepared.targetUrl,
        timeoutMs,
        concurrency,
        bail: options.bail,
        requireSmoke,
        requireAuthored:
          options.gatePrerequisites &&
          !options.tiers?.length &&
          options.gate !== 'dod',
        parents,
        strictDrift,
        stubMap,
        stubContract,
        ...(asOf && { asOf }),
        ...(scope && { scope }),
      });
      return async () => {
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
      };
    },
  };
}
