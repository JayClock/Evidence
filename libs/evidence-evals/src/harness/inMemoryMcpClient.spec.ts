import { expect, it } from 'vitest';
import { createEvidenceTools } from '@evidence-poc/evidence-mcp';
import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import {
  createInMemoryMcpClient,
  type FixtureOptions,
} from './inMemoryMcpClient.js';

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
  const bad = await host.commitOperator({
    operator: 'update_model_manifest',
    rationale: 'invalid entry context',
    command: {
      operator: 'update_model_manifest',
      input: { entryContextRefs: [publisher.id] },
    },
    baseline: after.document,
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
}, 20_000);

it('rehearses late confirmation without authoring a negative story', async () => {
  const cases = parse(
    await readFile(
      new URL('../../promptfoo/cases/whatif.yaml', import.meta.url),
      'utf8',
    ),
  ) as {
    description: string;
    vars: FixtureOptions;
  }[];
  const fixture = cases.find(({ description }) =>
    description.startsWith('W05 '),
  )!;
  const host = await createInMemoryMcpClient(fixture.vars);
  const tools = createEvidenceTools(host);
  const run = (name: string, input: Record<string, unknown>) =>
    tools.find((tool) => tool.name === name)!.run(input);
  const before = host.getSnapshot();
  expect((await run('get_canvas_focus_context', {})).value).toMatchObject({
    whatIf: {
      forkSource: {
        storyId: 'subscribe-and-open',
        stepId: 'bill',
        asOf: expect.any(String),
      },
      verdict: {
        attempts: [{ ok: false, status: 409, code: 'state.conflict' }],
      },
    },
  });
  expect(host.getSnapshot()).toEqual(before);
});
