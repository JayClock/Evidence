import { expect, it } from 'vitest';
import { createEvidenceTools } from '@evidence/mcp';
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
  const subscription = after.document.stories.find(
    ({ id }) => id === 'subscribe-core',
  );
  expect(
    subscription?.fixtures?.find((f) => f.id === 'register-column')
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

async function loadCase(file: string, id: string) {
  const cases = parse(
    await readFile(
      new URL(`../../promptfoo/cases/${file}.yaml`, import.meta.url),
      'utf8',
    ),
  ) as {
    description: string;
    vars: FixtureOptions & {
      checks: { requiredTools?: string[]; forbiddenTools?: string[] };
    };
  }[];
  const fixture = cases.find(({ description }) =>
    description.startsWith(`${id} `),
  );
  if (!fixture) throw new Error(`Missing fixture ${file}/${id}`);
  return fixture.vars;
}

it('rehearses late confirmation without authoring a negative story', async () => {
  const fixture = await loadCase('whatif', 'W05');
  const host = await createInMemoryMcpClient(fixture);
  const tools = createEvidenceTools(host);
  const run = (name: string, input: Record<string, unknown>) =>
    tools.find((tool) => tool.name === name)!.run(input);
  const before = host.getSnapshot();
  expect((await run('get_canvas_focus_context', {})).value).toMatchObject({
    whatIf: {
      forkSource: {
        storyId: 'subscribe-core',
        stepId: 'bill-1',
        asOf: expect.any(String),
      },
      verdict: {
        attempts: [{ ok: false, status: 409, code: 'state.conflict' }],
      },
    },
  });
  expect(host.getSnapshot()).toEqual(before);
});

it.each([
  {
    file: 'routing',
    id: 'R09',
    name: 'inspect_story',
    input: { storyId: 'subscribe-core' },
    expected: {
      story: { title: '订阅、确认到账与开通' },
      resolved: {
        fixtures: [
          { id: 'register-publisher' },
          { id: 'register-column' },
          { id: 'register-chapter' },
        ],
      },
    },
  },
  {
    file: 'clarification',
    id: 'C09',
    name: 'search_model_entities',
    input: { query: '商品询价书' },
    expected: {
      total: 1,
      items: [
        { key: 'rfp.inquiry', id: 'c63aa53d-78a7-5476-b9f8-ea0ecdef5d46' },
      ],
    },
  },
  {
    file: 'whatif',
    id: 'W06',
    name: 'evaluate_rule_or_scenario',
    input: {
      mode: 'rule',
      ruleId: 'rule.prepaid-deduction-bill',
      inputs: { req: { bill_id: 'bill-demo' } },
    },
    expected: {
      inputRefs: [{ attribute: 'bill_id', binding: 'req' }],
      execution: { value: 'bill-demo' },
    },
  },
])(
  'offers a targeted read for $id without mutation',
  async ({ file, id, name, input, expected }) => {
    const fixture = await loadCase(file, id);
    const host = await createInMemoryMcpClient(fixture);
    const tools = createEvidenceTools(host);
    const tool = tools.find((candidate) => candidate.name === name);
    expect(tool?.annotations.readOnlyHint).toBe(true);
    expect(fixture.checks.requiredTools).toContain(name);
    expect(fixture.checks.forbiddenTools).toContain('get_domain_model');
    const before = host.getSnapshot();
    expect(await tool!.run(input)).toMatchObject({ value: expected });
    expect(host.getSnapshot()).toEqual(before);
  },
);

it.each(['D01', 'D02', 'D03'])(
  'runs the read-only tools for the domain boundary fixture %s',
  async (id) => {
    const fixture = await loadCase('domain', id);
    const host = await createInMemoryMcpClient(fixture);
    const before = host.getSnapshot();
    const tools = createEvidenceTools(host);
    for (const name of fixture.checks.requiredTools ?? []) {
      const tool = tools.find((item) => item.name === name)!;
      expect(tool.annotations.readOnlyHint).toBe(true);
      expect((await tool.run({})).value).toBeInstanceOf(Array);
    }
    expect(host.getSnapshot()).toEqual(before);
  },
);
