import { createAcceptanceModel } from '@evidence/api/testing';
import { buildSensorReport } from '@evidence/model-core';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import {
  createSensorsEngine,
  type SensorOutcome,
  type SensorsEngine,
} from '@evidence/sensors';
import { assert, expect, it, vi } from 'vitest';
import { createEvidenceTools, TOOL_NAMES } from '../server/toolset.js';
import { createInProcessMcpSession } from './inProcessMcpSession.js';

it('uses native offline execution evidence and never certifies a no-op as a write', async () => {
  const document = createAcceptanceModel();
  const story = { ...document.stories[0]!, title: '核对采购付款' };
  const session = createInProcessMcpSession({
    rootPath: '/repo',
    modelRoot: '/repo/.evidence/model',
    initial: { revision: 4, document },
    sensors: createSensorsEngine({ now: () => new Date(0) }),
  });
  const tools = createEvidenceTools(session.client);
  const write = tools.find(({ name }) => name === TOOL_NAMES.upsert_stories)!;
  const input = { stories: [{ kind: 'fulfillment', story }] };
  const saved = await write.run(input);
  expect(saved.value).toMatchObject({
    saveStatus: 'saved',
    submittedRevision: 5,
    check: { checkedRevision: 5 },
    rehearsals: [
      {
        storyId: story.id,
        totalSteps: story.steps.length,
        documentRevision: 5,
        kind: 'offline-replay',
      },
    ],
  });
  const unchanged = await tools
    .find(({ name }) => name === TOOL_NAMES.update_model_manifest)!
    .run({ name: document.manifest.name });
  expect(unchanged.value).toMatchObject({
    saveStatus: 'unchanged',
    submittedRevision: 5,
    replay: { status: 'not-applicable', targets: [] },
    agentConclusion: expect.stringMatching(/^没有模型变更。/),
  });
  expect(unchanged.value).not.toHaveProperty('rehearsals');
  expect(unchanged.value).not.toHaveProperty('receiptId');
});

it('extends the focused signing story and certifies only the committed chronological replay', async () => {
  const document = createAcceptanceModel();
  const story = document.stories[0];
  assert(story);
  const [request, confirmation] = story.steps.splice(1);
  document.readStories = [];
  const sign = story.steps[0];
  assert(sign && request && confirmation?.asOf);
  const session = createInProcessMcpSession({
    rootPath: '/repo',
    modelRoot: '/repo/.evidence/model',
    initial: { revision: 1, document },
    selection: () => ({
      kind: 'entities',
      primaryId: sign.workObjectRef,
      nodeIds: [sign.workObjectRef],
      attributeName: null,
    }),
  });
  const tools = createEvidenceTools(session.client);
  const tool = (name: string) => {
    const item = tools.find((tool) => tool.name === name);
    assert(item);
    return item;
  };
  const focus = await tool(TOOL_NAMES.focusContext).run({});
  const [candidate] = JSON.parse(focus.text).storyCandidates;
  const inspect = () => tool(candidate.read.tool).run(candidate.read.arguments);
  const extend = (asOf: string) =>
    tool(TOOL_NAMES.upsert_stories).run({
      stories: [
        {
          kind: 'fulfillment',
          storyId: candidate.storyId,
          steps: { upsert: [request, { ...confirmation, asOf }] },
        },
      ],
    });
  const rejected = await extend('2026-03-30T10:00:00Z');
  expect(rejected.isError).toBe(true);
  expect((await inspect()).value).toMatchObject({ story });
  const saved = await extend(confirmation.asOf);
  expect(saved.value).toMatchObject({
    saveStatus: 'saved',
    submittedRevision: 2,
    rehearsals: [{ storyId: story.id, totalSteps: 3, documentRevision: 2 }],
  });
  expect((await inspect()).value).toMatchObject({
    story: { id: story.id, steps: [sign, request, confirmation] },
  });
});

it('checks the saved flow after description edits and ID migration, not the retired ID', async () => {
  const document = createAcceptanceModel();
  const story = document.stories[0]!;
  const session = createInProcessMcpSession({
    rootPath: '/repo',
    modelRoot: '/repo/.evidence/model',
    initial: { revision: 1, document },
    sensors: createSensorsEngine({ now: () => new Date(0) }),
  });
  const tools = createEvidenceTools(session.client);
  const tool = (name: string) => tools.find((item) => item.name === name)!;
  const description = {
    type: story.type,
    id: story.id,
    description: '核对付款凭证',
  };
  const edit = await tool(TOOL_NAMES.upsert_stories).run({
    descriptions: [description],
  });
  expect(edit.value).toMatchObject({
    submittedRevision: 2,
    replay: { targets: [{ storyId: story.id, status: 'passed' }] },
  });
  const rename = {
    source: { kind: story.type, id: story.id },
    mode: 'id',
    newId: 'revised-payment',
  };
  const preview = await tool(TOOL_NAMES.previewFlowRename).run({ rename });
  const { previewRevision } = JSON.parse(preview.text);
  const migrated = await tool(TOOL_NAMES.rename_flow).run({
    rename,
    previewRevision,
  });
  expect(migrated.value).toMatchObject({
    submittedRevision: 3,
    replay: { targets: [{ storyId: rename.newId, status: 'passed' }] },
  });
});

