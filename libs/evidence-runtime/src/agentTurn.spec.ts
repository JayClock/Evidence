import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, onTestFinished, vi } from 'vitest';
import { z } from 'zod';
import type { AgentStreamEvent } from '@evidence/agent';
import { parseRequest, replay, state, type Method } from '@evidence/protocol';
import { MCP_BEARER_TOKEN_ENV, MCP_HTTP_URL_ENV } from '@evidence/mcp';
import {
  createCatalogModel,
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { readModelDirectory, workspacePaths } from '@evidence/model-io';
import type { TurnCheckpoint } from '@evidence/model-session';
import type { DomainModelDocument } from '@evidence/schema';
import { createRuntimeHost } from './host.js';
import { createWorkspace } from './workspaces.js';
import * as editors from './editor.js';

it('rejects a late stop while an already completed turn is flushing', async () => {
  const flushing = Promise.withResolvers<void>();
  const resume = Promise.withResolvers<void>();
  const open = editors.openEditor;
  const spy = vi
    .spyOn(editors, 'openEditor')
    .mockImplementationOnce(async (...args) => {
      const editor = await open(...args);
      const flush = editor.flush;
      vi.spyOn(editor, 'flush').mockImplementationOnce(async () => {
        flushing.resolve();
        await resume.promise;
        return flush();
      });
      return editor;
    });
  onTestFinished(() => spy.mockRestore());
  const t = await setup();
  const taskId = randomUUID();
  try {
    await t.start(taskId);
    await flushing.promise;
    await expect(
      t.call('agent.cancel', { sessionId: t.sessionId, taskId }),
    ).resolves.toMatchObject({ accepted: false });
    expect(t.abort).not.toHaveBeenCalled();
  } finally {
    resume.resolve();
  }
  await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
});
async function setup(
  supportsMcpPassthrough = false,
  document?: DomainModelDocument,
  hasSystemPrompt = true,
) {
  const root = mkdtempSync(join(tmpdir(), 'agent-turn-'));
  const notify = vi.fn<Parameters<typeof createRuntimeHost>[0]>();
  const prompt = vi.fn(async () => undefined as void);
  const abort = vi.fn(async () => undefined);
  const dispose = vi.fn(async () => undefined);
  const configure = vi.fn(async () => []);
  let environment: Record<string, string> = {};
  let listener: (event: AgentStreamEvent) => void;
  const host = createRuntimeHost(notify, {
    agent: {
      writePolicy: document ? 'session-authorized' : 'approve-each-write',
      resolveLaunchSpec: async () => ({
        agentId: 'external',
        launch: { command: 'fixture' },
        supportsMcpPassthrough,
      }),
      mcpLaunch: { command: 'fixture', args: [] },
      sessionFactory: ({ mcpServers }) => {
        environment = Object.fromEntries(
          mcpServers.flatMap((server) =>
            'env' in server
              ? server.env.map(({ name, value }) => [name, value])
              : [],
          ),
        );
        return {
          start: async () => undefined,
          getSessionId: () => 'session',
          getConfigOptions: () => [],
          hasSystemPrompt: () => hasSystemPrompt,
          setConfigOption: configure,
          subscribeConfigOptions: () => () => undefined,
          subscribe(receive) {
            listener = receive;
            return () => undefined;
          },
          prompt,
          abort,
          dispose,
        };
      },
    },
  });
  onTestFinished(async () => {
    try {
      await host.shutdown(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
  const call = (method: Method, params: unknown) =>
    host.handle(parseRequest(method, params));
  if (document) await createWorkspace(root, document);
  const { sessionId } = state.parse(
    document
      ? await call('workspace.open', { root })
      : await call('workspace.create', { root, name: 'orders' }),
  );
  const toolReply = z.object({
    result: z.object({
      isError: z.boolean().optional(),
      content: z.array(z.object({ type: z.literal('text'), text: z.string() })),
    }),
  });
  let toolId = 0;
  const tool = async (name: string, args: unknown) => {
    const response = await fetch(environment[MCP_HTTP_URL_ENV], {
      method: 'POST',
      headers: {
        authorization: `Bearer ${environment[MCP_BEARER_TOKEN_ENV]}`,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: ++toolId,
        method: 'tools/call',
        params: { name, arguments: args },
      }),
    });
    expect(response.status).toBe(200);
    return toolReply.parse(await response.json());
  };
  const start = (taskId: string, params: object = {}) =>
    call('agent.start', {
      sessionId,
      taskId,
      operationId: taskId,
      expectedRevision: 0,
      prompt: 'check',
      ...params,
    });
  const terminals = (taskId: string) =>
    notify.mock.calls.flatMap(([{ params }]) =>
      params.taskId === taskId &&
      ['completed', 'failed', 'cancelled'].includes(params.type)
        ? [params.type]
        : [],
    );
  return {
    call,
    start,
    tool,
    snapshot: async () =>
      (await call('workspace.snapshot', { sessionId })) as {
        revision: number;
        data: editors.EditorState & {
          document: DomainModelDocument;
          checkpoints: readonly TurnCheckpoint[];
        };
      },
    sessionId,
    root,
    terminals,
    emit: (event: AgentStreamEvent) => listener(event),
    prompt,
    abort,
    dispose,
    configure,
    notify,
    get environment() {
      return environment;
    },
  };
}

it('gives external sessions without a system prompt the business reply guidance', async () => {
  const t = await setup(false, undefined, false);
  const taskId = randomUUID();
  await t.start(taskId, { prompt: '把交付期限改为签约后五天。' });
  await vi.waitFor(() =>
    expect(t.prompt).toHaveBeenCalledWith(
      expect.stringMatching(
        /修订只说本轮改动及影响[^\n]+只有需要业务方决定时才问具体选择/,
      ),
      undefined,
    ),
  );
  expect(t.prompt).not.toHaveBeenCalledWith(
    expect.stringContaining('完成后引导用户在剧情面板审阅'),
    undefined,
  );
});

it('keeps a burst of buffered assistant snapshots replayable across a tool receipt and settlement', async () => {
  const t = await setup();
  const taskId = randomUUID();
  const message = (text: string, done = false): AgentStreamEvent => ({
    type: 'assistant-message',
    parts: [{ type: 'text', text }],
    done,
  });
  const receipt: AgentStreamEvent = {
    type: 'tool-call-completed',
    toolCallId: 'save',
    toolName: 'save',
    output: 'saved',
    isError: false,
  };
  t.prompt.mockImplementationOnce(async () => {
    t.emit(message('saving'));
    t.emit(receipt);
    for (let i = 1; i <= 500; i++) t.emit(message('甲'.repeat(i)));
    t.emit(message('甲'.repeat(500), true));
  });
  await t.start(taskId);
  await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
  const resumed = replay.parse(
    await t.call('events.resume', { sessionId: t.sessionId, after: 0 }),
  );
  expect(resumed.snapshotRequired).toBe(false);
  expect(
    resumed.events
      .filter(({ params }) => params.taskId === taskId)
      .map(({ params }) =>
        params.type === 'progress' ? params.data.event : params.type,
      ),
  ).toEqual([
    message('saving'),
    receipt,
    message('甲'.repeat(500), true),
    { type: 'agent-settled', aborted: false },
    'completed',
  ]);
});

it.each(['cancelled', 'completed'])(
  'settles once with %s first and keeps the next workspace isolated',
  async (first) => {
    const t = await setup();
    const { sessionId } = t;
    const taskId = randomUUID();
    const entered = Promise.withResolvers<void>();
    const finish = Promise.withResolvers<void>();
    t.prompt.mockImplementationOnce(() => {
      entered.resolve();
      return finish.promise;
    });
    const receipt = await t.start(taskId);
    await entered.promise;
    expect(await t.start(taskId)).toEqual(receipt);
    await expect(
      t.call('agent.configure', { sessionId, configId: 'model', value: 'new' }),
    ).resolves.toMatchObject({ data: { success: false } });
    expect(t.configure).not.toHaveBeenCalled();
    const cancel = () => t.call('agent.cancel', { sessionId, taskId });
    if (first === 'cancelled')
      await expect(cancel()).resolves.toMatchObject({ accepted: true });
    else finish.resolve();
    await vi.waitFor(() => expect(t.terminals(taskId)).toEqual([first]));
    await expect(cancel()).resolves.toMatchObject({ accepted: false });
    expect(t.prompt).toHaveBeenCalledOnce();
    expect(t.abort).toHaveBeenCalledTimes(first === 'cancelled' ? 1 : 0);
    await t.call('workspace.close', { sessionId });
    expect(t.dispose).toHaveBeenCalledOnce();
    const reopened = state.parse(
      await t.call('workspace.open', { root: t.root }),
    );
    expect(reopened.sessionId).not.toBe(sessionId);
    finish.resolve();
    await expect(t.call('agent.cancel', { sessionId, taskId })).rejects.toThrow(
      'SESSION_CLOSED',
    );
    await expect(
      t.call('workspace.snapshot', { sessionId: reopened.sessionId }),
    ).resolves.toMatchObject({ revision: 0 });
    expect(t.terminals(taskId)).toEqual([first]);
    expect(t.prompt).toHaveBeenCalledOnce();
  },
);

it('expires a tool approval when its cancellation arrives on a separate MCP connection', async () => {
  const t = await setup(true);
  const taskId = randomUUID();
  const started = Promise.withResolvers<void>();
  const finish = Promise.withResolvers<void>();
  t.prompt.mockImplementationOnce(() => {
    started.resolve();
    return finish.promise;
  });
  await t.start(taskId, { prompt: 'Rename the model to cancelled change' });
  await started.promise;
  const post = (message: object) =>
    fetch(t.environment[MCP_HTTP_URL_ENV], {
      method: 'POST',
      headers: {
        authorization: `Bearer ${t.environment[MCP_BEARER_TOKEN_ENV]}`,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', ...message }),
    });
  try {
    const response = post({
      id: 0,
      method: 'tools/call',
      params: {
        name: 'update_model_manifest',
        arguments: { name: 'cancelled change' },
      },
    });
    const ticket = await vi.waitFor(() => {
      const approval = t.notify.mock.calls.find(
        ([{ params }]) =>
          params.type === 'approval' && params.taskId === taskId,
      );
      if (!approval) throw Error('Waiting for approval');
      return approval[0].params.data;
    });
    const cancel = (requestId: number | string) =>
      post({ method: 'notifications/cancelled', params: { requestId } });
    expect((await cancel('0')).status).toBe(202);
    expect((await cancel(0)).status).toBe(202);
    await expect(
      t.call('approval.resolve', {
        sessionId: t.sessionId,
        taskId,
        approvalId: ticket.approvalId,
        expectedRevision: 0,
        operationId: randomUUID(),
        allow: true,
      }),
    ).rejects.toThrow('APPROVAL_EXPIRED');
    expect(await (await response).json()).toMatchObject({
      result: {
        isError: true,
        structuredContent: {
          operation: { status: 'cancelled', reason: 'CANCELLED' },
          error: {
            code: 'request.cancelled',
            reason: 'cancelled',
            actions: [{ kind: 'stop' }],
          },
        },
      },
    });
    finish.resolve();
    await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
    await expect(
      t.call('workspace.snapshot', { sessionId: t.sessionId }),
    ).resolves.toMatchObject({
      revision: 0,
      data: { document: { manifest: { name: 'orders' } } },
    });
    expect(
      t.notify.mock.calls.some(([{ params }]) => params.type === 'applied'),
    ).toBe(false);
  } finally {
    finish.resolve();
  }
});

it('preflights and saves CLI session-authorized writes without an approval ticket', async () => {
  const t = await setup(true, createProcurementModel());
  const taskId = randomUUID();
  const before = await t.snapshot();
  const operator = 'update_model_manifest';
  const input = { name: 'CLI authorized model' };
  const actions = vi.fn(async () => {
    const checked = await t.tool('preflight_model_operator', {
      operator,
      input,
    });
    expect(checked.result.isError).not.toBe(true);
    expect(JSON.parse(checked.result.content[0].text)).toEqual({
      status: 'valid',
      revision: before.revision,
      authorized: false,
    });
    expect(await t.snapshot()).toMatchObject({
      revision: before.revision,
      data: {
        document: before.data.document,
        checkpoints: before.data.checkpoints,
      },
    });
    const saved = await t.tool(operator, input);
    expect(saved.result.isError).not.toBe(true);
    expect(JSON.parse(saved.result.content[0].text)).toMatchObject({
      success: true,
      revision: before.revision + 1,
      operation: { status: 'committed' },
    });
  });
  t.prompt.mockImplementationOnce(actions);
  await t.start(taskId, { prompt: 'Rename the model to CLI authorized model' });
  await vi.waitFor(() => expect(actions).toHaveBeenCalledOnce());
  await actions.mock.results[0].value;
  await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
  expect(await t.snapshot()).toMatchObject({
    revision: before.revision + 1,
    data: { document: { manifest: input } },
  });
  expect(
    t.notify.mock.calls.some(([{ params }]) => params.type === 'approval'),
  ).toBe(false);
});

it('replays an approval receipt without authorizing another write', async () => {
  const t = await setup(true);
  const { sessionId } = t;
  const taskId = randomUUID();
  const started = Promise.withResolvers<void>();
  const finish = Promise.withResolvers<void>();
  t.prompt.mockImplementationOnce(() => {
    started.resolve();
    return finish.promise;
  });
  await t.start(taskId, { prompt: 'Rename the model to approved order model' });
  await started.promise;
  try {
    const preflight = await t.tool('preflight_model_operator', {
      operator: 'update_model_manifest',
      input: { name: 'approved order model' },
    });
    expect(preflight.result.isError).toBe(true);
    // MCP appends recovery instructions after the diagnostic JSON.
    const [diagnostic] = preflight.result.content[0].text.split('\n');
    expect(JSON.parse(diagnostic)).toMatchObject({
      status: 'review_required',
      revision: 0,
      authorized: false,
      diagnostic: { code: 'review.required' },
    });
    expect(
      t.notify.mock.calls.some(([{ params }]) => params.type === 'approval'),
    ).toBe(false);
    const pending = fetch(t.environment[MCP_HTTP_URL_ENV], {
      method: 'POST',
      headers: {
        authorization: `Bearer ${t.environment[MCP_BEARER_TOKEN_ENV]}`,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'update_model_manifest',
          arguments: { name: 'approved order model' },
        },
      }),
    });
    const ticket = await vi.waitFor(() => {
      const approval = t.notify.mock.calls.find(
        ([{ params }]) =>
          params.type === 'approval' && params.taskId === taskId,
      );
      if (!approval) throw Error('Waiting for approval');
      return approval[0].params.data;
    });
    expect(ticket).toMatchObject({
      taskId,
      revision: 0,
      operator: 'update_model_manifest',
    });
    const operationId = randomUUID();
    const params = {
      sessionId,
      taskId,
      operationId,
      expectedRevision: 0,
      approvalId: ticket.approvalId,
      allow: true,
    };
    await expect(
      t.call('approval.resolve', { ...params, expectedRevision: 1 }),
    ).rejects.toThrow('APPROVAL_EXPIRED');
    const receipt = await t.call('approval.resolve', params);
    await expect(t.call('approval.resolve', params)).resolves.toEqual(receipt);
    await expect(
      t.call('approval.resolve', { ...params, operationId: randomUUID() }),
    ).rejects.toThrow('APPROVAL_EXPIRED');
    const response = await pending;
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      result: {
        content: [
          { type: 'text', text: expect.stringMatching(/"success"\s*:\s*true/) },
        ],
      },
    });
    finish.resolve();
    await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
    await expect(t.call('approval.resolve', params)).resolves.toEqual(receipt);
    await expect(
      t.call('approval.resolve', { ...params, allow: false }),
    ).rejects.toThrow('OPERATION_ID_REUSED');
    await expect(
      t.call('workspace.snapshot', { sessionId }),
    ).resolves.toMatchObject({
      revision: 1,
      data: {
        document: { manifest: { name: 'approved order model' } },
        checkpoints: [expect.objectContaining({ turnId: taskId })],
      },
    });
    expect(
      t.notify.mock.calls.filter(([{ params }]) => params.type === 'applied'),
    ).toHaveLength(1);
  } finally {
    finish.resolve();
  }
});

function accountingModel() {
  const model = createProcurementModel();
  const catalog = createCatalogModel();
  const story = { ...createPaymentStory(), title: '财务核算' };
  model.entities.push(...catalog.entities);
  model.relationships.push(...catalog.relationships);
  model.rules.push(...catalog.rules);
  model.manifest.entryContextRefs.push(...catalog.manifest.entryContextRefs);
  model.stories.push(story);
  model.domainStories = [{ ...catalog.domainStories![0], title: story.title }];
  model.journeys.push({
    type: 'journey',
    id: 'accounting-journey',
    title: '财务核算全程',
    description: '先核对原记录。',
    rootStoryId: story.id,
    roleBindings: [],
    prerequisiteBindings: [],
  });
  return model;
}

it('rejects a local Agent insisting on the wrong type or field after lookup, then saves only the authorized description', async () => {
  const t = await setup(true, accountingModel());
  const taskId = randomUUID();
  const before = await t.snapshot();
  const disk = async () =>
    (await readModelDirectory(workspacePaths(t.root).model)).document;
  const { document } = before.data;
  const [journey] = document.journeys;
  const [story] = document.stories;
  const [domain] = document.domainStories!;
  const sentence = '复核不再确认收入，也不再结转成本。';
  const description = `${journey.description}${sentence}`;
  const update = { type: journey.type, id: journey.id, description };
  const actions = vi.fn(async () => {
    const missing = await t.tool('inspect_story', {
      type: 'journey',
      storyId: 'missing-journey',
    });
    expect(JSON.stringify(missing)).toContain('没有找到');
    const similar = await t.tool('inspect_story', {
      type: 'domainStory',
      storyId: domain.id,
    });
    expect(JSON.stringify(similar)).toContain(domain.title);
    const rejected = [
      await t.tool('upsert_stories', {
        stories: [{ kind: 'domain', story: { ...domain, description } }],
      }),
      await t.tool('upsert_stories', {
        descriptions: [{ ...update, id: 'missing-journey' }],
      }),
      await t.tool('upsert_stories', {
        descriptions: [update, { type: story.type, id: story.id, description }],
      }),
      await t.tool('upsert_stories', {
        descriptions: [update],
        stories: [
          {
            kind: 'fulfillment',
            storyId: story.id,
            steps: {
              upsert: [
                {
                  id: story.steps[1].id,
                  values: { requested_minor_units: 400 },
                },
              ],
            },
          },
        ],
      }),
      await t.tool('upsert_stories', {
        descriptions: [update],
        rules: [{ ...document.rules[0], expression: 'false' }],
      }),
      await t.tool('mutate_rules', {
        upsert: [
          { ruleId: document.rules[0].id, patch: { label: '越权规则标题' } },
        ],
      }),
    ];
    for (const result of rejected)
      expect(result).toMatchObject({ result: { isError: true } });
    for (const index of [0, 2, 3, 5])
      expect(JSON.stringify(rejected[index])).toContain('本轮只允许修改');
    expect(JSON.stringify(rejected[0])).toContain(`${domain.id}.description`);
    expect(JSON.stringify(rejected[3])).toContain(`${story.id}.steps`);
    expect(JSON.stringify(rejected[5])).toContain('rules');
    const unchanged = await t.snapshot();
    expect(unchanged.data.document).toEqual(before.data.document);
    expect(unchanged.data.checkpoints).toEqual(before.data.checkpoints);
    expect(unchanged.revision).toBe(before.revision);
    expect(await disk()).toEqual(document);
    expect(
      t.notify.mock.calls.filter(([{ params }]) => params.type === 'applied'),
    ).toHaveLength(0);
    const preflight = await t.tool('preflight_model_operator', {
      operator: 'upsert_stories',
      input: { descriptions: [update] },
    });
    expect(JSON.parse(preflight.result.content[0].text)).toEqual({
      status: 'valid',
      revision: before.revision,
      authorized: false,
    });
    const saved = await t.tool('upsert_stories', { descriptions: [update] });
    expect(saved.result.isError).not.toBe(true);
    expect(JSON.parse(saved.result.content[0].text)).toMatchObject({
      success: true,
      undoable: true,
      revision: before.revision + 1,
    });
    const replayed = await t.tool('upsert_stories', {
      descriptions: [{ ...update, description: description + sentence }],
    });
    expect(JSON.stringify(replayed)).toContain('本轮授权的模型修订已变化');
  });
  t.prompt.mockImplementationOnce(actions);
  await t.start(taskId, {
    prompt: `仅在旅程《财务核算全程》的说明末尾加一句“${sentence}”，其他内容不变。`,
  });
  await vi.waitFor(() => expect(actions).toHaveBeenCalledOnce());
  await actions.mock.results[0].value;
  await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
  const after = await t.snapshot();
  const expected = { ...document, journeys: [{ ...journey, description }] };
  expect(after.data.document).toEqual(expected);
  expect(await disk()).toEqual(expected);
  expect(after.revision).toBe(before.revision + 1);
  expect(after.data.checkpoints).toEqual([
    expect.objectContaining({ turnId: taskId }),
  ]);
  expect(
    t.notify.mock.calls.filter(([{ params }]) => params.type === 'applied'),
  ).toHaveLength(1);
});

it('requires disambiguation, denies writes to a read-only inquiry, and permits an explicit two-object batch', async () => {
  const t = await setup(true, accountingModel());
  const ambiguous = randomUUID();
  await t.start(ambiguous, {
    prompt: '把故事《财务核算》的说明改为“新口径”。',
  });
  await vi.waitFor(() => expect(t.terminals(ambiguous)).toEqual(['failed']));
  expect(t.prompt).not.toHaveBeenCalled();
  expect(JSON.stringify(t.notify.mock.calls)).toMatch(
    /有多个匹配.*履约故事.*领域故事/,
  );

  const read = randomUUID();
  const before = await t.snapshot();
  const [journey] = before.data.document.journeys;
  const [story] = before.data.document.stories;
  const descriptions = [
    { type: journey.type, id: journey.id, description: '新旅程说明' },
    { type: story.type, id: story.id, description: '新履约说明' },
  ];
  t.prompt.mockImplementationOnce(async () => {
    const answer = await t.tool('inspect_story', {
      type: 'journey',
      storyId: journey.id,
      includeResolvedSteps: false,
    });
    expect(JSON.stringify(answer)).toContain(journey.description);
    const attempted = await t.tool('upsert_stories', { descriptions });
    expect(JSON.stringify(attempted)).toContain('本轮探问只读');
  });
  await t.start(read, { prompt: '解释如何修改旅程财务核算全程的说明。' });
  await vi.waitFor(() => expect(t.terminals(read)).toEqual(['completed']));
  const unchanged = await t.snapshot();
  expect(unchanged.revision).toBe(before.revision);
  expect(unchanged.data.document).toEqual(before.data.document);
  expect(unchanged.data.checkpoints).toEqual(before.data.checkpoints);

  const batch = randomUUID();
  t.prompt.mockImplementationOnce(async () => {
    const incomplete = await t.tool('upsert_stories', {
      descriptions: descriptions.slice(0, 1),
    });
    expect(incomplete.result.isError).toBe(true);
    expect(JSON.stringify(incomplete)).toContain('没有修改每个已授权目标');
    expect((await t.snapshot()).revision).toBe(before.revision);
    const saved = await t.tool('upsert_stories', { descriptions });
    expect(saved.result.isError).not.toBe(true);
  });
  await t.start(batch, {
    prompt: '同时更新旅程财务核算全程和履约故事财务核算的说明。',
  });
  await vi.waitFor(() => expect(t.terminals(batch)).toEqual(['completed']));
  const after = await t.snapshot();
  expect(after.revision).toBe(before.revision + 1);
  expect(after.data.document).toEqual({
    ...before.data.document,
    journeys: [{ ...journey, description: descriptions[0].description }],
    stories: [{ ...story, description: descriptions[1].description }],
  });
  expect(after.data.checkpoints).toEqual([
    expect.objectContaining({ turnId: batch }),
  ]);
});

it('keeps guided starts and follow-ups read-only while preserving existing explicit write scopes', async () => {
  const t = await setup(true, accountingModel());
  const before = await t.snapshot();
  const [journey] = before.data.document.journeys;
  const [story] = before.data.document.stories;
  const update = {
    type: journey.type,
    id: journey.id,
    description: '已核对口径',
  };
  const other = { type: story.type, id: story.id, description: '越界写入' };
  const prompt = '更新旅程财务核算全程的说明。';
  const proposal = {
    type: 'assistant-message',
    parts: [
      {
        type: 'text',
        text: '```evidence-guidance\n{"changes":["删除旧规则"],"impact":"原核算结果将重新计算。"}\n```',
      },
    ],
    done: true,
  } satisfies AgentStreamEvent;

  for (const phase of ['start', 'discuss'] as const) {
    const taskId = randomUUID();
    t.prompt.mockImplementationOnce(async () => {
      const attempted = await t.tool('upsert_stories', {
        descriptions: [update],
      });
      expect(JSON.stringify(attempted)).toContain('本轮探问只读');
      if (phase === 'discuss') t.emit(proposal);
    });
    await t.start(taskId, {
      prompt,
      focus: { kind: 'canvas', guidedModeling: phase },
    });
    await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
    expect(t.prompt).toHaveBeenLastCalledWith(
      expect.stringContaining(
        phase === 'start' ? '引导式建模 · 开始' : '引导式建模 · 继续讨论',
      ),
      undefined,
    );
    expect((await t.snapshot()).revision).toBe(before.revision);
    if (phase === 'discuss')
      expect(t.notify.mock.calls).toContainEqual([
        expect.objectContaining({
          params: expect.objectContaining({
            taskId,
            data: { event: proposal },
          }),
        }),
      ]);
  }

  const write = randomUUID();
  t.prompt.mockImplementationOnce(async () => {
    const attempted = await t.tool('upsert_stories', { descriptions: [other] });
    expect(attempted.result.isError).toBe(true);
    const saved = await t.tool('upsert_stories', { descriptions: [update] });
    expect(saved.result.isError).not.toBe(true);
  });
  await t.start(write, {
    prompt,
    focus: { kind: 'canvas', guidedModeling: 'write' },
  });
  await vi.waitFor(() => expect(t.terminals(write)).toEqual(['completed']));
  const after = await t.snapshot();
  expect(after.data.document.journeys[0]?.description).toBe(update.description);
  expect(after.data.document.stories[0]?.description).toBe(story.description);
});

it('accepts a stated fact on explicit guided writes while preserving questions and refusals', async () => {
  const t = await setup(true, accountingModel());
  const fact = '账单发出后，客户应在一天内付清。';
  for (const [phase, prompt, permitted] of [
    [undefined, fact, false],
    [undefined, 'Is it safe to update the payment term', false],
    [undefined, '把付款期限改成24小时可以吗？', false],
    [undefined, '先别更新付款期限。', false],
    [undefined, '假如把付款期限改成24小时。', false],
    [undefined, '确认更新。', false],
    [
      undefined,
      '确认并更新：\n把付款期限改成24小时。\n影响范围：付款。',
      false,
    ],
    ['write', '客户要在几天内付清？', false],
    ['write', '把付款期限改成24小时可以吗？', false],
    ['write', '假设把付款期限改成24小时。', false],
    ['handover', '如果没有付款会怎么样？', false],
    ['handover', '如果没有付款，是否自动作废', false],
    ['write', '把所有付款期限改成24小时。', false],
    ['write', '把旧规则删除。', false],
    ['write', '确认并更新：\n把旧规则删除。', false],
    ['write', '好的。', false],
    ['write', '按刚才的建议更新。', false],
    ['write', '对，就按这个约定。', false],
    [
      'handover',
      '确认并更新：\n把付款期限改成24小时。\n影响范围：付款。',
      false,
    ],
    ['handover', '先别改模型。', false],
    ['handover', '只读，先不要修改。', false],
    ['write', fact, true],
    ['handover', '订阅款应在当天付清。', true],
    [
      'handover',
      '请按已确认的约定起草：到期未付清时，订阅订单自动作废。',
      true,
    ],
  ] as const) {
    const taskId = randomUUID();
    const before = await t.snapshot();
    const [story] = before.data.document.stories;
    t.prompt.mockImplementationOnce(async () => {
      const attempted = await t.tool('upsert_stories', {
        descriptions: [{ type: story.type, id: story.id, description: prompt }],
      });
      if (!permitted)
        expect(JSON.stringify(attempted)).toContain('本轮探问只读');
    });
    await t.start(taskId, {
      prompt,
      expectedRevision: before.revision,
      focus: { kind: 'canvas', guidedModeling: phase },
    });
    await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
    expect((await t.snapshot()).data.document.stories[0]?.description).toBe(
      permitted ? prompt : story.description,
    );
  }
});

it('applies a confirmed batch within the named fields and excludes impact text from authorization', async () => {
  const t = await setup(true, accountingModel());
  const before = await t.snapshot();
  const [journey] = before.data.document.journeys;
  const [story] = before.data.document.stories;
  const [domain] = before.data.document.domainStories!;
  const descriptions = [
    { type: journey.type, id: journey.id, description: '已核对全程口径' },
    { type: story.type, id: story.id, description: '已核对履约口径' },
  ];
  const changes = [
    `更新旅程《${journey.title}》的说明为“${descriptions[0].description}”。`,
    `更新履约故事《${story.title}》的说明为“${descriptions[1].description}”。`,
  ].join('\n');
  const impact = `不要写入：更新领域故事《${domain.title}》的说明。`;
  const taskId = randomUUID();
  t.prompt.mockImplementationOnce(async () => {
    const unauthorized = await t.tool('upsert_stories', {
      descriptions: [
        ...descriptions,
        { type: domain.type, id: domain.id, description: '越权领域口径' },
      ],
    });
    expect(JSON.stringify(unauthorized)).toContain('本轮只允许修改');
    const saved = await t.tool('upsert_stories', { descriptions });
    expect(saved.result.isError).not.toBe(true);
  });
  await t.start(taskId, {
    prompt: `确认并更新：\n${changes}\n影响范围：${impact}`,
    focus: { kind: 'canvas', guidedModeling: 'write' },
  });
  await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
  expect(t.prompt).toHaveBeenLastCalledWith(
    expect.stringContaining(`确认并更新：\n${changes}`),
    undefined,
  );
  expect(t.prompt).toHaveBeenLastCalledWith(
    expect.not.stringContaining(impact),
    undefined,
  );
  const after = await t.snapshot();
  expect(after.revision).toBe(before.revision + 1);
  expect(after.data.document.journeys[0].description).toBe(
    descriptions[0].description,
  );
  expect(after.data.document.stories[0].description).toBe(
    descriptions[1].description,
  );
  expect(after.data.document.domainStories![0]).toEqual(domain);
});

it('limits an approved removal to exactly the named story and excludes impact text', async () => {
  const model = createProcurementModel();
  const story = createPaymentStory();
  const other = { ...story, id: 'second-payment', title: '另一笔付款' };
  model.stories.push(story, other);
  const t = await setup(true, model);
  const taskId = randomUUID();
  t.prompt.mockImplementationOnce(async () => {
    const outside = await t.tool('delete_stories', { storyIds: [other.id] });
    expect(outside.result.isError).toBe(true);
    const cascade = await t.tool('delete_stories', {
      storyIds: [story.id],
      cascade: true,
    });
    expect(cascade.result.isError).toBe(true);
    const saved = await t.tool('delete_stories', { storyIds: [story.id] });
    expect(saved.result.isError).not.toBe(true);
  });
  await t.start(taskId, {
    prompt: `确认并更新：\n删除履约故事《${story.title}》\n影响范围：删除履约故事《${other.title}》`,
    focus: { kind: 'canvas', guidedModeling: 'write' },
  });
  await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
  expect((await t.snapshot()).data.document.stories).toEqual([other]);
});

it('requires confirmation for destructive tools during a direct guided write', async () => {
  const t = await setup(true, accountingModel());
  const before = await t.snapshot();
  const [rule] = before.data.document.rules;
  const taskId = randomUUID();
  t.prompt.mockImplementationOnce(async () => {
    const attempted = await t.tool('mutate_rules', {
      removeIds: [rule.id],
      cascade: true,
    });
    expect(attempted.result.isError).toBe(true);
    expect(JSON.stringify(attempted)).toContain('须先说明影响并取得确认');
  });
  await t.start(taskId, {
    prompt: '把付款期限改成24小时。',
    focus: { kind: 'canvas', guidedModeling: 'write' },
  });
  await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
  expect((await t.snapshot()).revision).toBe(before.revision);
});

it('protects reviewed rules across both drafting modes and accepts an explicitly confirmed rule edit', async () => {
  const model = accountingModel();
  const [story] = model.stories;
  const reviewed = model.rules.find(({ id }) => id === 'rule.contract-total')!;
  const draft = model.rules.find(({ id }) => id === 'rule.payment-completed')!;
  const decision = {
    type: 'assumption',
    id: 'approved-unit-price',
    category: 'pricing_and_derivation',
    status: 'user_confirmed',
    impact: 'high',
    summary: '协议单价',
    rationale: '按已审核的采购协议计价。',
    currentChoice: '每件一元。',
    alternatives: [
      { id: 'quoted', label: '按报价计价。', businessEffect: '单价可变。' },
    ],
    targetRefs: [{ storyId: story.id, stepId: 'sign', ruleIds: [reviewed.id] }],
  } satisfies NonNullable<DomainModelDocument['assumptions']>[number];
  model.assumptions = [decision];
  const t = await setup(true, model);
  const patch = {
    upsert: [
      { ruleId: reviewed.id, patch: { expression: 'contract.quantity * 110' } },
    ],
  };
  for (const guidedModeling of [undefined, 'write', 'handover'] as const) {
    const taskId = randomUUID();
    const before = await t.snapshot();
    t.prompt.mockImplementationOnce(async () => {
      const preflight = await t.tool('preflight_model_operator', {
        operator: 'mutate_rules',
        input: patch,
      });
      expect(preflight.result.isError).toBe(true);
      const attempt = await t.tool('mutate_rules', {
        upsert: [
          ...patch.upsert,
          {
            ruleId: draft.id,
            patch: { description: '付款金额须与应付金额一致。' },
          },
        ],
      });
      expect(attempt.result.isError).toBe(true);
      expect(JSON.stringify(attempt)).toContain('关联已审定的业务口径');
    });
    await t.start(taskId, {
      prompt: '更新采购单价为每件一元一角。',
      expectedRevision: before.revision,
      focus: { kind: 'canvas', guidedModeling },
    });
    await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
    expect(await t.snapshot()).toMatchObject({
      revision: before.revision,
      data: {
        document: {
          rules: before.data.document.rules,
          assumptions: [decision],
        },
      },
    });
  }

  const unrelated = randomUUID();
  t.prompt.mockImplementationOnce(async () => {
    const attempted = await t.tool('mutate_rules', patch);
    expect(attempted.result.isError).toBe(true);
    expect(JSON.stringify(attempted)).toContain('关联已审定的业务口径');
  });
  await t.start(unrelated, {
    prompt: `确认并更新：\n更新付款核对口径。\n影响范围：${reviewed.label}。`,
    focus: { kind: 'canvas', guidedModeling: 'write' },
  });
  await vi.waitFor(() => expect(t.terminals(unrelated)).toEqual(['completed']));
  expect((await t.snapshot()).revision).toBe(0);

  const taskId = randomUUID();
  t.prompt.mockImplementationOnce(async () => {
    const selfApproval = await t.tool('resolve_assumptions', {
      resolutions: [
        { id: decision.id, action: 'override', choice: '每件一元一角。' },
      ],
    });
    expect(selfApproval.result.isError).toBe(true);
    const saved = await t.tool('mutate_rules', patch);
    expect(saved.result.isError).not.toBe(true);
  });
  await t.start(taskId, {
    prompt: `确认并更新：\n将规则《${reviewed.label}》改成按每件一元一角计算。\n影响范围：合同总金额。`,
    focus: { kind: 'canvas', guidedModeling: 'write' },
  });
  await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
  const after = await t.snapshot();
  expect(after.revision).toBe(1);
  expect(after.data.document.assumptions).toEqual([decision]);
  expect(
    after.data.document.rules.find(({ id }) => id === reviewed.id),
  ).toMatchObject(patch.upsert[0].patch);
});

it('keeps accepted dispute evidence intact when an AI edits its source or the dispute', async () => {
  const model = accountingModel();
  const [story] = model.stories;
  const source = { storyId: story.id, stepId: 'request' };
  const dispute = {
    type: 'dispute_playback',
    id: 'reviewed-payment',
    title: '应付金额核对',
    challengerRole: '付款方',
    claim: '应付金额为 200 分。',
    evidenceChain: [
      {
        stepRef: source,
        evidenceLabel: '应付凭证',
        proofField: 'requested_minor_units',
        proofValue: 200,
        explanation: '应付凭证记载金额 200 分。',
      },
    ],
    verdict: '金额与凭证一致。',
    status: 'accepted',
  } satisfies NonNullable<DomainModelDocument['disputes']>[number];
  model.disputes = [dispute];
  const t = await setup(true, model);
  const taskId = randomUUID();
  t.prompt.mockImplementationOnce(async () => {
    const editDispute = await t.tool('upsert_dispute_playbacks', {
      disputes: [{ ...dispute, verdict: '原结论有误。' }],
    });
    expect(editDispute.result.isError).toBe(true);
    expect(JSON.stringify(editDispute)).toContain('已接受的举证');
    const editEvidence = await t.tool('upsert_stories', {
      stories: [
        {
          kind: 'fulfillment',
          storyId: story.id,
          steps: {
            upsert: [
              { id: source.stepId, values: { requested_minor_units: 300 } },
            ],
          },
        },
      ],
    });
    expect(editEvidence.result.isError).toBe(true);
    expect(JSON.stringify(editEvidence)).toContain('已接受的举证');
    const newDispute = await t.tool('upsert_dispute_playbacks', {
      disputes: [{ ...dispute, id: 'draft-payment', title: '新举证核对' }],
    });
    expect(newDispute.result.isError).not.toBe(true);
  });
  await t.start(taskId, { prompt: '更新付款核对口径。' });
  await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
  const after = await t.snapshot();
  expect(after.revision).toBe(1);
  expect(after.data.document.stories[0].steps).toEqual(story.steps);
  expect(after.data.document.disputes).toEqual([
    dispute,
    {
      ...dispute,
      id: 'draft-payment',
      title: '新举证核对',
      status: 'pending_review',
    },
  ]);
});

it('keeps automatic drafting additive while blocking an implicit destructive story replacement', async () => {
  const model = accountingModel();
  const [story] = model.stories;
  const [, request] = story.steps;
  const rule = model.rules.find(({ id }) => id === 'rule.contract-total')!;
  const t = await setup(true, model);
  const taskId = randomUUID();
  t.prompt.mockImplementationOnce(async () => {
    const removed = await t.tool('upsert_stories', {
      stories: [
        {
          kind: 'fulfillment',
          story: { ...story, steps: story.steps.slice(0, -1) },
        },
      ],
    });
    expect(removed.result.isError).toBe(true);
    expect(JSON.stringify(removed)).toContain('须先说明影响并取得确认');
    const simulated = await t.tool('upsert_stories', {
      stories: [
        {
          kind: 'fulfillment',
          story: { ...story, id: 'simulated-payment', title: '模拟付款' },
        },
      ],
    });
    expect(simulated.result.isError).not.toBe(true);
    const revised = await t.tool('mutate_rules', {
      upsert: [
        { ruleId: rule.id, patch: { expression: 'contract.quantity * 110' } },
      ],
    });
    expect(revised.result.isError).not.toBe(true);
    const expired = await t.tool('grow_fulfillment', {
      contractContextRef: story.primaryContextRef,
      breachOutcomes: [
        {
          requestRef: request.workObjectRef,
          condition: '付款到期仍未付清。',
          outcome: { kind: 'terminal', terminalRemedyKind: 'auto_expire' },
        },
      ],
    });
    expect(expired.result.isError).not.toBe(true);
  });
  await t.start(taskId, {
    prompt: '每件一元一角。如果到期仍未付款，订单就自动作废。',
    focus: { kind: 'canvas', guidedModeling: 'handover' },
  });
  await vi.waitFor(() => expect(t.terminals(taskId)).toEqual(['completed']));
  const after = await t.snapshot();
  expect(after.revision).toBe(3);
  expect(after.data.document.stories).toEqual([
    story,
    { ...story, id: 'simulated-payment', title: '模拟付款' },
  ]);
  expect(
    after.data.document.rules.find(({ id }) => id === rule.id)?.expression,
  ).toBe('contract.quantity * 110');
  expect(after.data.document.relationships).toContainEqual(
    expect.objectContaining({
      targetRef: request.workObjectRef,
      terminalRemedyKind: 'auto_expire',
    }),
  );
});

it('refuses a writable retry of a read-only or unknown turn while allowing an ordinary retry', async () => {
  const t = await setup();
  const read = randomUUID();
  await t.start(read, { focus: { kind: 'canvas', readOnly: true } });
  await vi.waitFor(() => expect(t.terminals(read)).toEqual(['completed']));
  await expect(
    t.start(randomUUID(), { retryOfTurnId: read, prompt: 'Update the model' }),
  ).rejects.toThrow('INVALID_AGENT_RETRY');
  for (const retryOfTurnId of [read, randomUUID()]) {
    await expect(t.start(randomUUID(), { retryOfTurnId })).rejects.toThrow(
      'INVALID_AGENT_RETRY',
    );
  }
  const ordinary = randomUUID();
  await t.start(ordinary);
  await vi.waitFor(() => expect(t.terminals(ordinary)).toEqual(['completed']));
  await expect(
    t.start(randomUUID(), {
      retryOfTurnId: ordinary,
      focus: { kind: 'canvas' },
    }),
  ).rejects.toThrow('INVALID_AGENT_RETRY');
  const retry = randomUUID();
  await t.start(retry, { retryOfTurnId: ordinary });
  await vi.waitFor(() => expect(t.terminals(retry)).toEqual(['completed']));
  expect(t.prompt).toHaveBeenCalledTimes(3);
  await expect(
    t.call('workspace.snapshot', { sessionId: t.sessionId }),
  ).resolves.toMatchObject({ revision: 0 });
});
