import { expect, it } from 'vitest';
import {
  createEvidenceTools,
  createInProcessMcpSession,
  type McpPatchInput,
} from '@evidence/mcp';
import {
  configForModelDirectory,
  workspacePaths,
  writeWorkspaceConfig,
} from '@evidence/model-io';
import { createEmptyDomainModel } from '@evidence/schema';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';
import {
  createInMemoryMcpClient,
  type FixtureOptions,
} from './inMemoryMcpClient.js';

it('rejects unknown model fixtures and ambiguous document sources', async () => {
  for (const fixture of ['', '../agreement', 'toString'])
    await expect(
      createInMemoryMcpClient({ fixture } as FixtureOptions),
    ).rejects.toThrow('Unknown eval fixture');
  await expect(
    createInMemoryMcpClient({
      fixture: 'agreement',
      document: createEmptyDomainModel(),
    }),
  ).rejects.toThrow('Supply either an eval fixture or a document');
  await expect(
    createInMemoryMcpClient({ document: null } as unknown as FixtureOptions),
  ).rejects.toThrow();
});

it('commits typed MCP writes in isolation and preserves revision on rejected batches', async () => {
  const host = await createInMemoryMcpClient({
    fixture: 'subscription',
  });
  const before = host.getSnapshot();
  const rename = createEvidenceTools(host).find(
    (tool) => tool.name === 'upsert_entities',
  );
  const publisher = before.document.entities.find(
    (entity) => entity.key === 'party.publisher',
  );
  if (!rename || !publisher) throw new Error('Missing rename fixture');
  expect(
    (
      await rename.run({
        entities: [
          {
            ref: publisher.id,
            key: 'party.editorial-house',
            label: '出版机构',
            name: 'Editorial House',
          },
        ],
      })
    ).isError,
  ).toBeFalsy();
  const after = host.getSnapshot();
  expect(after.revision).toBe(1);
  expect(after.history[0]?.operator).toBe('upsert_entities');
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
    (await createInMemoryMcpClient({ fixture: 'subscription' })).getSnapshot(),
  ).toEqual(before);
  const first = await host.runSensors();
  expect(first.report.blockCount).toBe(0);
  expect(await host.readModelDiagnostics({ method: 'run_sensors' })).toEqual({
    value: first.report,
  });
}, 20_000);

it('recomputes companion reads on model edits with the default workspace policy', async () => {
  const host = await createInMemoryMcpClient({ fixture: 'subscription' });
  const { document } = host.getSnapshot();
  const companion = document.readStories.find(({ prerequisites }) =>
    prerequisites?.some(({ storyId }) => storyId === 'fund-prepaid-account'),
  )!;
  const label = '预付费发行协议';
  await expect(
    host.commitOperator({
      operator: 'upsert_entities',
      rationale: 'Rename the prepaid account context',
      command: {
        operator: 'upsert_entities',
        input: { entities: [{ ref: companion.primaryContextRef, label }] },
      },
      baseline: document,
    }),
  ).resolves.toMatchObject({ success: true, revision: 1 });
  expect(host.getSnapshot().document.readStories).toContainEqual(
    expect.objectContaining({
      id: companion.id,
      origin: 'ai_derived',
      title: `查阅预付费账户开户与缴存 · ${label}`,
      steps: expect.arrayContaining([
        expect.objectContaining({ readKind: 'top_level_collection' }),
      ]),
    }),
  );
});