const setup = () => {
  const sensors = vi.fn<SensorsEngine['runFullSensors']>();
  const session = createInProcessMcpSession({
    rootPath: '/repo',
    modelRoot: '/repo/.evidence/model',
    initial: { revision: 5, document: createProcurementModel() },
    sensors: { runFullSensors: sensors },
  });
  const client = {
    ...session.client,
    commitOperator: vi.fn<typeof session.client.commitOperator>(
      async (request) =>
        session.commitPatch(request, session.snapshot()!.revision, 'agent')
          .result,
    ),
  };
  // A stateless MCP request reconstructs its registry, but not the host session.
  const run = (name: string, input: Record<string, unknown>) =>
    createEvidenceTools(client)
      .find((entry) => entry.name === name)!
      .run(input);
  const story = createPaymentStory();
  const full = {
    storyId: story.id,
    compiledPrefixLength: story.steps.length,
    totalSteps: story.steps.length,
  };
  return { sensors, session, client, run, full, story };
};

it('does not promote a local session receipt when durable operation evidence is unknown', async () => {
  const { session, client, run, story, sensors } = setup();
  client.commitOperator.mockImplementationOnce(async (request) => {
    const { result } = session.commitPatch(request, 5, 'agent');
    expect(result.receipt?.saveStatus).toBe('saved');
    return {
      ...result,
      operation: {
        operationId: 'in-flight',
        status: 'unknown',
        reason: 'COMMIT_EVIDENCE_MISSING',
      },
    };
  });
  const result = await run(TOOL_NAMES.upsert_stories, {
    stories: [{ kind: 'fulfillment', story }],
  });
  expect(result.value).toMatchObject({
    saveStatus: 'unknown',
    checkStatus: 'unavailable',
    replay: { status: 'unverified' },
    agentConclusion: expect.stringContaining('未确认写入结果'),
  });
  expect(result.text).not.toContain('"saved"');
  expect(sensors).not.toHaveBeenCalled();
});

it('rechecks through a fresh registry without writing or accepting fabricated, stale or unrelated evidence', async () => {
  const { sensors, run, full, story, client } = setup();
  const report = buildSensorReport({});
  sensors.mockRejectedValueOnce(
    new Error('private model content: /internal/authoring.yml'),
  );
  const write = await run(TOOL_NAMES.upsert_stories, {
    stories: [{ kind: 'fulfillment', story }],
  });
  const { receiptId } = JSON.parse(write.text) as { receiptId: string };
  expect(write.value).toMatchObject({
    saveStatus: 'saved',
    submittedRevision: 6,
    checkStatus: 'unavailable',
    check: {
      stage: 'post-save',
      checkedRevision: null,
      reasonCode: 'check-error',
      retryable: true,
    },
  });
  expect(write.text).not.toMatch(/private model content|authoring\.yml/);

  await expect(
    run(TOOL_NAMES.runSensors, { receiptId, agentConclusion: '全部回放通过' }),
  ).rejects.toThrow();
  await expect(
    run(TOOL_NAMES.runSensors, { receiptId, scope: 'context.procurement' }),
  ).rejects.toThrow();
  expect(
    (
      await run(TOOL_NAMES.runSensors, {
        receiptId: '0fc78038-185e-4932-9ef7-9f64fa160bf6',
      })
    ).value,
  ).toMatchObject({
    check: { reasonCode: 'receipt-not-found', retryable: false },
    replay: { status: 'unverified' },
  });
  expect(sensors).toHaveBeenCalledOnce();
  const stale = {
    ...report,
    documentRevision: 5,
    storyRehearsals: [full],
    agentConclusion: '全部回放通过',
  };
  sensors.mockResolvedValueOnce({ report: stale });
  const old = await run(TOOL_NAMES.runSensors, { receiptId });
  expect(old.value).toMatchObject({
    receiptId,
    saveStatus: 'saved',
    submittedRevision: 6,
    checkStatus: 'unavailable',
    check: {
      stage: 'recheck',
      checkedRevision: 5,
      reasonCode: 'revision-mismatch',
      retryable: true,
    },
    replay: { status: 'unverified' },
  });
  expect(old.value).not.toHaveProperty('rehearsals');
  expect(old.text).not.toContain('全部回放通过');

  sensors.mockResolvedValueOnce({
    report: {
      ...report,
      storyRehearsals: [{ ...full, storyId: 'other-story' }],
    },
  });
  expect((await run(TOOL_NAMES.runSensors, { receiptId })).value).toMatchObject(
    {
      checkStatus: 'no-blockers',
      replay: {
        status: 'unverified',
        targets: [{ storyId: story.id, status: 'unverified' }],
      },
    },
  );

  sensors.mockResolvedValueOnce({
    report: {
      ...report,
      storyRehearsals: [full, { ...full, compiledPrefixLength: 1 }],
    },
  });
  expect(
    (await run(TOOL_NAMES.runSensors, { receiptId })).value,
  ).not.toHaveProperty('rehearsals');

  // A report can prove an offline replay and still block delivery for other reasons.
  const blocker = {
    source: 'audit_api',
    severity: 'block',
    issueId: 'block',
    code: 'DELIVERY_BLOCK',
    title: '交付受阻',
    message: '交付口径尚未确认。',
  } as const;
  sensors.mockResolvedValue({
    report: { ...report, issues: [blocker], storyRehearsals: [full, full] },
  });
  const recovered = await run(TOOL_NAMES.runSensors, { receiptId });
  expect(recovered.value).toMatchObject({
    receiptId,
    saveStatus: 'saved',
    checkStatus: 'blocked',
    check: {
      stage: 'recheck',
      checkedRevision: 6,
      reasonCode: 'blocking-issues',
    },
    replay: {
      status: 'passed',
      targets: [{ storyId: story.id, status: 'passed' }],
    },
    rehearsals: [
      {
        storyId: story.id,
        totalSteps: full.totalSteps,
        documentRevision: 6,
        kind: 'offline-replay',
      },
    ],
    agentConclusion: expect.stringMatching(
      /已保存.*检查发现阻断.*均已完成离线回放.*不代表真实 HTTP 验收通过/,
    ),
  });
  expect(await run(TOOL_NAMES.runSensors, { receiptId })).toEqual(recovered);
  expect(client.commitOperator).toHaveBeenCalledOnce();
  expect(await client.getModelHistory({})).toMatchObject({
    revision: 6,
    total: 1,
  });
});

