import { z } from 'zod';
import {
  acceptanceObligationOccurrence,
  acceptanceObligationPrefix,
  type AcceptancePlan,
} from '@evidence/acceptance-compiler';
import {
  implementationNegativeSource,
  implementationOccurrenceKey,
  implementationPrefixObligations,
  type ImplementationOccurrence,
  type ImplementationSlice,
} from '@evidence/acceptance-compiler/implementation';
import { equalJsonData } from '@evidence/schema';

const index = z.int().nonnegative();
const names = z.array(z.string().min(1));
const step = z.tuple([
  index.describe('Index into occurrenceIds'),
  index.describe('Index into manifest slices'),
  index.describe('Index into obligationSets'),
  index
    .nullable()
    .describe(
      'Index into the owning slice operations. Null denotes excluded API root replay.',
    ),
]);
const flow = z.strictObject({
  id: z.string().min(1),
  steps: z.array(step).nonempty(),
});
export const implementationOccurrenceIndexSchema = z.strictObject({
  occurrenceIds: names,
  obligationSets: z
    .array(names)
    .describe(
      'Interned obligation ID suffixes after the encoded flow and occurrence IDs',
    ),
  flows: z.array(flow),
  negativeSources: z
    .array(
      z
        .tuple([
          index.describe('Index into the negative flow steps'),
          index.describe('Index into flows for the authored source'),
          index.describe('Index into the authored flow steps'),
        ])
        .nullable(),
    )
    .describe('Negative execution sources in the same order as flows'),
});
type OccurrenceIndex = z.infer<typeof implementationOccurrenceIndexSchema>;

function* sliceOccurrences(data: ImplementationSlice['data']) {
  for (const instance of data.cases)
    yield {
      instance,
      obligations: instance.obligations,
      routeId: instance.step.route.id,
    };
  for (const instance of data.derivedPrefixes)
    yield {
      instance,
      obligations: implementationPrefixObligations(data, instance),
      routeId: instance.routeId,
    };
}

function obligationSuffixes(
  instance: ImplementationOccurrence,
  obligations: readonly { obligationId: string }[],
) {
  const { flowId, occurrenceId } = instance;
  const start = acceptanceObligationPrefix(flowId, occurrenceId).length;
  return obligations
    .map(({ obligationId }) => obligationId.slice(start))
    .sort();
}

export function indexImplementationOccurrences(
  slices: readonly ImplementationSlice[],
  plan: AcceptancePlan,
): OccurrenceIndex {
  const occurrenceIds: string[] = [];
  const obligationSets: string[][] = [];
  const occurrenceRefs = new Map<string, number>();
  const obligationRefs = new Map<string, number>();
  const flows = new Map<string, z.infer<typeof flow>>();
  for (const [sliceIndex, { data }] of slices.entries()) {
    const routes = new Map(
      data.operations.map(({ routeId }, index) => [routeId, index]),
    );
    for (const { instance, obligations, routeId } of sliceOccurrences(data)) {
      const { flowId, occurrenceId } = instance;
      let flow = flows.get(flowId);
      if (!flow) {
        flow = { id: flowId, steps: [] };
        flows.set(flowId, flow);
      }
      let occurrence = occurrenceRefs.get(occurrenceId);
      if (occurrence === undefined) {
        occurrence = occurrenceIds.length;
        occurrenceIds.push(occurrenceId);
        occurrenceRefs.set(occurrenceId, occurrence);
      }
      const suffixes = obligationSuffixes(instance, obligations);
      const signature = JSON.stringify(suffixes);
      let checks = obligationRefs.get(signature);
      if (checks === undefined) {
        checks = obligationSets.length;
        obligationSets.push(suffixes);
        obligationRefs.set(signature, checks);
      }
      const operation = routes.get(routeId);
      if (operation === undefined && routeId !== 'api.root')
        throw new Error(
          `IMPLEMENTATION_MANIFEST_OCCURRENCE: ${flowId}/${occurrenceId}`,
        );
      flow.steps.push([occurrence, sliceIndex, checks, operation ?? null]);
    }
  }
  const indexedFlows = [...flows.values()];
  const flowRefs = new Map(indexedFlows.map(({ id }, ref) => [id, ref]));
  const negativeSources: OccurrenceIndex['negativeSources'] = Array.from(
    indexedFlows,
    () => null,
  );
  for (const flow of plan.data.flows) {
    const { id, steps } = flow;
    const source = implementationNegativeSource(flow);
    if (!source) continue;
    const flowRef = flowRefs.get(id);
    if (flowRef === undefined) continue;
    const failure = steps.find(
      ({ provenance }) => provenance.purpose === 'negative',
    )!;
    const failureRef = occurrenceRefs.get(failure.occurrenceId);
    const failureStep = indexedFlows[flowRef]!.steps.findIndex(
      ([ref]) => ref === failureRef,
    );
    // An excluded operation can leave replayed steps without a published probe.
    if (failureStep < 0) continue;
    const sourceFlow = flowRefs.get(source.flowId);
    const sourceRef = occurrenceRefs.get(source.occurrenceId);
    const sourceStep =
      sourceFlow === undefined
        ? -1
        : indexedFlows[sourceFlow]!.steps.findIndex(
            ([ref]) => ref === sourceRef,
          );
    if (sourceFlow === undefined || sourceStep < 0)
      throw new Error(`IMPLEMENTATION_MANIFEST_NEGATIVE_SOURCE: ${id}`);
    negativeSources[flowRef] = [failureStep, sourceFlow, sourceStep];
  }
  return {
    occurrenceIds,
    obligationSets,
    flows: indexedFlows,
    negativeSources,
  };
}

