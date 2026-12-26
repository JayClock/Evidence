import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { composeEvidenceSystemPrompt, WORKFLOW_PROMPT } from '@evidence/agent';
import { createEvidenceTools, TOOL_NAMES } from '@evidence/mcp';
import { expect, it, vi } from 'vitest';
import { parse } from 'yaml';
import {
  createInMemoryMcpClient,
  type FixtureOptions,
} from '../harness/inMemoryMcpClient.js';
import { gradeSensors, type CaseChecks } from '../graders/sensorAssertions.js';
import EvidenceProvider, { type EvidenceMetadata } from './evidenceProvider.js';
import sensorAssert from './sensorAssert.js';

it('rejects malformed ablation keys before running any model calls', () => {
  for (const yamlValue of ['["whatif"]', '[["workflow"]]', '"workflow"']) {
    expect(
      () =>
        new EvidenceProvider({
          config: { omitPromptSections: JSON.parse(yamlValue) },
        }),
    ).toThrow('omitPromptSections');
  }
});

it('R11 preserves the selected fact and checks story readiness separately from pairing', async () => {
  const cases = parse(
    await readFile(
      new URL('../../promptfoo/cases/routing.yaml', import.meta.url),
      'utf8',
    ),
  ) as { description: string; vars: FixtureOptions & { checks: CaseChecks } }[];
  const fixture = cases.find(({ description }) =>
    description.startsWith('R11 '),
  )!.vars;
  const host = await createInMemoryMcpClient(fixture);
  const tools = createEvidenceTools(host);
  const beforeDocument = host.getSnapshot().document;
  const { id } = beforeDocument.entities[0]!;
  const focus = tools.find(({ name }) => name === TOOL_NAMES.focusContext)!;
  expect((await focus.run({})).value).toMatchObject({
    entity: { id, kind: 'other_evidence' },
    flowReadiness: {
      fulfillments: [],
      parties: [
        { label: '甲方', participantRefs: [] },
        { label: '乙方', participantRefs: [] },
      ],
    },
  });
  const pair = tools.find(({ name }) => name === TOOL_NAMES.upsert_entities)!;
  const committed = await pair.run({
    entities: [
      {
        ref: id,
        transform: {
          kind: 'split_to_pair',
          request: {
            mode: 'create',
            key: 'request.payment',
            name: 'Payment Request',
            label: '付款申请',
            deadlineMeaning: '申请发出后 24 小时内到账',
          },
        },
      },
    ],
  });
  expect(committed.isError, committed.text).not.toBe(true);
  expect((await focus.run({})).value).toMatchObject({
    flowReadiness: {
      fulfillments: [
        { request: { label: '付款申请' }, confirmations: [{ id }] },
      ],
    },
  });
  const checkPair = async () =>
    gradeSensors(
      {
        beforeDocument,
        finalDocument: host.getSnapshot().document,
        sensorOutcome: await host.runSensors(),
        toolCalls: [],
        writeTools: [],
        turnEnds: [0],
        turnSnapshots: [],
      },
      { completedFulfillmentPair: fixture.checks.completedFulfillmentPair },
      1,
    );
  expect(host.getSnapshot().document.stories).toHaveLength(0);
  expect(await checkPair()).toMatchObject({ pass: true });

  const stories = tools.find(({ name }) => name === 'upsert_stories')!;
  const saved = await stories.run({
    stories: [
      {
        kind: 'fulfillment',
        story: {
          type: 'story',
          id: 'payment-signing',
          kind: 'primary',
          primaryContextRef: 'context.payment',
          title: '付款签约',
          description: '演练付款合同签约。',
          steps: [
            {
              id: 'sign',
              sequence: 1,
              activity: '签署',
              actorRef: 'role.payer',
              targetActorRef: 'role.payee',
              workObjectRef: 'contract.payment',
              asOf: '2026-06-01T09:00:00Z',
              values: {},
              narration: '甲乙双方签署付款合同。',
            },
          ],
        },
      },
    ],
  });
  expect(saved.isError, saved.text).not.toBe(true);
  const blocked = await checkPair();
  expect(blocked.pass).toBe(false);
  expect(blocked.reason).toContain('STORY_ACCEPTANCE_FRONTIER');
  expect(blocked.metadata.evidenceChecks).toContainEqual(
    expect.objectContaining({
      checkId: 'completedFulfillmentPair',
      verdict: 'pass',
    }),
  );
});