it('does not attribute a late check or a reused revision to a different write', async () => {
  const { sensors, session, run, full, story } = setup();
  const report = { ...buildSensorReport({}), storyRehearsals: [full] };
  const ready = Promise.withResolvers<void>();
  const late = Promise.withResolvers<SensorOutcome>();
  sensors.mockResolvedValue({ report });
  sensors.mockImplementationOnce(() => {
    ready.resolve();
    return late.promise;
  });
  const rollback = session.beginBatch();
  const first = run(TOOL_NAMES.upsert_stories, {
    stories: [{ kind: 'fulfillment', story }],
  });
  await ready.promise;
  rollback(false);
  const newer = await run(TOOL_NAMES.upsert_stories, {
    stories: [
      { kind: 'fulfillment', story: { ...story, title: '经核对的采购付款' } },
    ],
  });
  late.resolve({ report });
  const old = await first;
  const { receiptId } = JSON.parse(old.text) as { receiptId: string };
  expect(old.value).toMatchObject({
    saveStatus: 'staged',
    submittedRevision: 6,
    checkStatus: 'unavailable',
    check: {
      checkedRevision: 6,
      reasonCode: 'receipt-superseded',
      retryable: false,
    },
    replay: { status: 'unverified' },
  });
  expect(old.value).not.toHaveProperty('rehearsals');
  expect(newer.value).toMatchObject({
    submittedRevision: 6,
    replay: { status: 'passed' },
  });
  expect((await run(TOOL_NAMES.runSensors, { receiptId })).value).toMatchObject(
    {
      check: { reasonCode: 'receipt-superseded', retryable: false },
      replay: { status: 'unverified' },
    },
  );
  expect(sensors).toHaveBeenCalledTimes(2);
});

it('does not count failed sensors as business blockers or expose their message', async () => {
  const { sensors, run, story } = setup();
  sensors.mockResolvedValue({
    report: {
      ...buildSensorReport({ unavailableSensors: ['audit_api'] }),
      issues: [
        {
          source: 'audit_api',
          severity: 'block',
          issueId: 'technical',
          code: 'SENSOR_UNAVAILABLE',
          title: '技术异常',
          message:
            'stack at /private/story.yml, model contains confidential values',
        },
      ],
    },
  });
  const result = await run(TOOL_NAMES.upsert_stories, {
    stories: [{ kind: 'fulfillment', story }],
  });
  expect(result.value).toMatchObject({
    saveStatus: 'saved',
    checkStatus: 'unavailable',
    check: {
      checkedRevision: 6,
      reasonCode: 'sensors-unavailable',
      retryable: true,
    },
    sensorBlockers: { blockCount: 0, issues: [], unavailable: true },
  });
  expect(result.text).not.toMatch(/\/private|confidential/);
});