export function validateImplementationOccurrenceIndex(
  { occurrenceIds, obligationSets, flows, negativeSources }: OccurrenceIndex,
  slices: readonly { operations: readonly unknown[] }[],
  exposesRoot: boolean,
) {
  if (
    new Set(occurrenceIds).size !== occurrenceIds.length ||
    new Set(flows.map(({ id }) => id)).size !== flows.length ||
    obligationSets.some((ids) => new Set(ids).size !== ids.length)
  )
    throw new Error(
      'IMPLEMENTATION_MANIFEST_OCCURRENCE: duplicate index entry',
    );
  if (negativeSources.length !== flows.length)
    throw new Error(
      'IMPLEMENTATION_MANIFEST_NEGATIVE_SOURCE: flow inventory differs',
    );
  for (const [flowIndex, { id, steps }] of flows.entries()) {
    const negative = negativeSources[flowIndex];
    if (negative) {
      const [failureStep, sourceFlow, sourceStep] = negative;
      if (
        !steps[failureStep] ||
        !flows[sourceFlow]?.steps[sourceStep] ||
        negativeSources[sourceFlow]
      )
        throw new Error(`IMPLEMENTATION_MANIFEST_NEGATIVE_SOURCE: ${id}`);
    }
    const seen = new Set<number>();
    for (const [occurrence, slice, checks, operation] of steps) {
      if (
        seen.has(occurrence) ||
        occurrence >= occurrenceIds.length ||
        !slices[slice] ||
        (operation === null
          ? !exposesRoot
          : !slices[slice].operations[operation]) ||
        checks >= obligationSets.length
      )
        throw new Error(`IMPLEMENTATION_MANIFEST_OCCURRENCE: ${id}`);
      seen.add(occurrence);
    }
  }
}

export function indexedImplementationOccurrence(
  { flows, occurrenceIds }: OccurrenceIndex,
  { flowId, occurrenceId }: ImplementationOccurrence,
) {
  return flows
    .find(({ id }) => id === flowId)
    ?.steps.find(([id]) => occurrenceIds[id] === occurrenceId);
}

export function indexedImplementationSlice(
  index: OccurrenceIndex,
  target: ImplementationOccurrence | { obligationId: string },
) {
  const obligation =
    'obligationId' in target
      ? acceptanceObligationOccurrence(target.obligationId)
      : undefined;
  const occurrence = 'obligationId' in target ? obligation : target;
  if (!occurrence) return undefined;
  const row = indexedImplementationOccurrence(index, occurrence);
  if (
    !row ||
    (obligation && !index.obligationSets[row[2]]!.includes(obligation.suffix))
  )
    return undefined;
  return row[1];
}

export function matchesIndexedImplementationOccurrences(
  { flows, occurrenceIds, obligationSets, negativeSources }: OccurrenceIndex,
  sliceIndex: number,
  data: ImplementationSlice['data'],
) {
  const expected = new Map<
    string,
    { routeId: string; checks: string[]; negativeOf?: ImplementationOccurrence }
  >();
  for (const { instance, obligations, routeId } of sliceOccurrences(data))
    expected.set(implementationOccurrenceKey(instance), {
      routeId,
      checks: obligationSuffixes(instance, obligations),
      negativeOf: 'negativeOf' in instance ? instance.negativeOf : undefined,
    });
  for (const [flowIndex, { id: flowId, steps }] of flows.entries()) {
    const negative = negativeSources[flowIndex];
    for (const [
      stepIndex,
      [occurrence, owner, checks, operation],
    ] of steps.entries()) {
      if (owner !== sliceIndex) continue;
      const key = implementationOccurrenceKey({
        flowId,
        occurrenceId: occurrenceIds[occurrence]!,
      });
      const occurrenceBinding = expected.get(key);
      if (negative && negative[0] === stepIndex) {
        const source = flows[negative[1]]!;
        if (
          occurrenceBinding?.negativeOf?.flowId !== source.id ||
          occurrenceBinding.negativeOf.occurrenceId !==
            occurrenceIds[source.steps[negative[2]]![0]]
        )
          return false;
      } else if (occurrenceBinding?.negativeOf) return false;
      const routeId =
        operation === null ? 'api.root' : data.operations[operation]?.routeId;
      if (
        occurrenceBinding?.routeId !== routeId ||
        !equalJsonData(occurrenceBinding?.checks, obligationSets[checks])
      )
        return false;
      expected.delete(key);
    }
  }
  return expected.size === 0;
}
