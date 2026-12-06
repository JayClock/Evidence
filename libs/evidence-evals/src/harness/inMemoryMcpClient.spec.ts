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

it('rehearses and records the late-confirmation capability case through the MCP tools', async () => {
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
  const { whatIf } = await host.getAppState();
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
  const { forkSource, verdict } = whatIf!;
  const attempt = verdict!.attempts![0]!;
  const authored = host
    .getSnapshot()
    .document.stories.find(({ id }) => id === 'unpaid-at-deadline')!
    .steps.at(-1)!;
  expect(
    await run('fork_story', {
      id: 'late-confirmation-rejection',
      title: '超时确认拒收',
      kind: 'negative',
      forkedFrom: forkSource,
      steps: [
        {
          ...authored,
          workObjectRef: attempt.entityRef,
          asOf: forkSource.asOf,
          basedOn: [`${forkSource.storyId}#${forkSource.stepId}`],
          expectedStatus: attempt.status,
          expect: { '$.code': attempt.code },
          narration:
            '订阅方尝试登记到账确认。账单已经过期，这次确认预期不予受理。',
        },
      ],
    }),
  ).toMatchObject({
    value: { success: true, createdIds: ['late-confirmation-rejection'] },
  });
  expect((await run('run_sensors', {})).value).toMatchObject({ blockCount: 0 });
});
