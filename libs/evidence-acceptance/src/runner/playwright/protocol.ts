import type { SuiteProjection } from '@evidence/acceptance-compiler';
import type { StubContract } from '../stubs/loadStubContracts.js';
import type { HttpRunOptions } from './flowSteps.js';

export interface PlaywrightRunOptions
  extends Omit<HttpRunOptions, 'inspectDrift' | 'execution'> {
  concurrency: number;
  bail?: boolean;
  openApi?: object;
  stubContract?: StubContract;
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
    stubContract,
    openApi,
    authProfiles: _authProfiles,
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
  return {
    projection,
    stages,
    concurrency,
    http,
    openApi,
    stubMap: [...stubMap],
    stubContract,
    flows: projection.flows.map((flow) => ({
      ancestor: ancestorOf(flow.parentFlowId),
    })),
  };
}

export type RunPlan = ReturnType<typeof planRun>;
export const testTitle = (index: number) => `Evidence flow ${index + 1}`;