it('applies workspace delivery policy to eval writes and diagnostics', async () => {
  const workspaceRoot = await mkdtemp(join(tmpdir(), 'evidence-eval-policy-'));
  try {
    await writeWorkspaceConfig(workspaceRoot, {
      delivery: {
        auth: { scheme: 'none' },
        hypermedia: { exposeApiRoot: false, exposeTopLevelCollections: false },
      },
    });
    const source = await createInMemoryMcpClient({ fixture: 'subscription' });
    const seed = source.getSnapshot().document;
    const companion = seed.readStories.find(
      ({ origin }) => origin === 'ai_derived',
    )!;
    const read = companion.steps.find(
      ({ readKind }) => readKind === 'canonical_detail',
    )!;
    const otherReader = companion.steps.find(
      ({ targetEntityRef, actorRef }) =>
        targetEntityRef === read.targetEntityRef && actorRef !== read.actorRef,
    )!;
    seed.readStories.push({
      ...companion,
      id: 'read.restricted-funding',
      origin: 'authored',
      steps: [
        { ...read, sequence: 1, deniedActorRefs: [otherReader.actorRef] },
      ],
    });
    const host = await createInMemoryMcpClient({
      document: seed,
      workspaceRoot,
    });
    const { document, revision, baseDocument } = host.getSnapshot();
    expect(document.readStories).toEqual(seed.readStories);
    const { root: rootPath, model: modelRoot } = workspacePaths(workspaceRoot);
    const mcp = createInProcessMcpSession({
      rootPath,
      modelRoot,
      initial: { document, revision, baseDocument },
      getDeliveryPolicy: () => configForModelDirectory(modelRoot).delivery,
    });
    const request = {
      operator: 'upsert_entities',
      rationale: 'Rename the prepaid account context',
      command: {
        operator: 'upsert_entities',
        input: {
          entities: [
            { ref: companion.primaryContextRef, label: '预付费发行协议' },
          ],
        },
      },
      baseline: document,
    } satisfies McpPatchInput;
    const expected = await mcp.client.commitOperator(request);
    expect(expected).toMatchObject({
      success: true,
      revision: 1,
      diagnostics: [],
    });
    const result = await host.commitOperator(request);
    expect(result).toMatchObject({
      success: true,
      revision: expected.revision,
      diagnostics: expected.diagnostics,
    });
    const after = host.getSnapshot();
    expect(after).toEqual(mcp.getSnapshot());
    const updated = after.document.readStories.find(
      ({ id }) => id === companion.id,
    )!;
    const readKinds = updated.steps.map(({ readKind }) => readKind);
    expect(readKinds).not.toContain('top_level_collection');
    expect(readKinds).toContain('canonical_detail');
    const audit = { method: 'get_api_diff' } as const;
    const diagnostics = await host.readModelDiagnostics(audit);
    const authConflict = expect.objectContaining({
      code: 'API_READ_ROLE_CONFLICT',
      message: expect.stringContaining('需启用身份认证'),
    });
    expect(diagnostics).toMatchObject({
      value: { issues: expect.arrayContaining([authConflict]) },
    });
    expect(diagnostics).toEqual(await mcp.client.readModelDiagnostics(audit));
    const { report } = await host.runSensors();
    expect(report.documentRevision).toBe(expected.revision);
    expect(report.issues).toContainEqual(authConflict);
    expect(report.issues).toEqual((await mcp.runSensors()).report.issues);
    const { document: contract } = await host.previewOpenApiContract();
    expect(contract).toHaveProperty('paths');
    expect(contract).not.toHaveProperty(['paths', '/']);
    expect(await readdir(join(workspaceRoot, '.evidence'))).toEqual([
      'config.json',
    ]);
  } finally {
    await rm(workspaceRoot, { recursive: true, force: true });
  }
});

async function loadCase(file: string, id: string) {
  const cases = parse(
    await readFile(
      new URL(`../../promptfoo/cases/${file}.yaml`, import.meta.url),
      'utf8',
    ),
  ) as {
    description: string;
    vars: FixtureOptions & {
      request: string;
      checks: { requiredTools?: string[]; forbiddenTools?: string[] };
    };
  }[];
  const fixture = cases.find(({ description }) =>
    description.startsWith(`${id} `),
  );
  if (!fixture) throw new Error(`Missing fixture ${file}/${id}`);
  return fixture.vars;
}

it('keeps the property identifiable by a targeted read when the variation omits its address', async () => {
  const supplied = await loadCase('design-variation', 'DV01');
  const omitted = await loadCase('design-variation', 'DV02');
  expect(supplied.request).toContain('梧桐路 18 号');
  expect(omitted.request).not.toContain('梧桐路');
  expect(omitted.reviewRequest).toEqual(supplied.reviewRequest);
  const tools = createEvidenceTools(await createInMemoryMcpClient(omitted));
  const focus = await tools
    .find((tool) => tool.name === 'get_focus_context')!
    .run({});
  expect(focus.value).toMatchObject({
    sourceStoryTitle: '签订装修合同并验收施工',
    recommendedOperator: 'spawn_variation_story',
  });
  expect(focus.text).not.toContain('梧桐路');
  const bidding = await tools
    .find((tool) => tool.name === 'inspect_story')!
    .run({ storyId: 'design-bidding' });
  expect(bidding.value).toMatchObject({
    story: {
      fixtures: [{ values: { address: '梧桐路 18 号', area_sqm: 92 } }],
    },
  });
});

