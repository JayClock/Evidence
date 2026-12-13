import { expect, it } from 'vitest';
import { stableTopologicalOrder } from './topologicalOrder.js';

function referenceOrder(
  graph: ReadonlyMap<number, ReadonlySet<number>>,
  compare: (a: number, b: number) => number,
) {
  const pending = new Set([
    ...graph.keys(),
    ...[...graph.values()].flatMap((targets) => [...targets]),
  ]);
  const isReady = (node: number) =>
    graph.has(node) &&
    ![...pending].some((source) => graph.get(source)?.has(node));
  const ready = [...pending].filter(isReady);
  const ordered: number[] = [];
  while (ready.length) {
    const node = ready.sort((a, b) => compare(b, a)).pop()!;
    pending.delete(node);
    ordered.push(node);
    for (const target of graph.get(node)!)
      if (isReady(target)) ready.push(target);
  }
  return [...ordered, ...[...pending].sort(compare)];
}

it('matches the ordering specification for every directed graph on three nodes', () => {
  for (const nodes of [
    [0, 1, 2],
    [2, 1, 0],
    [1, 2, 0],
  ]) {
    for (let edges = 0; edges < 2 ** 9; edges++) {
      const graph = new Map(
        nodes.map((source) => [
          source,
          new Set(
            nodes.filter((target) => edges & (1 << (source * 3 + target))),
          ),
        ]),
      );
      for (const compare of [
        (a: number, b: number) => a - b,
        (a: number, b: number) => (a % 2) - (b % 2),
        () => 0,
      ]) {
        expect(
          stableTopologicalOrder(graph, compare),
          `${nodes}/${edges}`,
        ).toEqual(referenceOrder(graph, compare));
      }
    }
  }
});

it('keeps undeclared targets and vertices blocked by cycles in the fallback order', () => {
  const graph = new Map([
    [0, new Set([0, 1])],
    [1, new Set<number>()],
    [2, new Set([3])],
  ]);
  expect(stableTopologicalOrder(graph, (a, b) => a - b)).toEqual([2, 0, 1, 3]);
});

it('bounds comparisons when each emitted vertex replenishes a wide frontier', () => {
  const width = 2_000;
  const graph = new Map(
    Array.from({ length: width * 2 }, (_, node) => [
      node,
      new Set(node < width ? [node + width] : []),
    ]),
  );
  let comparisons = 0;
  const order = stableTopologicalOrder(graph, (a, b) => {
    comparisons++;
    return a - b;
  });
  expect(order).toEqual([...graph.keys()]);
  expect(comparisons).toBeLessThan(
    3 * graph.size * Math.ceil(Math.log2(graph.size)),
  );
});
