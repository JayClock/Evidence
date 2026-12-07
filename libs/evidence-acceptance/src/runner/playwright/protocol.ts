import type { SuiteProjection, SuiteStep } from '../../compiler/types.js';
import type { StubContracts } from '../stubs/loadStubContracts.js';
import type { HttpRunOptions } from './flowSteps.js';

export interface PlaywrightRunOptions
  extends Omit<HttpRunOptions, 'inspectDrift'> {
  concurrency: number;
  bail?: boolean;
  openApi?: object;
  stubContracts: StubContracts;
  parents?: ReadonlyMap<string, string | undefined>;
}

export type FlowOutcome = { failedAncestor?: string };

export function planRun(
  projection: SuiteProjection,
  options: PlaywrightRunOptions,
) {
  const {
    concurrency,
    bail,
    parents,
    stubMap,
    stubContracts,
    openApi,
    destination,
    ...http
  } = options;
  const indexes = new Map(projection.flows.map(({ id }, index) => [id, index]));
  function ancestorOf(id: string | undefined): number | undefined {
    while (id !== undefined) {
      const index = indexes.get(id);
      if (index !== undefined) return index;
      id = parents?.get(id);
    }
    return undefined;
  }
  const stages = projection.stages.flatMap((stage) =>
    projection.flows.some(({ tier }) => tier === stage.tier)
      ? [
          {
            tier: stage.tier,
            bail: bail ?? stage.bailOnFailure,
            workers: stage.maxConcurrency,
          },
        ]
      : [],
  );
  function destinations(step: SuiteStep, results: Set<string>) {
    const read = step.asyncPoll !== undefined || results.has(step.ref);
    return [
      step.ref,
      {
        write: destination?.(step) ?? step.contextRef,
        ...(read && { read: destination?.(step, true) ?? step.contextRef }),
      },
    ] as const;
  }
  return {
    projection,
    stages,
    concurrency,
    http,
    openApi,
    stubMap: [...stubMap],
    stubContracts: [...stubContracts].map(
      ([id, value]) => [id, { ...value, routes: [...value.routes] }] as const,
    ),
    flows: projection.flows.map((flow) => {
      const results = new Set(
        flow.steps.flatMap(
          ({ asyncPoll }) =>
            asyncPoll?.results.map(({ afterStepRef }) => afterStepRef) ?? [],
        ),
      );
      return {
        ancestor: ancestorOf(flow.parentFlowId),
        destinations: Object.fromEntries(
          flow.steps.map((step) => destinations(step, results)),
        ),
      };
    }),
  };
}

export type RunPlan = ReturnType<typeof planRun>;
export const testTitle = (index: number) => `Evidence flow ${index + 1}`;
