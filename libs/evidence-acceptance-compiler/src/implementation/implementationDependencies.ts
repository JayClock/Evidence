import { digestOf } from '@evidence/model-core';

export interface ImplementationBatch {
  id: string;
  sliceKeys: string[];
  dependsOn: string[];
}

/** Walk reverse edges in one snapshot. The returned set includes the roots. */
export function reverseImplementationClosure(
  entries: Iterable<{ sliceKey: string; dependsOn: readonly string[] }>,
  roots: readonly string[],
) {
  const reverse = new Map<string, string[]>();
  for (const { sliceKey, dependsOn } of entries) {
    for (const dependency of dependsOn) {
      const dependents = reverse.get(dependency);
      if (dependents) dependents.push(sliceKey);
      else reverse.set(dependency, [sliceKey]);
    }
  }
  const reached = new Set(roots);
  for (const key of reached) {
    for (const dependent of reverse.get(key) ?? []) reached.add(dependent);
  }
  return reached;
}

/** Condense strongly connected implementation prerequisites, in prerequisite-first order. */
export function implementationBatches(
  graph: ReadonlyMap<string, readonly string[]>,
): ImplementationBatch[] {
  const indexes = new Map<string, number>();
  const lows = new Map<string, number>();
  const stack: string[] = [];
  const active = new Set<string>();
  const batchOf = new Map<string, string>();
  const batches: ImplementationBatch[] = [];
  function visit(key: string) {
    const index = indexes.size;
    indexes.set(key, index);
    lows.set(key, index);
    stack.push(key);
    active.add(key);
    for (const dependency of graph.get(key)!) {
      if (dependency === key || !graph.has(dependency))
        throw new Error(`SLICE_DEPENDENCY: ${key} -> ${dependency}`);
      if (!indexes.has(dependency)) {
        visit(dependency);
        lows.set(key, Math.min(lows.get(key)!, lows.get(dependency)!));
      } else if (active.has(dependency)) {
        lows.set(key, Math.min(lows.get(key)!, indexes.get(dependency)!));
      }
    }
    if (lows.get(key) !== index) return;
    const sliceKeys: string[] = [];
    for (let member = stack.pop()!; ; member = stack.pop()!) {
      active.delete(member);
      sliceKeys.push(member);
      if (member === key) break;
    }
    sliceKeys.sort();
    const id = `batch-${digestOf(sliceKeys).slice(7)}`;
    for (const member of sliceKeys) batchOf.set(member, id);
    const dependsOn = [
      ...new Set(
        sliceKeys.flatMap((member) =>
          graph
            .get(member)!
            .map((dependency) => batchOf.get(dependency)!)
            .filter((batch) => batch !== id),
        ),
      ),
    ].sort();
    batches.push({ id, sliceKeys, dependsOn });
  }
  for (const key of [...graph.keys()].sort()) if (!indexes.has(key)) visit(key);
  return batches;
}