it.each(['offline', 'metadata', 'content'])(
  'keeps every turn for grading and respects experiment content settings (%s)',
  async (mode) => {
    const langfuse = mode !== 'offline';
    const capture = mode === 'content';
    const dir = await mkdtemp(path.join(tmpdir(), 'evidence-provider-test-'));
    const fixture = 'catalog';
    const initial = (await createInMemoryMcpClient({ fixture })).getSnapshot()
      .document;
    const sample = initial.entities.find(
      (entity) =>
        entity.category === 'evidence' &&
        entity.kind === 'fulfillment_confirmation',
    )!;
    if (sample.category !== 'evidence') throw new Error('Missing evidence');
    const firstReply = `请确认是否登记。${'业务背景。'.repeat(450)}`;
    const finalReply = '已登记退货申请。';
    const singleReply = '单轮回复原样保留。';
    const expectedOutput = `[第 1 轮回复]\n${firstReply}\n\n[第 2 轮回复]\n${finalReply}`;
    const transcript = [
      { content: firstReply },
      {
        tool_calls: [
          {
            index: 0,
            id: 'create',
            type: 'function',
            function: {
              name: 'grow_fulfillment',
              arguments: JSON.stringify({
                contractContextRef: sample.contextRef,
                evidences: [
                  {
                    kind: 'other_evidence',
                    name: 'Return Notice',
                    label: '退货申请',
                    key: 'evidence.return-notice',
                    responsibleRoleRef: sample.responsibleRoleRef,
                  },
                ],
              }),
            },
          },
        ],
      },
      {
        tool_calls: [
          {
            index: 0,
            id: 'check',
            type: 'function',
            function: { name: 'run_sensors', arguments: '{}' },
          },
        ],
      },
      { content: finalReply },
      { content: singleReply },
    ];
    let calls = 0;
    let pendingProviderRequest: (() => void) | undefined;
    const requests = vi.fn();
    type Span = {
      traceId: string;
      spanId: string;
      parentSpanId?: string;
      name: string;
      attributes: { key: string; value: { stringValue?: string } }[];
    };
    const spans: Span[] = [];
    const server = createServer(async (req, res) => {
      if (req.url === '/api/public/otel/v1/traces') {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk);
        const bytes = Buffer.concat(chunks);
        const otlp = JSON.parse(
          (req.headers['content-encoding'] === 'gzip'
            ? gunzipSync(bytes)
            : bytes
          ).toString(),
        ) as {
          resourceSpans: { scopeSpans: { spans: Span[] }[] }[];
        };
        spans.push(
          ...otlp.resourceSpans.flatMap(({ scopeSpans }) =>
            scopeSpans.flatMap((scope) => scope.spans),
          ),
        );
        res.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');
        return;
      }
      req.setEncoding('utf8');
      let body = '';
      for await (const chunk of req) body += chunk.toString();
      requests(JSON.parse(body));
      if (pendingProviderRequest) {
        pendingProviderRequest();
        return;
      }
      const delta = transcript[calls++];
      const event = (payload: object) =>
        `data: ${JSON.stringify({ id: 'reply-' + calls, model: 'fixture', ...payload })}\n\n`;
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write(
        event({
          choices: [
            {
              index: 0,
              delta: { role: 'assistant', ...delta },
              finish_reason: null,
            },
          ],
        }),
      );
      res.end(
        event({
          choices: [
            {
              index: 0,
              delta: {},
              finish_reason: delta?.tool_calls ? 'tool_calls' : 'stop',
            },
          ],
          usage: { prompt_tokens: 50, completion_tokens: 4, total_tokens: 54 },
        }) + 'data: [DONE]\n\n',
      );
    });
    try {
      await new Promise<void>((resolve) =>
        server.listen(0, '127.0.0.1', resolve),
      );
      const { port } = server.address() as AddressInfo;
      await writeFile(
        path.join(dir, 'models.json'),
        JSON.stringify({
          providers: {
            fixture: {
              api: 'openai-completions',
              baseUrl: `http://127.0.0.1:${port}/v1`,
              apiKey: 'fixture',
              models: [{ id: 'fixture', reasoning: true }],
            },
          },
        }),
      );
      vi.stubEnv('LANGFUSE_PUBLIC_KEY', langfuse ? 'test-public' : undefined);
      vi.stubEnv('LANGFUSE_SECRET_KEY', langfuse ? 'test-secret' : undefined);
      vi.stubEnv('LANGFUSE_BASE_URL', `http://127.0.0.1:${port}`);
      vi.stubEnv('EVIDENCE_OTEL_CAPTURE_CONTENT', capture ? '1' : undefined);
      vi.stubEnv('EVIDENCE_PI_AGENT_DIR', dir);
      vi.stubEnv('EVIDENCE_EVAL_PROVIDER', 'other-provider');
      vi.stubEnv('EVIDENCE_EVAL_MODEL', 'other-model');
      expect(new EvidenceProvider().id()).toBe(
        'evidence-pi:other-provider:other-model:default:omit-none',
      );
      const provider = new EvidenceProvider({
        config: {
          suite: 'staged-evolution',
          providerId: 'fixture',
          modelId: 'fixture',
          thinkingLevel: 'low',
          omitPromptSections: ['workflow'],
        },
      });
      expect(provider.id()).toBe(
        'evidence-pi:fixture:fixture:low:omit-workflow',
      );
      const result = await provider.callApi('退货可能入库。', {
        prompt: { raw: '退货', label: 'test' },
        evaluationId: 'eval-test',
        vars: { fixture, checks: { maxLlmTurns: 8 }, turns: ['确认登记。'] },
      });
      expect(result).toMatchObject({
        output: expectedOutput,
        metadata: { turnOutputs: [firstReply, finalReply] },
        tokenUsage: { prompt: 200, completion: 16, total: 216 },
        cost: 0,
      });
      expect(requests.mock.calls[0][0]).toMatchObject({
        model: 'fixture',
        reasoning_effort: 'low',
      });
      const systemMessage = requests.mock.calls[0][0].messages[0].content;
      expect(systemMessage).toContain(
        composeEvidenceSystemPrompt({ omit: ['workflow'] }),
      );
      expect(systemMessage).not.toContain(WORKFLOW_PROMPT);
      const metadata = result.metadata as EvidenceMetadata;
      if (langfuse) {
        const root = spans.find(
          ({ spanId }) => spanId === metadata.draftMetrics?.observationId,
        );
        expect(root).toMatchObject({
          traceId: metadata.draftMetrics?.traceId,
          attributes: expect.arrayContaining([
            {
              key: 'langfuse.experiment.id',
              value: { stringValue: metadata.draftMetrics?.runId },
            },
            ...(capture
              ? [
                  {
                    key: 'langfuse.observation.input',
                    value: {
                      stringValue: expect.stringContaining('退货可能入库'),
                    },
                  },
                  {
                    key: 'langfuse.observation.output',
                    value: { stringValue: expectedOutput },
                  },
                ]
              : []),
          ]),
        });
        const taskIds = spans.map(
          ({ attributes }) =>
            attributes.find(({ key }) => key === 'evidence.task.id')?.value
              .stringValue,
        );
        expect(taskIds[0]).toEqual(expect.any(String));
        expect(new Set(taskIds).size).toBe(1);
        expect(root?.attributes).toContainEqual({
          key: 'session.id',
          value: { stringValue: taskIds[0] },
        });
        expect(new Set(spans.map(({ traceId }) => traceId))).toEqual(
          new Set([root?.traceId]),
        );
        expect(
          spans.filter(({ parentSpanId }) => parentSpanId === root?.spanId),
        ).toHaveLength(2);
        expect(
          spans.filter(({ name }) => name === 'generate-model-response'),
        ).toHaveLength(4);
        expect(spans).toContainEqual(
          expect.objectContaining({
            name: 'execute_tool grow_fulfillment',
            attributes: expect.arrayContaining([
              expect.objectContaining({ key: 'evidence.tool.result_kind' }),
              ...(capture
                ? [
                    expect.objectContaining({
                      key: 'langfuse.observation.input',
                    }),
                    expect.objectContaining({
                      key: 'langfuse.observation.output',
                    }),
                  ]
                : []),
            ]),
          }),
        );
        if (!capture)
          expect(JSON.stringify(spans)).not.toMatch(
            /退货可能入库|确认登记。|langfuse\.observation\.(input|output)"/,
          );
      } else {
        expect(spans).toEqual([]);
        expect(metadata.draftMetrics?.traceId).toBeUndefined();
      }
      expect(metadata.turnEnds[0]).toBe(0);
      const [first, second] = metadata.turnSnapshots;
      expect(metadata.turnSnapshots).toHaveLength(2);
      expect(first).toMatchObject({
        turn: 1,
        document: metadata.beforeDocument,
        llmTurns: 1,
        blockCount: 0,
        blockerCodes: [],
        latencyMs: expect.any(Number),
      });
      expect(second).toMatchObject({
        turn: 2,
        document: metadata.finalDocument,
        llmTurns: 3,
        blockCount: 0,
        blockerCodes: [],
        latencyMs: expect.any(Number),
      });
      expect(metadata.draftMetrics).toMatchObject({
        llmTurns: first!.llmTurns,
        latencyMs: first!.latencyMs,
      });
      expect(metadata.beforeDocument.entities).toHaveLength(
        initial.entities.length,
      );
      expect(metadata.finalDocument.entities).toHaveLength(
        initial.entities.length + 1,
      );
      const checks = {
        readOnlyTurns: [1],
        requiredTools: ['grow_fulfillment', 'run_sensors'],
        createdKeys: ['evidence.return-notice'],
        perTurnChecks: [
          {
            turn: 1,
            forbiddenTools: ['grow_fulfillment'],
            maxUnexpectedBlockers: 0,
          },
          {
            turn: 2,
            requiredTools: ['grow_fulfillment'],
            maxUnexpectedBlockers: 0,
          },
        ],
      };
      expect(gradeSensors(metadata, checks, 216).pass).toBe(true);
      const assertBudget = (
        tokenUsage: typeof result.tokenUsage,
        maxTotalTokens = 200_000,
      ) =>
        sensorAssert(result.output, {
          vars: { checks: { ...checks, maxTotalTokens } },
          providerResponse: { ...result, tokenUsage },
        });
      expect(assertBudget(result.tokenUsage, 216).pass).toBe(true);
      expect(assertBudget({ total: 476_961, cached: 276_961 }).pass).toBe(true);
      expect(assertBudget({ total: 476_961, cached: 276_960 })).toMatchObject({
        pass: false,
        reason: 'maxTotalTokens: 200001 uncached',
      });
      expect(assertBudget(undefined)).toMatchObject({
        pass: false,
        reason: 'maxTotalTokens: missing',
      });
      expect(
        gradeSensors(metadata, { ...checks, noWriteToolsCalled: true }, 216)
          .reason,
      ).toContain('noWriteToolsCalled');
      expect(
        gradeSensors(metadata, { maxToolCalls: 1, maxTotalTokens: 215 }, 216)
          .reason,
      ).toMatch(/maxToolCalls.*maxTotalTokens/);
      const failedSensors = metadata.toolCalls.map((e) =>
        e.toolCallId === 'check' && e.sessionUpdate === 'tool_call_update'
          ? { ...e, status: 'failed' as const }
          : e,
      );
      expect(
        gradeSensors({ ...metadata, toolCalls: failedSensors }, checks, 216)
          .reason,
      ).toContain('requiredTools: run_sensors');
      // A failed attempt still counts when the model later obtains the desired outcome.
      const forged = metadata.toolCalls.map((e) =>
        e.toolCallId === 'create' && e.sessionUpdate === 'tool_call'
          ? { ...e, rawInput: { evidences: [{ id: 'supplied' }] } }
          : e,
      );
      expect(
        gradeSensors({ ...metadata, toolCalls: forged }, checks, 216).reason,
      ).toContain('noIdSuppliedOnCreate');
      expect(
        gradeSensors(metadata, { forbiddenTools: ['grow_fulfillment'] }, 216)
          .reason,
      ).toContain('forbiddenTools: grow_fulfillment');
      const single = await provider.callApi('请核对现有记录。', {
        prompt: { raw: '核对', label: 'single' },
        evaluationId: 'eval-single',
        vars: { fixture, checks: { noWriteToolsCalled: true } },
      });
      expect(single.error).toBeUndefined();
      expect(single).toMatchObject({
        output: singleReply,
        metadata: { turnOutputs: [singleReply] },
      });
      // A one-call budget leaves room for one final model response.
      const limited = {
        prompt: { raw: '核对', label: 'limited' },
        evaluationId: 'eval-limited',
        vars: {
          fixture,
          checks: {
            reviewEvidence: { mode: 'alternateAcceptance' },
            maxToolCalls: 1,
          },
        },
      };
      const check = transcript[2]!;
      transcript.push(check, { content: singleReply });
      expect((await provider.callApi('核对', limited)).output).toBe(
        singleReply,
      );
      const before = calls;
      transcript.push(check, check, { content: singleReply });
      const exhausted = await provider.callApi('再次核对', limited);
      expect(exhausted.error).toContain('Generation budget exhausted');
      expect(calls - before).toBe(2);

      const controller = new AbortController();
      const requesting = Promise.withResolvers<void>();
      pendingProviderRequest = requesting.resolve;
      const inFlight = provider.callApi('取消这轮。', limited, {
        abortSignal: controller.signal,
      });
      await requesting.promise;
      controller.abort();
      const cancelled = await inFlight;
      expect(cancelled).toMatchObject({
        error: 'Pi turn was cancelled',
        metadata: { toolCalls: [], turnSnapshots: [] },
      });
      expect(cancelled.metadata?.finalDocument).toEqual(
        cancelled.metadata?.beforeDocument,
      );
    } finally {
      vi.unstubAllEnvs();
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await rm(dir, { recursive: true, force: true });
    }
  },
  45_000,
);

