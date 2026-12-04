import { expect, it } from 'vitest';
import { createEvidenceTools } from '@evidence-poc/evidence-mcp';
import { createInMemoryMcpClient } from './inMemoryMcpClient.js';

it('commits typed MCP writes in isolation and preserves revision on rejected batches', async () => {
  const host = await createInMemoryMcpClient({
    example: 'column-subscription',
  });
  const before = host.getSnapshot();
  const rename = createEvidenceTools(host).find(
    (tool) => tool.name === 'rename_entity',
  );
  const publisher = before.document.entities.find(
    (entity) => entity.key === 'party.publisher',
  );
  if (!rename || !publisher) throw new Error('Missing rename fixture');
  expect(
    (
      await rename.run({
        entityId: publisher.id,
        key: 'party.editorial-house',
        label: '出版机构',
        name: 'Editorial House',
      })
    ).isError,
  ).toBeFalsy();
  const after = host.getSnapshot();
  expect(after.revision).toBe(1);
  expect(after.history[0]?.operator).toBe('rename_entity');
  expect(
    after.document.stories[0]?.fixtures?.find((f) => f.id === 'register-column')
      ?.pathParameters,
  ).toEqual({ houseId: { stepRef: 'register-publisher', jsonpath: '$.id' } });
  const bad = await host.applyModelPatch({
    operator: 'apply_model_patch',
    rationale: 'invalid',
    patches: [{ op: 'remove', path: '/entities/0' }],
  });
  expect(bad).toMatchObject({
    success: false,
    revision: 1,
    diagnostics: [{ severity: 'block' }],
  });
  expect(host.getSnapshot()).toEqual(after);
  expect(
    (
      await createInMemoryMcpClient({ example: 'column-subscription' })
    ).getSnapshot(),
  ).toEqual(before);
  const first = await host.runSensors();
  expect(first.report.blockCount).toBe(0);
  expect(await host.readModelDiagnostics({ method: 'run_sensors' })).toEqual({
    value: first.report,
  });
});
