import { z } from 'zod';
import {
  acceptanceObligationOccurrence,
  acceptanceObligationPrefix,
  implementationOccurrenceKey,
  implementationPrefixObligations,
  type ImplementationOccurrence,
  type ImplementationSlice,
} from '@evidence/acceptance-compiler';
import { equalJsonData } from '@evidence/schema';

const index = z.int().nonnegative();
const names = z.array(z.string().min(1));
const step = z.tuple([
  index.describe('Index into occurrenceIds'),
  index.describe('Index into manifest slices'),
  index.describe('Index into obligationSets'),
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
});
type OccurrenceIndex = z.infer<typeof implementationOccurrenceIndexSchema>;

function* sliceOccurrences(data: ImplementationSlice['data']) {
  for (const instance of data.cases)
    yield { instance, obligations: instance.obligations };
  for (const instance of data.derivedPrefixes)
    yield {
      instance,
      obligations: implementationPrefixObligations(data, instance),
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
): OccurrenceIndex {
  const occurrenceIds: string[] = [];
  const obligationSets: string[][] = [];
  const occurrenceRefs = new Map<string, number>();
  const obligationRefs = new Map<string, number>();
  const flows = new Map<string, z.infer<typeof flow>>();
  for (const [sliceIndex, { data }] of slices.entries()) {
    for (const { instance, obligations } of sliceOccurrences(data)) {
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
      flow.steps.push([occurrence, sliceIndex, checks]);
    }
  }
  return { occurrenceIds, obligationSets, flows: [...flows.values()] };
}

export function validateImplementationOccurrenceIndex(
  { occurrenceIds, obligationSets, flows }: OccurrenceIndex,
  sliceCount: number,
) {
  if (
    new Set(occurrenceIds).size !== occurrenceIds.length ||
    new Set(flows.map(({ id }) => id)).size !== flows.length ||
    obligationSets.some((ids) => new Set(ids).size !== ids.length)
  )
    throw new Error(
      'IMPLEMENTATION_MANIFEST_OCCURRENCE: duplicate index entry',
    );
  for (const { id, steps } of flows) {
    const seen = new Set<number>();
    for (const [occurrence, slice, checks] of steps) {
      if (
        seen.has(occurrence) ||
        occurrence >= occurrenceIds.length ||
        slice >= sliceCount ||
        checks >= obligationSets.length
      )
        throw new Error(`IMPLEMENTATION_MANIFEST_OCCURRENCE: ${id}`);
      seen.add(occurrence);
    }
  }
}

export function indexedImplementationSlice(
  { flows, occurrenceIds, obligationSets }: OccurrenceIndex,
  target: ImplementationOccurrence | { obligationId: string },
) {
  const obligation =
    'obligationId' in target
      ? acceptanceObligationOccurrence(target.obligationId)
      : undefined;
  const occurrence = 'obligationId' in target ? obligation : target;
  if (!occurrence) return undefined;
  const flow = flows.find(({ id }) => id === occurrence.flowId);
  const row = flow?.steps.find(
    ([id]) => occurrenceIds[id] === occurrence.occurrenceId,
  );
  if (
    !row ||
    (obligation && !obligationSets[row[2]]!.includes(obligation.suffix))
  )
    return undefined;
  return row[1];
}

export function matchesIndexedImplementationOccurrences(
  { flows, occurrenceIds, obligationSets }: OccurrenceIndex,
  sliceIndex: number,
  data: ImplementationSlice['data'],
) {
  const expected = new Map<string, string[]>();
  for (const { instance, obligations } of sliceOccurrences(data))
    expected.set(
      implementationOccurrenceKey(instance),
      obligationSuffixes(instance, obligations),
    );
  for (const { id: flowId, steps } of flows) {
    for (const [occurrence, owner, checks] of steps) {
      if (owner !== sliceIndex) continue;
      const key = implementationOccurrenceKey({
        flowId,
        occurrenceId: occurrenceIds[occurrence]!,
      });
      if (!equalJsonData(expected.get(key), obligationSets[checks]))
        return false;
      expected.delete(key);
    }
  }
  return expected.size === 0;
}
