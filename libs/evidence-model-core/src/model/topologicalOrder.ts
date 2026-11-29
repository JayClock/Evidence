/** Emit each node before its successors. Ties and unresolved cycles use the same priority. */
export function stableTopologicalOrder<T>(
  successors: ReadonlyMap<T, ReadonlySet<T>>,
  compare: (a: T, b: T) => number,
): T[] {
  const inDegree = new Map(Array.from(successors.keys(), (node) => [node, 0]));
  for (const targets of successors.values())
    for (const target of targets)
      inDegree.set(target, inDegree.get(target)! + 1);

  const highestLast = (a: T, b: T) => compare(b, a);
  const ready = [...successors.keys()]
    .filter((node) => inDegree.get(node) === 0)
    .sort(highestLast);
  const ordered: T[] = [];
  while (ready.length) {
    const node = ready.pop()!;
    ordered.push(node);
    inDegree.delete(node);
    const previousSize = ready.length;
    for (const target of successors.get(node)!) {
      const count = inDegree.get(target)! - 1;
      inDegree.set(target, count);
      if (count === 0) ready.push(target);
    }
    if (ready.length > previousSize) ready.sort(highestLast);
  }
  return ordered.concat([...inDegree.keys()].sort(compare));
}
