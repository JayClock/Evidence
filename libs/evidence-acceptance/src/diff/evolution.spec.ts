import { procurementEvolution } from '@evidence/api/testing';
import { fixtureContract } from '@evidence/api/testing';
import { compareContracts } from './compareContracts.js';

const stages = procurementEvolution();

describe('procurement contract evolution', () => {
  it.each(stages.map((model, index) => [index + 1, model] as const))(
    'keeps stage %s immutable and reports no changes against itself',
    async (_stage, model) => {
      const original = structuredClone(model);
      const snapshot = fixtureContract(model);
      expect(
        snapshot.diagnostics.filter(({ severity }) => severity === 'error'),
      ).toEqual([]);
      const diff = await compareContracts(snapshot, snapshot);
      expect(diff.changes).toEqual([]);
      expect(diff.details).toEqual({});
      expect(diff.hasBreakingChanges).toBe(false);
      expect(model).toEqual(original);
    },
  );

  it('adds fulfillment branches without breaking existing operations', async () => {
    const result = await compareContracts(
      fixtureContract(stages[2]!),
      fixtureContract(stages[3]!),
    );
    expect(result.hasBreakingChanges, JSON.stringify(result.changes)).toBe(
      false,
    );
    expect(
      result.changes.filter((change) => change.id === 'endpoint-added'),
    ).toHaveLength(12);
  });

  it('reports removed operations and required input additions', async () => {
    const result = await compareContracts(
      fixtureContract(stages[3]!),
      fixtureContract(stages[4]!),
    );
    expect(result.hasBreakingChanges).toBe(true);
    expect(
      result.changes.some(
        (change) => change.level === 3 && change.path?.includes('delivery'),
      ),
    ).toBe(true);
    expect(
      result.changes.some(
        (change) => change.level === 3 && change.text.includes('total_amount'),
      ),
    ).toBe(true);
    expect(result.changelog).toContain('total_amount');
  });
});
