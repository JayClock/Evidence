import { expect, it } from 'vitest';
import { createAcceptanceModel } from '@evidence/api/testing';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import { planRun } from './protocol.js';

const projection = projectAcceptanceTests(createAcceptanceModel());
const template = projection.flows[0]!;
const options = {
  concurrency: 3,
  timeoutMs: 1000,
  strictDrift: true,
  targetUrl: 'http://localhost',
  stubMap: new Map(),
};

it('preserves the nearest selected ancestor in every subset of a branching lineage', () => {
  const edges = [undefined, '0', '0', '1', '1', '2', '4'];
  const all = edges.map((parentFlowId, index) => ({
    ...template,
    id: String(index),
    parentFlowId,
  }));
  const parents = new Map(
    all.map(({ id, parentFlowId }) => [id, parentFlowId]),
  );
  for (let mask = 0; mask < 2 ** all.length; mask++) {
    const flows = all.filter((_, index) => mask & (1 << index));
    const plan = planRun({ ...projection, flows }, { ...options, parents });
    expect(plan.ancestors).toEqual(
      flows.map(({ parentFlowId }) => {
        for (let id = parentFlowId; id !== undefined; id = parents.get(id)) {
          const index = flows.findIndex((flow) => flow.id === id);
          if (index >= 0) return index;
        }
        return undefined;
      }),
    );
  }
});

it('rejects a cycle in the ancestry of omitted flows', () => {
  const flows = [{ ...template, parentFlowId: 'a' }];
  const parents = new Map([
    ['a', 'b'],
    ['b', 'a'],
  ]);
  expect(() =>
    planRun({ ...projection, flows }, { ...options, parents }),
  ).toThrow("Cyclic acceptance flow ancestry at 'a'");
});

it('rejects a selected parent that follows its child', () => {
  expect(() =>
    planRun(
      {
        ...projection,
        flows: [
          { ...template, id: 'child', parentFlowId: 'parent' },
          { ...template, id: 'parent' },
        ],
      },
      options,
    ),
  ).toThrow("Parent flow 'parent' must precede 'child'");
});