it('resolves the unloading deadline from the settlement flow prerequisite', async () => {
  const fixture = await loadCase('whatif', 'W02');
  const host = await createInMemoryMcpClient(fixture);
  const before = host.getSnapshot();
  const focus = createEvidenceTools(host).find(
    ({ name }) => name === 'get_focus_context',
  )!;
  expect((await focus.run({})).value).toMatchObject({
    whatIf: {
      flow: { id: 'on-time-settlement' },
      forkSource: { storyId: 'waybill-fulfillment', stepId: 'unload' },
      expectedItems: [{ label: '卸货送达回执', kind: 'confirmation' }],
    },
  });
  expect(host.getSnapshot()).toEqual(before);
});

it('rehearses late confirmation without authoring a negative story', async () => {
  const fixture = await loadCase('whatif', 'W05');
  const host = await createInMemoryMcpClient(fixture);
  const tools = createEvidenceTools(host);
  const run = (name: string, input: Record<string, unknown>) =>
    tools.find((tool) => tool.name === name)!.run(input);
  const before = host.getSnapshot();
  expect((await run('get_focus_context', {})).value).toMatchObject({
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

it('replays channel signing without clearing the four business review decisions', async () => {
  const fixture = await createInMemoryMcpClient({ fixture: 'agreement' });
  const document = structuredClone(fixture.getSnapshot().document);
  const signing = document.relationships.find(({ kind }) => kind === 'signs')!;
  document.relationships = document.relationships.filter(
    ({ id }) => id !== signing.id,
  );
  const story = document.stories.find(({ id }) => id === 'direct-order')!;
  const step = story.steps.find(
    ({ workObjectRef }) => workObjectRef === signing.targetRef,
  )!;
  const summaries = ['首款条款', '开通期限', '开通完成凭据', '退款范围'];
  document.assumptions = summaries.map((summary, index) => ({
    type: 'assumption',
    id: `assumption.review-${index + 1}`,
    category: 'pricing_and_derivation',
    impact: 'high',
    status: 'ai_assumed',
    summary,
    rationale: '口径等待业务方确认。',
    currentChoice: '按现有故事示例执行',
    alternatives: [
      {
        id: 'agreement',
        label: '以补充协议为准',
        businessEffect: '更新该步骤对应条款。',
      },
    ],
    targetRefs: [{ storyId: story.id, stepId: step.id }],
  }));
  const host = await createInMemoryMcpClient({ document });
  const tools = createEvidenceTools(host);
  const run = (name: string, input: Record<string, unknown>) =>
    tools.find((tool) => tool.name === name)!.run(input);
  const unresolved = async () =>
    (await host.runSensors()).report.issues
      .filter(({ code }) => code === 'ASSUMPTION_UNRESOLVED')
      .map(({ message }) => message)
      .sort();

  await expect(
    run('get_focus_context', {
      target: { kind: 'entities', nodeRefs: [] },
    }),
  ).rejects.toThrow();
  expect((await run('get_focus_context', {})).isError).toBeFalsy();
  await expect(
    run('upsert_relationships', {
      relationships: [
        {
          kind: 'signs',
          sourceRef: signing.sourceRef,
          targetRef: signing.targetRef,
          label: signing.label,
          terminalRemedyKind: 'arbitration',
        },
      ],
    }),
  ).resolves.toMatchObject({ isError: true });
  expect(
    (
      await run('upsert_relationships', {
        relationships: [
          {
            kind: 'signs',
            sourceRef: signing.sourceRef,
            targetRef: signing.targetRef,
          },
        ],
      })
    ).isError,
  ).toBeFalsy();
  expect(host.getSnapshot().document.relationships).toContainEqual(
    expect.objectContaining({
      kind: 'signs',
      sourceRef: signing.sourceRef,
      targetRef: signing.targetRef,
      label: '签约创建',
    }),
  );
  expect(await unresolved()).toEqual(summaries.sort());

  expect(
    (
      await run('resolve_assumptions', {
        resolutions: document.assumptions.map(({ id }) => ({
          action: 'confirm',
          id,
        })),
      })
    ).isError,
  ).toBeFalsy();
  expect(await unresolved()).toEqual([]);
}, 20_000);
