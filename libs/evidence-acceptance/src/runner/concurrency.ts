import type { SuiteFlow, SuiteProjection } from '../compiler/types.js';
import { executeFlow, type HttpRunOptions } from './flowExecutor.js';
import type { StepExecutionResult } from './index.js';

interface SchedulingOptions extends HttpRunOptions {
  concurrency: number;
  bail?: boolean;
  /** Full lineage, including flows omitted by selection or deployment scope. */
  parents?: ReadonlyMap<string, string | undefined>;
}

function skipFlow(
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

export async function runHttpFlows(
  {
    flows,
    stages,
    responseSchemas,
  }: Pick<SuiteProjection, 'flows' | 'stages' | 'responseSchemas'>,
  options: SchedulingOptions,
): Promise<StepExecutionResult[]> {
  const reports: StepExecutionResult[][] = [];
  const outcomes = new Map<string, Promise<string | undefined>>();
  const selected = new Set(flows.map(({ id }) => id));
  let bailReason: string | undefined;
  let cursor = 0;

  for (const stage of stages) {
    const start = cursor;
    while (flows[cursor]?.tier === stage.tier) cursor++;
    const end = cursor;
    let next = start;
    const concurrency = Math.min(
      end - start,
      stage.maxConcurrency ?? options.concurrency,
    );
    await Promise.all(
      Array.from({ length: concurrency }, async () => {
        while (next < end) {
          const index = next++;
          const flow = flows[index]!;
          let ancestor = flow.parentFlowId;
          while (ancestor !== undefined && !selected.has(ancestor))
            ancestor = options.parents?.get(ancestor);
          const upstream =
            ancestor === undefined ? undefined : outcomes.get(ancestor);
          const outcome = (async () => {
            // Canonical order puts selected ancestors in the scheduler before their descendants.
            const failedAncestor = upstream && (await upstream);
            const reason = failedAncestor
              ? `upstream failed: ${failedAncestor}`
              : bailReason;
            if (reason) {
              reports[index] = skipFlow(flow, options.targetUrl, reason);
              return failedAncestor;
            }
            const steps = await executeFlow(flow, {
              ...options,
              responseSchemas,
            });
            reports[index] = steps;
            return steps.some(({ passed, skipped }) => !passed && !skipped)
              ? flow.id
              : undefined;
          })();
          outcomes.set(flow.id, outcome);
          await outcome;
        }
      }),
    );
    if (!bailReason && (options.bail ?? stage.bailOnFailure)) {
      const failed = reports
        .slice(start, end)
        .flat()
        .find(({ passed, skipped }) => !passed && !skipped);
      if (failed) bailReason = `stage ${stage.tier} failed: ${failed.flow}`;
    }
  }
  return reports.flat();
}
