import type { SuiteProjection } from '@evidence/acceptance-compiler';
import type { StubContract } from '../stubs/stubContract.js';
import type { HttpRunOptions } from './flowSteps.js';

export interface PlaywrightRunOptions
  extends Omit<HttpRunOptions, 'inspectDrift' | 'execution'> {
  concurrency: number;
  bail?: boolean;
  requireSmoke?: boolean;
  requireAuthored?: boolean;
  openApi?: object;
  stubContract?: StubContract;
  parents?: ReadonlyMap<string, string | undefined>;
}

export function planRun(
  projection: SuiteProjection,
  options: PlaywrightRunOptions,
) {
  const { bail, parents } = options;
  const indexes = new Map(projection.flows.map(({ id }, index) => [id, index]));
  const skippedAncestors = new Map<string, number | undefined>();
  function ancestorOf(id: string | undefined): number | undefined {
    let skipped: Set<string> | undefined;
    let ancestor: number | undefined;
    while (id !== undefined) {
      ancestor = indexes.get(id) ?? skippedAncestors.get(id);
      if (ancestor !== undefined || skippedAncestors.has(id)) break;
      if (skipped?.has(id))
        throw new Error(`Cyclic acceptance flow ancestry at '${id}'`);
      (skipped ??= new Set()).add(id);
      id = parents?.get(id);
    }
    for (const skippedId of skipped ?? [])
      skippedAncestors.set(skippedId, ancestor);
    return ancestor;
  }
  const selectedTiers = new Set(projection.flows.map(({ tier }) => tier));
  const stages = projection.stages.flatMap((stage) =>
    selectedTiers.has(stage.tier)
      ? [
          {
            tier: stage.tier,
            bail:
              options.requireSmoke && stage.tier === 'smoke'
                ? true
                : (bail ?? stage.bailOnFailure),
            workers: stage.maxConcurrency,
          },
        ]
      : [],
  );
  const ancestors = projection.flows.map((flow, index) => {
    const ancestor = ancestorOf(flow.parentFlowId);
    if (ancestor !== undefined && ancestor >= index)
      throw new Error(
        `Parent flow '${projection.flows[ancestor]!.id}' must precede '${flow.id}'`,
      );
    return ancestor;
  });
  return { stages, ancestors };
}
