import { expect, it } from 'vitest';
import {
  createEmptyDomainModel,
  type ContextEntityAST,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  domainHierarchy,
  indexDomainHierarchies,
  rootedAggregateRefs,
} from '../queries/domainHierarchy.js';
import { strictValidateDomainModel } from '../validation/strictValidate.js';
import { aggregatePaths } from './aggregatePaths.js';

const id = (n: number) =>
  `c0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function hierarchy(
  size: number,
  edges: readonly (readonly [number, number])[],
  roots?: number[],
) {
  const context: ContextEntityAST = {
    type: 'entity',
    id: id(0),
    category: 'context',
    kind: 'domain',
    key: 'context.catalogue',
    name: 'Catalogue',
    label: 'Catalogue',
    ...(roots && { rootRefs: roots.map(id) }),
  };
  const document: DomainModelDocument = {
    ...createEmptyDomainModel({ entryContextRefs: [context.id] }),
    entities: [
      context,
      ...Array.from({ length: size }, (_, i) => ({
        type: 'entity' as const,
        id: id(i + 1),
        category: 'participant' as const,
        kind: 'thing' as const,
        contextRef: context.id,
        key: `thing.node-${i + 1}`,
        name: `Node ${i + 1}`,
        label: `Node ${i + 1}`,
      })),
    ],
    relationships: edges.map(([source, target], i) => ({
      type: 'relationship',
      id: `edge-${i + 1}`,
      kind: 'references',
      sourceRef: id(source),
      targetRef: id(target),
      label: 'Parent',
    })),
  };
  return { context, document };
}

it('finds exactly the participants with a unique rooted ancestry in every three-node graph', () => {
  const nodes = [1, 2, 3];
  const possibleEdges = nodes.flatMap((source) =>
    nodes.map((target) => [source, target] as const),
  );
  for (let mask = 0; mask < 2 ** possibleEdges.length; mask++) {
    const edges = possibleEdges.filter((_, i) => mask & (1 << i));
    for (let rootMask = -1; rootMask < 2 ** nodes.length; rootMask++) {
      const roots =
        rootMask === -1
          ? undefined
          : nodes.filter((_, i) => rootMask & (1 << i));
      const { document, context } = hierarchy(nodes.length, edges, roots);
      const parentsOf = (node: number) =>
        edges.filter(([source]) => source === node).map(([, target]) => target);
      const reachable = new Map(
        (roots ?? nodes.filter((node) => !parentsOf(node).length)).map(
          (node) => [node, [id(node)]],
        ),
      );
      // Compute the least fixed point of root membership independently of traversal order.
      for (const _ of nodes) {
        for (const node of nodes) {
          const parents = parentsOf(node);
          const parent = reachable.get(parents[0]!);
          if (!reachable.has(node) && parents.length === 1 && parent)
            reachable.set(node, [...parent, id(node)]);
        }
      }
      expect(aggregatePaths(document, context), `${mask}/${rootMask}`).toEqual(
        new Map([...reachable].map(([node, path]) => [id(node), path])),
      );
    }
  }
});

it('handles a deep cycle as a validation issue without deriving writable paths', () => {
  const size = 12_000;
  const { context, document } = hierarchy(
    size + 1,
    Array.from(
      { length: size },
      (_, i) => [i + 1, ((i + 1) % size) + 1] as const,
    ),
    [size + 1],
  );
  expect(aggregatePaths(document, context)).toEqual(
    new Map([[id(size + 1), [id(size + 1)]]]),
  );
  expect(strictValidateDomainModel(document)).toMatchObject({
    valid: false,
    issues: [
      expect.objectContaining({
        code: 'entity.domainHierarchy.cycle',
        objectId: id(1),
      }),
    ],
  });
});

it('validates a deep declared hierarchy using only one record per participant', () => {
  const size = 12_000;
  const { document, context } = hierarchy(
    size,
    Array.from({ length: size - 1 }, (_, i) => [i + 2, i + 1] as const),
    [1],
  );
  const rooted = rootedAggregateRefs(indexDomainHierarchies(document)(context));
  expect(rooted.size).toBe(size);
  for (let i = 2; i <= size; i++)
    expect(rooted.get(id(i))).toEqual({ rootRef: id(1), parentRef: id(i - 1) });
  expect(strictValidateDomainModel(document).issues).toEqual([]);
});

it('preserves context membership and edge order even when draft IDs overlap', () => {
  const { document, context } = hierarchy(
    4,
    [
      [4, 1],
      [2, 1],
      [4, 2],
      [1, 3],
      [3, 4],
      [4, 1],
    ],
    [1],
  );
  const [a, b, c, d] = document.entities.slice(1);
  const other = {
    ...context,
    id: id(5),
    key: 'context.other',
    rootRefs: undefined,
  };
  for (let mask = 0; mask < 16; mask++) {
    const shared = [a!, b!, c!, d!].filter((_, j) => mask & (1 << j));
    const model = {
      ...document,
      entities: [
        ...document.entities,
        other,
        ...shared.map((entity) => ({ ...entity, contextRef: other.id })),
      ],
    };
    for (const relationships of [
      model.relationships,
      model.relationships.toReversed(),
    ]) {
      const draft = { ...model, relationships };
      const indexed = indexDomainHierarchies(draft);
      for (const selected of [context, other]) {
        const result = indexed(selected);
        const expected = domainHierarchy(draft, selected);
        const entries = ({ parents }: typeof result) =>
          [...parents].map(([child, refs]) => [child, [...refs]]);
        expect(result.roots).toEqual(expected.roots);
        expect(entries(result)).toEqual(entries(expected));
      }
    }
  }
});
