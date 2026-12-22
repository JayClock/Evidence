import type { SuiteFlow, SuiteProjection } from '@evidence/acceptance-compiler';
import type { StepExecutionResult } from '../index.js';
import {
  prepareStubContract,
  startContractStubs,
} from '../stubs/stubServer.js';
import { createSuiteDrift } from '../suiteDrift.js';
import { executeFlow } from './flowSteps.js';
import { planRun, type PlaywrightRunOptions } from './protocol.js';
import { failedPrerequisite } from '../acceptanceValidationReport.js';
import { MockTargetError } from '../realTarget.js';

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

export async function preparePlaywrightSuite(
  projection: SuiteProjection,
  options: PlaywrightRunOptions,
): Promise<() => Promise<StepExecutionResult[]>> {
  const { stages, ancestors } = planRun(projection, options);
  const { targetUrl, stubContract, openApi, concurrency } = options;
  const prepared = prepareStubContract(
    stubContract,
    projection.execution.acceptance.ownership.rejectionStatus,
  );
  await prepared?.getBackend();
  const inspectDrift = await createSuiteDrift(
    projection,
    openApi ?? stubContract?.document,
  );
  const { request: requestFactory } = await import('@playwright/test');
  return async () => {
    const controller = new AbortController();
    const signal = options.signal
      ? AbortSignal.any([options.signal, controller.signal])
      : controller.signal;

    let bailReason: string | undefined;
    let invalidTarget: MockTargetError | undefined;
    let authoredFailure: string | undefined;
    const reports = new Map<number, StepExecutionResult[]>();
    const completed = projection.flows.map(() =>
      Promise.withResolvers<string | undefined>(),
    );
    const byTier = Map.groupBy(
      projection.flows.entries(),
      ([, flow]) => flow.tier,
    );

    async function execute(flow: SuiteFlow): Promise<StepExecutionResult[]> {
      signal.throwIfAborted();
      const evidenceIds = new Map<string, string>();
      const stubs = await startContractStubs(prepared, flow, evidenceIds);
      try {
        const request = await requestFactory.newContext();
        try {
          const steps = await executeFlow(
            flow,
            {
              ...options,
              inspectDrift,
              execution: projection.execution,
              signal,
            },
            request,
            stubs,
            evidenceIds,
            () => requestFactory.newContext(),
          );
          // Retain the JSON shape of the step evidence returned by the runner.
          return JSON.parse(JSON.stringify(steps)) as StepExecutionResult[];
        } finally {
          await request.dispose();
        }
      } finally {
        await stubs.close();
      }
    }

    for (const { tier, workers, bail } of stages) {
      if (signal.aborted) break;
      if (
        tier === 'derived_negative' &&
        authoredFailure &&
        options.requireAuthored
      ) {
        bailReason = `authored acceptance failed: ${authoredFailure}`;
        break;
      }
      const entries = byTier.get(tier) ?? [];
      let cursor = 0;
      const work = async () => {
        while (!signal.aborted && cursor < entries.length) {
          const [index, flow] = entries[cursor++]!;
          let failure: string | undefined;
          try {
            const ancestor = ancestors[index];
            failure =
              ancestor === undefined
                ? undefined
                : await completed[ancestor]!.promise;
            if (signal.aborted) return;
            if (failure !== undefined) {
              reports.set(
                index,
                skipped(flow, targetUrl, `upstream failed: ${failure}`),
              );
              continue;
            }
            const started = performance.now();
            let steps: StepExecutionResult[];
            try {
              steps = await execute(flow);
            } catch (error) {
              if (error instanceof MockTargetError) {
                invalidTarget = error;
                controller.abort();
                return;
              }
              const [first, ...rest] = skipped(
                flow,
                targetUrl,
                `upstream step failed: ${flow.steps[0]?.ref}`,
              );
              steps = [
                {
                  ...first!,
                  skipped: false,
                  skipReason: undefined,
                  errored: true,
                  durationMs: Math.round(performance.now() - started),
                  failureDetails:
                    error instanceof Error ? error.message : String(error),
                },
                ...rest,
              ];
            }
            if (signal.aborted) return;
            reports.set(index, steps);
            const prerequisite =
              (options.requireSmoke && tier === 'smoke') ||
              (options.requireAuthored && tier !== 'derived_negative');
            if (
              steps.some(
                (step) =>
                  !step.skipped &&
                  (prerequisite ? failedPrerequisite(step) : !step.passed),
              )
            ) {
              failure = flow.id;
              if (tier !== 'derived_negative') authoredFailure ??= flow.id;
              if (bail) {
                bailReason = `stage ${tier} failed: ${flow.id}`;
                controller.abort();
              }
            }
          } finally {
            completed[index]!.resolve(failure);
          }
        }
      };
      await Promise.all(
        Array.from(
          {
            length: Math.min(
              entries.length,
              concurrency,
              workers ?? concurrency,
            ),
          },
          work,
        ),
      );
    }
    // Drain the workers and close their transports before discarding all evidence.
    if (invalidTarget) throw invalidTarget;
    return projection.flows.flatMap(
      (flow, index) =>
        reports.get(index) ??
        skipped(flow, targetUrl, bailReason ?? 'Acceptance run cancelled'),
    );
  };
}