it('applies both C10 field comments in one MCP patch without replacing unreviewed values', async () => {
  const cases = parse(
    await readFile(
      new URL('../../promptfoo/cases/clarification.yaml', import.meta.url),
      'utf8',
    ),
  ) as { description: string; vars: FixtureOptions & { checks: CaseChecks } }[];
  const fixture = cases.find(({ description }) =>
    description.startsWith('C10 '),
  )?.vars;
  if (!fixture?.checks.revisedStorySteps || !fixture.storyReviewFocus)
    throw new Error('Missing C10 review fixture');
  const host = await createInMemoryMcpClient(fixture);
  const tools = new Map(
    createEvidenceTools(host).map((tool) => [tool.name, tool]),
  );
  const beforeDocument = host.getSnapshot().document;
  const focus = await tools.get(TOOL_NAMES.focusContext)?.run({});
  expect(focus?.value).toMatchObject({
    storyReviewFocus: {
      flowId: fixture.storyReviewFocus.flowId,
      comments: fixture.storyReviewFocus.comments.map((comment) => ({
        ...comment,
        field: { name: comment.fieldName },
        upstream: expect.any(Array),
      })),
    },
  });
  const toolCalls: EvidenceMetadata['toolCalls'] = [];
  const record = (name: string, id: string) =>
    toolCalls.push(
      {
        sessionUpdate: 'tool_call',
        toolCallId: id,
        name,
        title: name,
        status: 'in_progress',
      },
      {
        sessionUpdate: 'tool_call_update',
        toolCallId: id,
        status: 'completed',
      },
    );
  record(TOOL_NAMES.focusContext, 'review');
  const storyId = fixture.storyReviewFocus.flowId;
  const original = beforeDocument.stories.find((s) => s.id === storyId)!;
  const upsert = fixture.checks.revisedStorySteps.map(
    ({ stepId, field, value, assertion, narrationIncludes }) => {
      const step = original.steps.find(({ id }) => id === stepId);
      if (!step || !field || value === undefined)
        throw new Error('Missing review target');
      return {
        id: step.id,
        ...(assertion
          ? { expect: { [`$[${JSON.stringify(field)}]`]: value } }
          : { values: { [field]: value } }),
        narration: `${step.narration} 审阅补记：${narrationIncludes}。`,
      };
    },
  );
  const saved = await tools.get('upsert_stories')!.run({
    stories: [{ kind: 'fulfillment', storyId, steps: { upsert } }],
  });
  expect(saved.isError, saved.text).not.toBe(true);
  expect(saved.value).toMatchObject({ revision: 1 });
  record('upsert_stories', 'review-edits');
  const revised = host
    .getSnapshot()
    .document.stories.find((s) => s.id === storyId)!;
  expect(revised.steps.find((s) => s.id === 'bill')?.values).toEqual(
    original.steps.find((s) => s.id === 'bill')!.values,
  );
  expect(revised.steps.find((s) => s.id === 'pay')?.values).toEqual({
    id: 'direct-order-pay',
    payment_proof_id: 'trace-88',
  });
  const sensorOutcome = await host.runSensors();
  record('run_sensors', 'sensors');
  const metadata: EvidenceMetadata = {
    beforeDocument,
    finalDocument: host.getSnapshot().document,
    toolCalls,
    writeTools: ['upsert_stories'],
    turnEnds: [toolCalls.length],
    turnSnapshots: [],
    sensorOutcome,
    exposeTopLevelCollections: host.exposesTopLevelCollections(),
  };
  const result = gradeSensors(metadata, fixture.checks, 1000);
  expect(result.pass, result.reason).toBe(true);
  const unrelated = structuredClone(metadata);
  const frontier = unrelated.sensorOutcome.report.issues.find(
    (i) => i.code === 'STORY_ACCEPTANCE_FRONTIER',
  );
  expect(frontier).toBeDefined();
  frontier!.message = 'direct-order#bill: missing upstream reference';
  expect(gradeSensors(unrelated, fixture.checks, 1000).reason).toContain(
    'zeroSensorBlocks',
  );
  const changedRead = structuredClone(metadata);
  changedRead.finalDocument.readStories[0]!.origin = 'authored';
  expect(gradeSensors(changedRead, fixture.checks, 1000).reason).toContain(
    'changed data beyond',
  );
  for (const stepId of ['sign', 'pay']) {
    const changed = structuredClone(metadata.finalDocument);
    const story = changed.stories.find((s) => s.id === storyId)!;
    const step = story.steps.find((s) => s.id === stepId)!;
    if (stepId === 'pay') delete step.values.id;
    else step.values.quantity = 4;
    expect(
      gradeSensors(
        { ...metadata, finalDocument: changed },
        fixture.checks,
        1000,
      ).reason,
    ).toContain('changed data beyond');
  }
  expect(
    gradeSensors(
      { ...metadata, finalDocument: beforeDocument },
      fixture.checks,
      1000,
    ).reason,
  ).toContain('revisedStorySteps: direct-order#pay');
});
