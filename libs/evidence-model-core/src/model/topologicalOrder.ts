/** Emit each node before its successors. Ties and unresolved cycles use the same priority. */
export function stableTopologicalOrder<T>(
  successors: ReadonlyMap<T, ReadonlySet<T>>,
  compare: (a: T, b: T) => number,
): T[] {
  const inDegree = new Map(Array.from(successors.keys(), (node) => [node, 0]));
  for (const targets of successors.values())
    for (const target of targets)
      inDegree.set(target, (inDegree.get(target) ?? Infinity) + 1);

  // Keep ready nodes in a min-heap. Equal priorities keep the previous
  // ordering, where the most recently enqueued node was popped first.
  type Entry = { node: T; arrival: number };
  const ready: Entry[] = [];
  let arrival = 0;
  const precedes = (a: Entry, b: Entry) =>
    (compare(a.node, b.node) || b.arrival - a.arrival) < 0;
  const enqueue = (node: T) => {
    const entry = { node, arrival: arrival++ };
    let i = ready.length;
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (!precedes(entry, ready[parent]!)) break;
      ready[i] = ready[parent]!;
      i = parent;
    }
    ready[i] = entry;
  };
  const dequeue = () => {
    const first = ready[0]!;
    const last = ready.pop()!;
    if (ready.length) {
      let i = 0;
      while (i * 2 + 1 < ready.length) {
        let child = i * 2 + 1;
        if (
          child + 1 < ready.length &&
          precedes(ready[child + 1]!, ready[child]!)
        )
          child++;
        if (!precedes(ready[child]!, last)) break;
        ready[i] = ready[child]!;
        i = child;
      }
      ready[i] = last;
    }
    return first.node;
  };

  for (const node of successors.keys())
    if (inDegree.get(node) === 0) enqueue(node);
  const ordered: T[] = [];
  while (ready.length) {
    const node = dequeue();
    ordered.push(node);
    inDegree.delete(node);
    for (const target of successors.get(node)!) {
      const count = inDegree.get(target)! - 1;
      inDegree.set(target, count);
      if (count === 0) enqueue(target);
    }
  }
  return ordered.concat([...inDegree.keys()].sort(compare));
}
