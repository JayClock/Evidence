import type {
  AgentTurnFocus,
  PatchTransaction,
} from '@evidence/protocol/agent';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { AgentSessionState } from '@evidence/desktop-contracts/agentIpc';
import {
  composeEvidenceSystemPrompt,
  type AcpAgentSession,
  type AcpAgentSessionOptions,
  type AcpConfigOption,
  type AgentStreamEvent,
} from '@evidence/agent';
import { applyModelPatches, executeOperator } from '@evidence/model-session';
import {
  directOrderId,
  directOrderStep,
  storyLensPreviewDraft,
  loadStoryLensScenario,
  paymentDecisionId,
  paymentDisputeId,
} from '../../tests/fixtures/storyLensCutover';
import { MCP_BEARER_TOKEN_ENV, type McpPatchResult } from '@evidence/mcp';
import { createDesktopFixture } from '@evidence/desktop-testing';
import {
  commandPatch,
  healthyReport,
} from '@evidence/desktop-testing/desktopApi';
import {
  createDesktopStoryFixture,
  deliveryTimeoutRule,
} from '@evidence/desktop-testing/story';
import { createStoryIndex, diffDomainModels } from '@evidence/model-core';
import { createApprovals, type Approval } from '@evidence/runtime';
import type { SensorsEngine } from '@evidence/sensors';
import {
  AgentTurnCancelledError,
  createAgentRuntime,
  createWorkspace,
  openEditor,
  previewDelivery,
  readWorkspaceSnapshot,
  type EditRequest,
  type AgentRuntimeOptions,
  type AgentLaunchSelection,
} from '@evidence/runtime';

const rootPath = path.resolve('/models/procurement');
const document = createDesktopFixture();
const patch = commandPatch(document, {
  operator: 'update_model_manifest',
  input: { name: 'edited' },
});
const launch = {
  agentId: 'builtin',
  launch: { command: process.execPath },
  supportsMcpPassthrough: true,
};
const externalLaunch = { ...launch, agentId: 'external' };
const modelOption = (currentValue = 'fast'): AcpConfigOption => ({
  id: 'model',
  name: 'Model',
  category: 'model',
  type: 'select',
  currentValue,
  options: [
    { value: 'fast', name: 'Fast' },
    { value: 'smart', name: 'Smart' },
  ],
});

const setup = (
  options: Partial<AgentRuntimeOptions> = {},
  initial = { document, revision: 1 },
) => {
  const events: AgentStreamEvent[] = [];
  const patches: PatchTransaction[] = [];
  const publishReport = vi.fn();
  const states: AgentSessionState[] = [];
  let update = (_event: AgentStreamEvent) => undefined as void;
  let configOptions: readonly AcpConfigOption[] = [modelOption()];
  let configListener = (_options: readonly AcpConfigOption[]) =>
    undefined as void;
  const emitOptions = (options: readonly AcpConfigOption[]) => {
    configOptions = options;
    configListener(options);
  };
  const releaseStream = vi.fn(() => {
    update = () => undefined;
  });
  const releaseConfig = vi.fn(() => {
    configListener = () => undefined;
  });
  const fake = {
    start: vi.fn<() => Promise<void>>(async () => undefined),
    getSessionId: () => 'session',
    hasSystemPrompt: vi.fn(() => false),
    getConfigOptions: () => configOptions,
    setConfigOption: vi.fn(async (_id: string, value: string | boolean) => {
      emitOptions([modelOption(String(value))]);
      return configOptions;
    }),
    subscribeConfigOptions: (listener: typeof configListener) => {
      configListener = listener;
      return releaseConfig;
    },
    prompt: vi.fn<AcpAgentSession['prompt']>(async () => undefined),
    abort: vi.fn<AcpAgentSession['abort']>(async () => undefined),
    dispose: vi.fn<AcpAgentSession['dispose']>(async () => undefined),
    subscribe: vi.fn((listener: typeof update) => {
      update = listener;
      return releaseStream;
    }),
  } satisfies AcpAgentSession;
  const sessions: AcpAgentSessionOptions[] = [];
  const runtime = createAgentRuntime({
    rootPath,
    mcpLaunch: {
      command: process.execPath,
      args: ['/test/cli.js', 'mcp', '--stdio', '--bridge'],
    },
    mcpEndpoint: 'http://127.0.0.1:12345/mcp',
    resolveLaunchSpec: async () => launch,
    sessionFactory: (options) => {
      sessions.push(options);
      return fake;
    },
    transport: {
      publishSessionState: (state) => states.push(state),
      publishEvent: (event) => events.push(event),
      publishReport,
      publishPatch: (patch) => patches.push(patch),
    },
    ...options,
  });
  runtime.notifyModelChanged({
    rootPath: options.rootPath ?? rootPath,
    ...initial,
    baseDocument: initial.document,
  });
  return {
    runtime,
    fake,
    sessions,
    events,
    states,
    patches,
    publishReport,
    releaseStream,
    releaseConfig,
    emitOptions,
    emit: (event: AgentStreamEvent) => update(event),
    token: () =>
      sessions
        .at(-1)!
        .mcpServers.flatMap((server) => ('env' in server ? server.env : []))
        .find(({ name }) => name === MCP_BEARER_TOKEN_ENV)!.value,
  };
};

describe('ACP editor runtime', () => {
  it.each([
    ['undo_ai_write', 60_000, 1],
    ['undo_ai_write', 60_001, 0],
    ['reject_patch', 70_000, 1],
    ['overwrite_ai_write', 1000, 1],
  ] as const)(
    'attributes %s at %i ms only to its original write',
    async (kind, elapsed, expected) => {
      const exportFeedback = vi.fn(async () => undefined);
      const { runtime, fake, sessions, token } = setup({ exportFeedback });
      const turnId = crypto.randomUUID();
      const trace = {
        sessionId: 'session',
        turnId,
        parent: {
          traceId: 'a'.repeat(32),
          spanId: 'b'.repeat(16),
          traceFlags: 1,
        },
      };
      const clock = vi.spyOn(Date, 'now').mockReturnValue(10_000);
      try {
        fake.prompt.mockImplementationOnce(async () => {
          sessions[0].onTurnTrace?.(trace);
          expect(
            (await runtime.requestSessionPatch(patch, token())).success,
          ).toBe(true);
        });
        await runtime.prompt('edit', undefined, 1, [], turnId);
        clock.mockReturnValue(10_000 + elapsed);
        for (const [index, id] of [
          crypto.randomUUID(),
          turnId,
          turnId,
        ].entries()) {
          runtime.notifyModelChanged(
            { rootPath, document, baseDocument: document, revision: 3 + index },
            { turnId: id, kind },
          );
        }
        expect(exportFeedback).toHaveBeenCalledTimes(expected);
        if (expected) expect(exportFeedback).toHaveBeenCalledWith(trace, kind);
      } finally {
        clock.mockRestore();
        runtime.dispose();
      }
    },
  );
  it('relates successive request retries to the original task across new turns', async () => {
    const { runtime, fake, sessions } = setup({
      exportFeedback: async () => undefined,
    });
    const first = crypto.randomUUID();
    let previous: string | undefined;
    try {
      for (const attempt of [1, 2, 3]) {
        const id = attempt === 1 ? first : crypto.randomUUID();
        fake.prompt.mockImplementationOnce(async () => {
          sessions.at(-1)!.onTurnTrace?.({
            sessionId: 'session',
            turnId: id,
            parent: {
              traceId: 'a'.repeat(32),
              spanId: 'b'.repeat(16),
              traceFlags: 1,
            },
          });
        });
        await runtime.prompt('edit', undefined, 1, [], id, previous);
        const correlation = fake.prompt.mock.calls.at(-1)![1];
        expect(correlation?.retry).toEqual(
          attempt === 1
            ? undefined
            : { taskId: first, requestAttempt: attempt },
        );
        previous = id;
      }
    } finally {
      runtime.dispose();
    }
  });
  it('rejects direct scoped commits based on their actual changes and pinned revision', async () => {
    const initial = createDesktopStoryFixture();
    const [story] = initial.stories;
    const journey = {
      type: 'journey' as const,
      id: 'delivery-journey',
      title: story.title,
      rootStoryId: story.id,
      prerequisiteBindings: [],
      roleBindings: [],
    };
    initial.journeys.push(journey);
    const { runtime, fake, token, patches } = setup(
      {},
      { document: initial, revision: 4 },
    );
    try {
      fake.prompt.mockImplementationOnce(async () => {
        const context = { sessionToken: token() };
        const description = '已核对交付。';
        const propose = (
          command: Parameters<typeof executeOperator>[1],
          revision = 4,
        ) =>
          runtime.commitMcpPatch(
            {
              ...commandPatch(initial, command),
              rationale: `只改旅程 ${journey.id} 的说明`,
            },
            revision,
            context,
          );
        expect(
          propose({
            operator: 'upsert_stories',
            input: {
              descriptions: [{ type: story.type, id: story.id, description }],
            },
          }),
        ).toMatchObject({ success: false, code: 'WRITE_SCOPE_VIOLATION' });
        expect(
          propose({
            operator: 'upsert_stories',
            input: { journeys: [{ ...journey, description, tags: ['越权'] }] },
          }),
        ).toMatchObject({ success: false, code: 'WRITE_SCOPE_VIOLATION' });
        expect(
          propose(
            {
              operator: 'upsert_stories',
              input: {
                descriptions: [
                  { type: journey.type, id: journey.id, description },
                ],
              },
            },
            3,
          ),
        ).toMatchObject({ success: false, code: 'WRITE_SCOPE_STALE' });
        expect(
          await runtime.handleMcpRead({ method: 'get_model_history' }, context),
        ).toMatchObject({ revision: 4, transactions: [] });
      });
      await runtime.prompt(
        `请修改旅程 ${journey.id} 的说明：已核对交付。`,
        { kind: 'canvas' },
        4,
      );
      expect(patches).toEqual([]);
    } finally {
      runtime.dispose();
    }
  });

  it('includes the committed display names in the result of each modeling tool', async () => {
    const { runtime, fake, token, patches } = setup();
    fake.prompt.mockImplementation(async () => {
      const entityId = document.entities[0].id;
      const relationshipId = document.relationships[0].id;
      expect(
        await runtime.requestSessionPatch(
          commandPatch(document, {
            operator: 'upsert_entities',
            input: { entities: [{ ref: entityId, label: '采购方' }] },
          }),
          token(),
        ),
      ).toMatchObject({
        success: true,
        changes: [
          { id: entityId, label: '采购方', kind: 'entity', change: 'modified' },
        ],
      });
      const afterRename = applyModelPatches(document, patches[0].patches);
      expect(
        await runtime.requestSessionPatch(
          commandPatch(afterRename, {
            operator: 'upsert_relationships',
            input: { relationships: [{ relationshipId, label: '核对交付' }] },
          }),
          token(),
        ),
      ).toMatchObject({
        success: true,
        changes: [
          {
            id: relationshipId,
            label: '核对交付',
            kind: 'relationship',
            change: 'modified',
          },
        ],
      });
    });
    await runtime.prompt('更新名称', { kind: 'canvas' }, 1, []);
    expect(fake.prompt).toHaveBeenCalledOnce();
    runtime.dispose();
  });
  it.each([launch, externalLaunch])(
    'only accepts local Pi turn usage from the built-in agent ($agentId)',
    async (selection) => {
      const { runtime, fake, events, emit } = setup({
        resolveLaunchSpec: async () => selection,
      });
      const usage = {
        type: 'turn-usage',
        usage: {
          llmTurns: 1,
          inputTokens: 5,
          outputTokens: 4,
          cacheReadTokens: 2,
          cacheWriteTokens: 1,
          costUsd: null,
        },
      } as const;
      const settled = { type: 'agent-settled', aborted: false } as const;
      fake.prompt.mockImplementation(async () => {
        emit(usage);
        emit(settled);
      });
      await runtime.prompt('核对', { kind: 'canvas' }, 1);
      expect(events).toEqual(
        selection.agentId === 'builtin' ? [usage, settled] : [settled],
      );
      runtime.dispose();
    },
  );

  it('prewarms a session and reuses it while pinning focus for each turn', async () => {
    const { runtime, fake, sessions, token, events, emit } = setup();
    await expect(runtime.warm()).resolves.toMatchObject({
      phase: 'ready',
      agentId: launch.agentId,
    });
    expect(fake.start).toHaveBeenCalledOnce();
    expect(fake.prompt).not.toHaveBeenCalled();
    emit({ type: 'assistant-message', done: true, parts: [] });
    expect(events).toEqual([]);
    const focus = {
      kind: 'entities' as const,
      nodeIds: [document.entities[0].id],
    };
    fake.prompt.mockImplementation(async () => {
      expect(
        await runtime.handleMcpRead(
          { method: 'get_app_state' },
          { sessionToken: token() },
        ),
      ).toMatchObject({ selection: { nodeIds: focus.nodeIds } });
      await expect(
        runtime.handleMcpRead(
          { method: 'get_domain_model', includeStories: false },
          { sessionToken: token() },
        ),
      ).resolves.toMatchObject({
        document: {
          entities: expect.arrayContaining([
            expect.objectContaining({ id: focus.nodeIds[0] }),
          ]),
          stories: [],
          readStories: [],
          journeys: [],
        },
      });
      if (fake.prompt.mock.calls.length === 2) {
        const [oldListener] = fake.subscribe.mock.calls[0];
        oldListener({ type: 'agent-settled', aborted: true });
      }
      emit({ type: 'agent-settled', aborted: false });
    });
    const turnId = crypto.randomUUID();
    await runtime.prompt('第一轮 🌱', focus, 1, [], turnId);
    await runtime.prompt('第二轮', focus, 1);
    expect(events).toHaveLength(2);
    expect(fake.start).toHaveBeenCalledOnce();
    const [sent, correlation] = fake.prompt.mock.calls[0];
    expect(sent).toContain('【对象焦点：');
    expect(sent).not.toContain('用现有材料起草可审阅的主线故事');
    expect(correlation?.turnId).toBe(turnId);
    expect(sent.slice(correlation?.userTextOffset)).toBe('第一轮 🌱');
    expect(sessions[0]).toMatchObject({
      cwd: rootPath,
      mcpServers: [
        {
          args: ['/test/cli.js', 'mcp', '--stdio', '--bridge'],
          name: 'evidence-mcp',
        },
      ],
    });
    expect(sessions[0].instructions.join('\n\n')).toBe(
      composeEvidenceSystemPrompt(),
    );
    expect(sessions[0].mcpServers[0]).not.toHaveProperty('token');
    expect(runtime.ownsToken(token())).toBe(true);
    runtime.dispose();
    expect(runtime.ownsToken(token())).toBe(false);
  });

  it('does not duplicate instructions in turns when an external session has a system prompt', async () => {
    const { runtime, fake, sessions } = setup({
      resolveLaunchSpec: async () => externalLaunch,
    });
    fake.hasSystemPrompt.mockReturnValue(true);
    try {
      await runtime.prompt('第一轮');
      await runtime.prompt('第二轮');
      expect(sessions[0].instructions.join('\n\n')).toBe(
        composeEvidenceSystemPrompt(),
      );
      for (const [sent, correlation] of fake.prompt.mock.calls) {
        expect(sent).not.toContain('用现有材料起草可审阅的主线故事');
        expect(correlation).toBeUndefined();
      }
    } finally {
      runtime.dispose();
    }
  });

  it('sends a compact fallback only on the first successful modeling turn without a system prompt', async () => {
    const { runtime, fake } = setup({
      resolveLaunchSpec: async () => externalLaunch,
    });
    try {
      await runtime.prompt('先只看', { kind: 'canvas', readOnly: true });
      fake.prompt.mockRejectedValueOnce(new Error('网络错误'));
      await expect(runtime.prompt('起草故事')).rejects.toThrow('网络错误');
      await runtime.prompt('重试起草');
      await runtime.prompt('起草另一篇故事');
      const [readOnly, attempted, first, next] = fake.prompt.mock.calls.map(
        ([sent]) => sent,
      );
      expect(readOnly).toContain('本轮任务：只读探问');
      expect(readOnly).not.toContain('用现有材料起草可审阅的主线故事');
      expect(attempted).toContain('用现有材料起草可审阅的主线故事');
      expect(first).toContain('用现有材料起草可审阅的主线故事');
      expect(first).toContain('每步补齐模拟演练数据与中文旁白');
      expect(first).not.toContain('模型规范与演练样本分开处理');
      expect(next).not.toContain('用现有材料起草可审阅的主线故事');
      expect(next).toContain('所有模型修改均使用 evidence-mcp 工具');
    } finally {
      runtime.dispose();
    }
  });

  it('shares a single prewarm across retry, config and the first prompt', async () => {
    const { runtime, fake, states } = setup({
      resolveLaunchSpec: async () => externalLaunch,
    });
    let resume = () => undefined as void;
    fake.start.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        resume = resolve;
      }),
    );
    try {
      const warming = runtime.warm();
      expect(runtime.warm({ force: true })).toBe(warming);
      const config = runtime.setConfigOption('model', 'smart');
      const prompt = runtime.prompt('first');
      resume();
      await expect(config).resolves.toMatchObject({
        success: false,
        error: expect.stringContaining('尚未结束'),
      });
      await prompt;
      expect(fake.start).toHaveBeenCalledOnce();
      expect(fake.setConfigOption).not.toHaveBeenCalled();
      expect(states[0]).toMatchObject({ phase: 'warming', configOptions: [] });
      expect(states.at(-1)).toMatchObject({
        phase: 'ready',
        agentId: externalLaunch.agentId,
      });
    } finally {
      runtime.dispose();
    }
  });

  it.each([
    async () => {
      throw new Error('AI_NOT_CONFIGURED: missing credentials');
    },
    undefined,
  ])(
    'does not start a session when AI is unconfigured',
    async (resolveLaunchSpec) => {
      const { runtime, fake } = setup({ resolveLaunchSpec });
      try {
        await expect(runtime.warm()).resolves.toEqual({
          rootPath,
          agentId: null,
          phase: 'unconfigured',
          configOptions: [],
        });
        expect(fake.start).not.toHaveBeenCalled();
      } finally {
        runtime.dispose();
      }
    },
  );

  it('reports a startup failure, retries, and applies idle configuration on the same session', async () => {
    const { runtime, fake, sessions, states, emitOptions } = setup({
      resolveLaunchSpec: async () => externalLaunch,
    });
    fake.start.mockRejectedValueOnce(new Error('login required'));
    try {
      await expect(runtime.warm()).resolves.toMatchObject({
        phase: 'error',
        error: 'login required',
        agentId: externalLaunch.agentId,
      });
      expect(fake.dispose).toHaveBeenCalledOnce();
      await expect(runtime.warm({ force: true })).resolves.toMatchObject({
        phase: 'ready',
        configOptions: [modelOption()],
      });
      expect(sessions[1].canUseTool?.('upsert_entities')).toBe(false);
      emitOptions([modelOption('smart')]);
      expect(states.at(-1)?.configOptions).toEqual([modelOption('smart')]);
      await expect(
        runtime.setConfigOption('model', 'fast'),
      ).resolves.toMatchObject({
        success: true,
        state: { configOptions: [modelOption()] },
      });
      fake.prompt.mockImplementationOnce(async () => {
        await expect(
          runtime.setConfigOption('model', 'smart'),
        ).resolves.toMatchObject({ success: false });
        await expect(runtime.warm({ force: true })).resolves.toMatchObject({
          phase: 'ready',
        });
      });
      await runtime.prompt('first');
      expect(fake.start).toHaveBeenCalledTimes(2);
      expect(fake.setConfigOption).toHaveBeenCalledExactlyOnceWith(
        'model',
        'fast',
      );
    } finally {
      runtime.dispose();
    }
  });

  it('locks prompts and forced warmup while applying a config option', async () => {
    const configuring = Promise.withResolvers<void>();
    const applied = Promise.withResolvers<readonly AcpConfigOption[]>();
    const { runtime, fake, emitOptions } = setup({
      resolveLaunchSpec: async () => externalLaunch,
    });
    fake.setConfigOption.mockImplementationOnce(() => {
      configuring.resolve();
      return applied.promise;
    });
    try {
      await runtime.warm();
      const setting = runtime.setConfigOption('model', 'smart');
      await configuring.promise;
      await expect(runtime.prompt('核对')).rejects.toThrow('正在切换');
      await runtime.warm({ force: true });
      expect(fake.start).toHaveBeenCalledOnce();
      expect(fake.prompt).not.toHaveBeenCalled();
      const options = [modelOption('smart')];
      emitOptions(options);
      applied.resolve(options);
      await expect(setting).resolves.toMatchObject({ success: true });
      await runtime.prompt('配置完成后核对');
      expect(fake.prompt).toHaveBeenCalledOnce();
      expect(fake.start).toHaveBeenCalledOnce();
      expect(fake.setConfigOption).toHaveBeenCalledOnce();
    } finally {
      applied.resolve([]);
      runtime.dispose();
    }
  });

  it('does not overwrite a newer config notification with a set response', async () => {
    const { runtime, fake, emitOptions } = setup({
      resolveLaunchSpec: async () => externalLaunch,
    });
    fake.setConfigOption.mockImplementationOnce(async () => {
      emitOptions([modelOption('smart')]);
      const response = fake.getConfigOptions();
      emitOptions([modelOption('fast')]);
      return response;
    });
    try {
      await runtime.warm();
      await expect(
        runtime.setConfigOption('model', 'smart'),
      ).resolves.toMatchObject({
        success: true,
        state: { configOptions: [modelOption('fast')] },
      });
    } finally {
      runtime.dispose();
    }
  });

  it('replays chosen options after reset and reconnect, but not for another launch', async () => {
    let selection: AgentLaunchSelection = externalLaunch;
    const { runtime, fake, sessions, emitOptions, token } = setup({
      resolveLaunchSpec: async () => selection,
    });
    fake.start.mockImplementation(async () => emitOptions([modelOption()]));
    try {
      await runtime.warm();
      await runtime.setConfigOption('model', 'smart');
      const oldToken = token();
      await runtime.resetModel({ rewarm: true });
      expect(runtime.ownsToken(oldToken)).toBe(false);
      expect(fake.dispose).toHaveBeenCalledOnce();
      await vi.waitFor(() =>
        expect(runtime.getSessionState()).toMatchObject({
          phase: 'ready',
          configOptions: [modelOption('smart')],
        }),
      );
      expect(fake.setConfigOption).toHaveBeenCalledTimes(2);
      sessions[1].onClose?.();
      expect(runtime.getSessionState()).toMatchObject({
        phase: 'error',
        configOptions: [],
      });
      await runtime.prompt('recover');
      expect(sessions[2].sessionId).toBe('session');
      expect(fake.setConfigOption).toHaveBeenCalledTimes(3);
      selection = {
        ...externalLaunch,
        launch: { ...launch.launch, args: ['different-command-args'] },
      };
      await runtime.resetModel({ rewarm: true });
      await runtime.warm();
      expect(sessions[3].sessionId).toBeUndefined();
      expect(fake.setConfigOption).toHaveBeenCalledTimes(3);
    } finally {
      runtime.dispose();
    }
  });

  it('stages writes directly from the active turn and rejects stale or missing credentials', async () => {
    const { runtime, fake, sessions, token, patches } = setup({
      resolveLaunchSpec: async () => externalLaunch,
    });
    const committed: PatchTransaction[] = [];
    fake.prompt.mockImplementation(async () => {
      expect(runtime.commitMcpPatch(patch, 1)).toMatchObject({
        success: false,
        error: expect.stringContaining('AI 正在编辑'),
      });
      expect(
        runtime.commitMcpPatch(patch, 1, { sessionToken: 'stale' }),
      ).toMatchObject({ success: false });
      expect(sessions[0].canUseTool?.('get_domain_model')).toBe(true);
      expect(
        sessions[0].canUseTool?.('mcp__evidence-mcp__upsert_entities'),
      ).toBe(true);
      expect(sessions[0].canUseTool?.('bash')).toBe(false);
      expect(sessions[0].canUseTool?.('mcp__other__update_entity')).toBe(false);
      expect(await runtime.requestSessionPatch(patch, 'stale')).toMatchObject({
        success: false,
      });
      expect(await runtime.requestSessionPatch(patch, token())).toMatchObject({
        success: true,
        revision: 2,
        undoable: true,
      });
      const current = applyModelPatches(document, patches[0].patches);
      expect(
        await runtime.requestSessionPatch(
          { ...patch, baseline: current },
          token(),
        ),
      ).toMatchObject({
        success: true,
        revision: 2,
        undoable: false,
      });
    });
    await runtime.prompt(
      '修改名称',
      { kind: 'entities', nodeIds: [document.entities[0].id] },
      1,
      committed,
    );
    expect(committed).toEqual(patches);
    expect(patches).toEqual([
      expect.objectContaining({
        source: 'agent',
        baseRevision: 1,
        revision: 2,
        focusNodeId: document.entities[0].id,
      }),
    ]);
    const updated = applyModelPatches(document, patches[0].patches);
    expect(applyModelPatches(updated, patches[0].inversePatches)).toEqual(
      document,
    );
    expect(
      runtime.commitMcpPatch(patch, 2, { sessionToken: token() }),
    ).toMatchObject({ success: false });
    expect(runtime.commitMcpPatch(patch, 1)).toMatchObject({ success: false });
    expect(
      runtime.commitMcpPatch(
        commandPatch(updated, {
          operator: 'update_model_manifest',
          input: { name: 'standalone' },
        }),
        2,
      ),
    ).toMatchObject({
      success: true,
      transaction: { source: 'mcp', revision: 3 },
    });
    runtime.dispose();
  });

  const paymentRuleId = 'rule.request.payment-deadline';
  const paymentExpression = 'self.started_at + duration("48h")';
  const paymentResolution = {
    id: paymentDecisionId,
    action: 'select_alternative',
    alternativeId: 'two-days',
  } as const;
  const paymentReview = {
    kind: 'canvas',
    readOnly: true,
    reviewDiscussion: {
      revision: 2,
      target: { kind: 'assumption', id: paymentDecisionId },
      flowId: directOrderId,
      step: { storyId: directOrderId, stepId: 'bill' },
    },
  } satisfies AgentTurnFocus;
  const paymentProposal = {
    kind: 'revise',
    choice: '自发出起 48 小时',
    alternativeId: 'two-days',
    evidence: [{ storyId: directOrderId, stepId: 'bill' }],
    unresolved: [],
    rules: [{ id: paymentRuleId, expression: paymentExpression }],
  };
  const reviewBlock = (result: unknown) =>
    '\n```evidence-review\n' + JSON.stringify(result) + '\n```\n';
  const finishReview = (text: string): AgentStreamEvent => ({
    type: 'assistant-message',
    done: true,
    parts: [{ type: 'text', text }],
  });

  it('binds same-turn read-only questions to verified receipts and current review evidence', async () => {
    const { document } = await loadStoryLensScenario('decisions');
    const { runtime, fake, emit, patches } = setup(
      {},
      { document, revision: 2 },
    );
    const origin = { storyId: directOrderId, stepId: 'bill', sequence: 2 };
    const source = {
      storyId: directOrderId,
      stepId: 'pay',
      sequence: 3,
      fieldName: 'payment_proof_id',
    };
    const storyQuestion = { origin, revision: 2, flowId: directOrderId };
    const focus = { kind: 'canvas', readOnly: true, storyQuestion } as const;
    const id = crypto.randomUUID();
    const item = { topic: 'source', question: '付款凭证来自哪里？' };
    const reply = (followUps: unknown, extra = {}) =>
      fake.prompt.mockImplementationOnce(async (prompt) => {
        expect(prompt).toContain('followUps');
        emit(
          finishReview(
            '根据下一步凭证。\n```evidence-story\n' +
              JSON.stringify({ ...source, followUps, ...extra }) +
              '\n```',
          ),
        );
      });
    try {
      reply([
        item,
        { ...item, question: '付 款凭证来自哪里?' },
        { ...item, question: '下一步!' },
      ]);
      const original = await runtime.prompt('下一步？', focus, 2, [], id);
      expect(original).toEqual({
        storyAnswerSource: { ...storyQuestion, source },
        followUps: { requestId: id, revision: 2, items: [item] },
      });
      fake.prompt.mockImplementationOnce(async (prompt) => {
        expect(prompt).toContain('"previous"');
        expect(prompt).toContain('下一步？');
        emit(finishReview('已经核实。'));
      });
      await runtime.prompt(
        item.question,
        { ...focus, previousStoryTurnId: id },
        2,
      );
      fake.prompt.mockImplementationOnce(async (prompt) => {
        expect(prompt).not.toContain('"previous"');
        emit(finishReview('另一笔。'));
      });
      await runtime.prompt(
        '这张呢？',
        {
          ...focus,
          previousStoryTurnId: id,
          storyQuestion: { ...storyQuestion, origin: source },
        },
        2,
      );
      for (const invalid of [
        [],
        [item, item, item, item],
        [{ ...item, revision: 2 }],
        [{ ...item, question: '[确认](https://example.com)' }],
      ]) {
        reply(invalid);
        expect(await runtime.prompt('下一步？', focus, 2)).toEqual({
          storyAnswerSource: { ...storyQuestion, source },
        });
      }
      reply([item], { previewId: 'forged' });
      expect(await runtime.prompt('下一步？', focus, 2)).toBeUndefined();
      const clarify = {
        kind: 'clarify',
        known: [],
        unresolved: ['单位'],
        question: '36 的单位是什么？',
        followUps: [item],
      };
      fake.prompt.mockImplementationOnce(async () =>
        emit(finishReview(reviewBlock(clarify))),
      );
      expect(await runtime.prompt('改成 36', paymentReview, 2)).toMatchObject({
        reviewProposal: { suggestion: { kind: 'clarify' } },
        followUps: { items: [item] },
      });
      for (const followUps of [[item], [{ ...item, command: 'confirm' }]]) {
        fake.prompt.mockImplementationOnce(async () =>
          emit(finishReview(reviewBlock({ ...paymentProposal, followUps }))),
        );
        const result = await runtime.prompt('连续两天', paymentReview, 2);
        expect(result?.reviewProposal?.preview).toBeDefined();
        expect(result?.followUps).toBeUndefined();
      }
      expect(patches).toHaveLength(0);
    } finally {
      runtime.dispose();
    }
  });

  it('returns only explicit story citations validated against the original flow and revision', async () => {
    const { document } = await loadStoryLensScenario('decisions');
    const revision = 2;
    const { runtime, fake, emit, patches, token } = setup(
      {},
      { document, revision },
    );
    const origin = { storyId: directOrderId, stepId: 'bill', sequence: 2 };
    const source = {
      storyId: directOrderId,
      stepId: 'pay',
      sequence: 3,
      fieldName: 'asOf',
    };
    const storyQuestion = { flowId: directOrderId, origin, revision };
    const focus = {
      kind: 'canvas',
      readOnly: true,
      storyQuestion,
    } satisfies AgentTurnFocus;
    const answer = (ref: unknown) =>
      '以流程记录中的凭证为依据。\n\n```evidence-story\n' +
      JSON.stringify(ref) +
      '\n```\n';
    try {
      fake.prompt.mockImplementationOnce(async (prompt) => {
        expect(prompt).toContain('付款申请');
        expect(prompt).toContain('只读探问');
        expect(
          await runtime.requestSessionPatch(
            commandPatch(document, {
              operator: 'update_model_manifest',
              input: { name: 'unauthorized' },
            }),
            token(),
          ),
        ).toMatchObject({ success: false });
        emit(finishReview(answer(source)));
      });
      await expect(
        runtime.prompt('下一步凭证何时提交？', focus, revision),
      ).resolves.toEqual({
        storyAnswerSource: { ...storyQuestion, source },
      });

      for (const text of [
        '第 3 步 pay 的 asOf 是已知字段。',
        answer({ ...source, fieldName: 'unknown' }),
        answer({ ...source, sequence: 2 }),
        answer(source) + answer(source),
      ]) {
        fake.prompt.mockImplementationOnce(async () =>
          emit(finishReview(text)),
        );
        await expect(
          runtime.prompt('下一步凭证何时提交？', focus, revision),
        ).resolves.toBeUndefined();
      }
      await expect(
        runtime.prompt('过时的问题', focus, revision + 1),
      ).rejects.toThrow('版本');
      expect(patches).toHaveLength(0);
    } finally {
      runtime.dispose();
    }
  });

  it.each([
    'complete',
    'cancel',
    'denied',
    'timeout',
    'discarded-active',
    'provider-finished',
  ] as const)(
    'runs the combined business review through a saved workspace (%s)',
    async (outcome) => {
      const fixture = await loadStoryLensScenario('combined');
      const baseline = structuredClone(fixture.document);
      const issued = directOrderStep(baseline, 'issued');
      const asOf = issued.asOf!;
      delete issued.asOf;
      const root = await mkdtemp(path.join(tmpdir(), 'story-lens-review-'));
      try {
        await createWorkspace(root, baseline, { githubWorkflows: false });
        const editor = await openEditor(root);
        const initial = editor.snapshot();
        const commitTurn = vi.spyOn(editor, 'commitTurn');
        const nextApproval = () => {
          let resolve!: (ticket: Approval) => void;
          const promise = new Promise<Approval>((accept) => {
            resolve = accept;
          });
          return { promise, resolve };
        };
        let approval = nextApproval();
        const approvals = createApprovals((ticket) => approval.resolve(ticket));
        const { runtime, fake, emit, token } = setup(
          {
            rootPath: editor.root,
            approve: approvals.request,
            transport: {
              publishSessionState: () => undefined,
              publishEvent: () => undefined,
              publishReport: () => undefined,
              publishPatch: (transaction) => editor.commitTurn([transaction]),
            },
          },
          { document: initial.document, revision: initial.revision },
        );
        const saved = () => readWorkspaceSnapshot(root);
        const sync = () => {
          const { document, revision } = editor.snapshot();
          runtime.notifyModelChanged({
            rootPath: editor.root,
            document,
            baseDocument: initial.document,
            revision,
          });
          return { document, revision };
        };
        const edit = (status?: 'gap_reported' | 'accepted') => {
          const { sessionId, revision } = editor.state();
          const scope = {
            sessionId,
            expectedRevision: revision,
            operationId: crypto.randomUUID(),
          };
          const request: EditRequest = status
            ? {
                method: 'model.apply',
                params: {
                  ...scope,
                  operator: 'review_dispute',
                  input: { id: paymentDisputeId, status },
                },
              }
            : { method: 'model.undo', params: scope };
          return editor.edit(request);
        };
        const runReview = (
          text: string,
          focus: AgentTurnFocus,
          taskId?: string,
        ) =>
          runtime.prompt(
            text,
            focus,
            editor.state().revision,
            [],
            taskId,
            undefined,
            (transactions) => editor.commitTurn(transactions),
          );
        const write = (
          command: Parameters<typeof executeOperator>[1],
          source = editor.snapshot().document,
        ) =>
          runtime.requestSessionPatch(commandPatch(source, command), token());

        const approveWrite = async (
          command: Parameters<typeof executeOperator>[1],
          source?: typeof initial.document,
        ) => {
          approval = nextApproval();
          const pending = write(command, source);
          const ticket = await approval.promise;
          expect(ticket.operator).toBe(command.operator);
          approvals.resolve(
            ticket.approvalId,
            ticket.taskId,
            ticket.revision,
            true,
          );
          return pending;
        };

        let expectedOnReopen = initial.document;
        try {
          const { revision } = sync();
          fake.prompt.mockImplementationOnce(async () => {
            expect(
              await write({
                operator: 'update_model_manifest',
                input: { name: 'unauthorized' },
              }),
            ).toMatchObject({ success: false, undoable: false });
            emit(finishReview(reviewBlock(paymentProposal)));
          });
          const previewTurn = await runReview('希望采购方在两天内付款', {
            ...paymentReview,
            reviewDiscussion: { ...paymentReview.reviewDiscussion, revision },
          });
          const preview = previewTurn?.reviewProposal?.preview;
          expect(preview?.facts).toContainEqual(
            expect.objectContaining({
              ...paymentProposal.evidence[0],
              before: '2026-07-06T13:00:00Z',
              after: '2026-07-07T13:00:00Z',
            }),
          );
          if (!preview) throw Error('Expected a computed payment preview');
          expect(editor.snapshot().canUndo).toBe(false);
          const unchanged = await saved();
          const approvalFocus = {
            kind: 'canvas',
            reviewExecution: {
              kind: 'assumption',
              previewId: preview.id,
              revision,
            },
            reviewRequest: {
              kind: 'assumption',
              resolution: preview.resolution,
            },
          } as const;
          const rules = {
            operator: 'mutate_rules' as const,
            input: {
              upsert: [
                {
                  ruleId: paymentRuleId,
                  patch: { expression: paymentExpression },
                },
              ],
            },
          };
          const discussionToken = token();

          const decision = {
            operator: 'resolve_assumptions',
            input: { resolutions: [preview.resolution] },
          } satisfies Parameters<typeof executeOperator>[1];
          const secondApproval = nextApproval();
          fake.prompt.mockImplementationOnce(async () => {
            expect(await approveWrite(rules)).toMatchObject({ success: true });
            const revised = executeOperator(initial.document, rules).document;
            if (outcome !== 'complete') {
              if (outcome === 'timeout')
                vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
              approval = secondApproval;
              expect(await write(decision, revised)).toMatchObject({
                success: false,
                undoable: false,
              });
            } else {
              expect(editor.state().revision).toBe(revision);
              expect(await saved()).toEqual(unchanged);
              expect(await approveWrite(decision, revised)).toMatchObject({
                success: true,
              });
            }
          });
          const execution = runReview(
            '确认刚才的预览',
            approvalFocus,
            'confirm-payment',
          );

          if (outcome !== 'complete') {
            const rejected = expect(execution).rejects.toThrow();
            const ticket = await secondApproval.promise;
            expect(ticket).toMatchObject({
              taskId: 'confirm-payment',
              revision: revision + 1,
              operator: 'resolve_assumptions',
            });
            expect(await saved()).toEqual(unchanged);
            switch (outcome) {
              case 'cancel':
                await runtime.resetModel({ turnId: 'confirm-payment' });
                break;
              case 'denied':
                approvals.resolve(
                  ticket.approvalId,
                  ticket.taskId,
                  ticket.revision,
                  false,
                );
                break;
              case 'timeout':
                await vi.advanceTimersByTimeAsync(120_000);
                vi.useRealTimers();
                break;
              case 'discarded-active':
                runtime.discardReviewPreview(preview.id);
                break;
              case 'provider-finished':
                emit({ type: 'agent-settled', aborted: false });
                expect(() =>
                  approvals.resolve(
                    ticket.approvalId,
                    ticket.taskId,
                    ticket.revision,
                    true,
                  ),
                ).toThrow('APPROVAL_EXPIRED');
                break;
            }
            await rejected;
            expect(() =>
              approvals.resolve(
                ticket.approvalId,
                ticket.taskId,
                ticket.revision,
                true,
              ),
            ).toThrow('APPROVAL_EXPIRED');
            expect(runtime.ownsToken(discussionToken)).toBe(false);
            await expect(
              runReview('重放原确认', approvalFocus),
            ).rejects.toThrow('重新核对');
            expect(commitTurn).not.toHaveBeenCalled();
            expect(editor.snapshot()).toEqual(initial);
            expect(await saved()).toEqual(unchanged);
          } else {
            await execution;
            expect(commitTurn).toHaveBeenCalledExactlyOnceWith([
              expect.objectContaining({
                operator: 'mutate_rules',
                baseRevision: revision,
                revision: revision + 1,
              }),
              expect.objectContaining({
                operator: 'resolve_assumptions',
                baseRevision: revision + 1,
                revision: revision + 2,
              }),
            ]);
            await editor.flush();
            const paid = sync();
            expect(paid.document.assumptions).toContainEqual(
              expect.objectContaining({
                id: paymentDecisionId,
                status: 'user_overridden',
                currentChoice: preview.choice,
              }),
            );
            const { flow } = createStoryIndex(paid.document).read(
              directOrderId,
            );
            expect(
              flow.steps.find(({ stepId }) => stepId === 'bill')?.values
                .expired_at,
            ).toBe('2026-07-07T13:00:00Z');
            expect(
              paid.document.rules.find(({ id }) => id === paymentRuleId)
                ?.expression,
            ).toBe(paymentExpression);

            const report = edit('gap_reported');
            const reported = sync();
            const dispute = reported.document.disputes![0]!;
            expect(dispute.status).toBe('gap_reported');
            const proof = {
              stepRef: dispute.fieldTarget!.targetStepRef,
              proofField: 'paid_minor',
              proofValue: 4500,
              evidenceLabel: '支付回执',
              explanation: '取自该笔支付回执。',
            };
            fake.prompt.mockImplementationOnce(async () => {
              expect(
                await approveWrite({
                  operator: 'upsert_dispute_playbacks',
                  input: {
                    disputes: [
                      {
                        ...dispute,
                        status: 'accepted',
                        evidenceChain: [...dispute.evidenceChain, proof],
                      },
                    ],
                  },
                }),
              ).toMatchObject({ success: true });
            });
            await expect(
              runReview('核对支付流水', {
                kind: 'canvas',
                reviewRequest: { kind: 'dispute', disputeId: paymentDisputeId },
                reviewExecution: { kind: 'dispute', revision: report.revision },
              }),
            ).resolves.toEqual({ proofOutcome: 'ready' });
            const supplemented = sync();
            expect(supplemented.document.disputes?.[0]).toMatchObject({
              status: 'pending_review',
              evidenceChain: [...dispute.evidenceChain, proof],
            });
            edit('accepted');
            const beforeRepair = sync();
            const check = (document = editor.snapshot().document) =>
              previewDelivery({
                rootPath: root,
                document,
                baseDocument: initial.document,
                revision: editor.state().revision,
              });
            const projectedGap = await check(
              storyLensPreviewDraft('combined', beforeRepair.document),
            );
            const readiness = (result: Awaited<ReturnType<typeof check>>) =>
              result.storyReadiness.find(
                ({ storyId }) => storyId === directOrderId,
              );
            expect(readiness(projectedGap)).toMatchObject({
              frontierStepId: 'issued',
              frontierCategory: 'example',
              compiledPrefixLength: 6,
            });
            expect(projectedGap.issues).toContainEqual(
              expect.objectContaining({
                message: expect.stringContaining('invoice_number'),
              }),
            );
            expect(readiness(await check())).toMatchObject({
              frontierStepId: 'issued',
              frontierCategory: 'example',
              compiledPrefixLength: 6,
            });
            const repair = {
              operator: 'upsert_stories',
              input: {
                stories: [
                  {
                    kind: 'fulfillment',
                    storyId: directOrderId,
                    steps: { upsert: [{ id: 'issued', asOf }] },
                  },
                ],
              },
            } satisfies Parameters<typeof executeOperator>[1];
            fake.prompt.mockImplementationOnce(async () => {
              expect(await approveWrite(repair)).toMatchObject({
                success: true,
                undoable: true,
              });
            });
            await runtime.prompt(
              '核对并补齐第七步的演练时点',
              {
                kind: 'canvas',
                rehearsal: { flowId: directOrderId, fromStep: 7, toStep: 7 },
              },
              beforeRepair.revision,
            );
            await editor.flush();
            expect(readiness(await check())).toMatchObject({
              fullyReady: true,
              compiledPrefixLength: 7,
            });
            const complete = await saved();
            expect(directOrderStep(complete.document, 'issued').asOf).toBe(
              asOf,
            );
            const diff = diffDomainModels(initial.document, complete.document);
            expect(diff.rules).toContainEqual(
              expect.objectContaining({
                id: paymentRuleId,
                changeType: 'modified',
                targetExpression: paymentExpression,
              }),
            );
            expect(diff.stories).toContainEqual(
              expect.objectContaining({
                id: directOrderId,
                changeType: 'modified',
              }),
            );
            edit();
            await editor.flush();
            expectedOnReopen = beforeRepair.document;
            expect((await saved()).document).toEqual(expectedOnReopen);
            expect(readiness(await check())).toMatchObject({
              fullyReady: false,
              compiledPrefixLength: 6,
            });
          }
        } finally {
          if (outcome === 'timeout') vi.useRealTimers();
          approvals.close();
          await runtime.resetModel();
          runtime.dispose();
          await editor.close();
        }
        const reopened = await openEditor(root);
        try {
          expect(reopened.snapshot()).toMatchObject({
            revision: 0,
            canUndo: false,
            checkpoints: [],
            document: expectedOnReopen,
          });
          expect(reopened.state().sessionId).not.toBe(initial.sessionId);
          expect(reopened.snapshot().document.disputes?.[0]?.status).toBe(
            outcome === 'complete' ? 'accepted' : 'pending_review',
          );
          expect(
            directOrderStep(reopened.snapshot().document, 'issued').asOf,
          ).toBeUndefined();
        } finally {
          await reopened.close();
        }
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  );

  it.each([
    'settles',
    'missing-decision',
    'label-only',
    'unrelated-write',
    'wrong-rule',
    'no-approval',
    'cancelled',
    'incomplete-response',
    'stale',
    'wrong-choice',
    'wrong-preview',
    'retry',
    'discarded',
    'commit-conflict',
  ] as const)(
    'I1/I5 W3-W5 binds the computed payment preview and %s',
    async (outcome) => {
      const { document } = await loadStoryLensScenario('decisions');
      const approve = vi
        .fn<NonNullable<AgentRuntimeOptions['approve']>>()
        .mockResolvedValue(true);
      const { runtime, fake, token, patches, emit } = setup({
        approve: outcome === 'no-approval' ? undefined : approve,
        resolveLaunchSpec: async () => externalLaunch,
      });
      const staged: PatchTransaction[] = [];
      runtime.notifyModelChanged({
        rootPath,
        document,
        baseDocument: document,
        revision: 2,
      });
      try {
        fake.prompt.mockImplementationOnce(async () => {
          expect(
            await runtime.requestSessionPatch(
              commandPatch(document, {
                operator: 'update_model_manifest',
                input: { name: 'unauthorized' },
              }),
              token(),
            ),
          ).toMatchObject({ success: false, revision: 2, undoable: false });
          emit(finishReview(reviewBlock(paymentProposal)));
        });
        const previewTurn = await runtime.prompt(
          '希望采购方在两天内付款',
          paymentReview,
          2,
          staged,
        );
        const preview = previewTurn?.reviewProposal?.preview;
        expect(preview).toMatchObject({
          resolution: paymentResolution,
          beforeChoice: '自发出起 24 小时',
          flows: expect.arrayContaining([
            { id: directOrderId, label: expect.any(String) },
            { id: 'order-from-quotation', label: expect.any(String) },
          ]),
          facts: expect.arrayContaining([
            expect.objectContaining({
              flowId: directOrderId,
              stepId: 'bill',
              asOf: '2026-07-05T13:00:00Z',
              before: '2026-07-06T13:00:00Z',
              after: '2026-07-07T13:00:00Z',
            }),
          ]),
        });
        expect(staged).toHaveLength(0);
        expect(patches).toHaveLength(0);
        if (!preview) throw Error('Expected a verifiable rewrite');
        const focus: AgentTurnFocus = {
          kind: 'canvas',
          reviewExecution: {
            kind: 'assumption',
            previewId:
              outcome === 'wrong-preview' ? crypto.randomUUID() : preview.id,
            revision: 2,
          },
          reviewRequest: {
            kind: 'assumption',
            resolution:
              outcome === 'wrong-choice'
                ? {
                    id: paymentDecisionId,
                    action: 'override',
                    choice: '无期限',
                  }
                : paymentResolution,
          },
        };
        const rules = {
          operator: 'mutate_rules',
          input: {
            upsert: [
              {
                ruleId: paymentRuleId,
                patch: {
                  expression:
                    outcome === 'wrong-rule'
                      ? 'self.started_at + duration("72h")'
                      : paymentExpression,
                },
              },
            ],
          },
        } as const;
        const ruleEdit = commandPatch(document, {
          ...rules,
          input: { upsert: [...rules.input.upsert] },
        });
        if (outcome === 'stale')
          runtime.notifyModelChanged({
            rootPath,
            document,
            baseDocument: document,
            revision: 3,
          });
        if (outcome === 'discarded') runtime.discardReviewPreview(preview.id);
        if (outcome === 'settles')
          runtime.discardReviewPreview(crypto.randomUUID());
        fake.prompt.mockImplementationOnce(async () => {
          let next = document;
          if (outcome !== 'label-only') {
            expect(
              await runtime.requestSessionPatch(ruleEdit, token()),
            ).toMatchObject({
              success: outcome !== 'wrong-rule' && outcome !== 'no-approval',
            });
            if (outcome === 'no-approval') return;
            if (outcome === 'wrong-rule') {
              await expect(
                runtime.requestSessionPatch(
                  commandPatch(document, {
                    operator: 'mutate_rules',
                    input: {
                      upsert: [
                        {
                          ruleId: paymentRuleId,
                          patch: { expression: paymentExpression },
                        },
                      ],
                    },
                  }),
                  token(),
                ),
              ).resolves.toMatchObject({ success: false, revision: 2 });
              expect(approve).toHaveBeenCalledOnce();
              return;
            }
            next = executeOperator(document, ruleEdit.command).document;
          }
          if (outcome === 'unrelated-write') {
            expect(
              await runtime.requestSessionPatch(
                commandPatch(next, {
                  operator: 'update_model_manifest',
                  input: { name: 'outside the preview' },
                }),
                token(),
              ),
            ).toMatchObject({ success: false });
            return;
          }
          if (outcome === 'missing-decision') return;
          expect(
            await runtime.requestSessionPatch(
              commandPatch(next, {
                operator: 'resolve_assumptions',
                input: { resolutions: [paymentResolution] },
              }),
              token(),
            ),
          ).toMatchObject({ success: outcome !== 'label-only' });
          if (outcome === 'cancelled')
            emit({ type: 'agent-settled', aborted: true });
          if (outcome === 'incomplete-response')
            emit({ type: 'agent-settled', aborted: false, incomplete: true });
          expect(patches).toHaveLength(0);
        });
        const execution = runtime.prompt(
          '确认刚才的预览',
          focus,
          outcome === 'stale' ? 3 : 2,
          staged,
          undefined,
          outcome === 'retry'
            ? previewTurn?.reviewProposal?.requestId
            : undefined,
          () => {
            if (outcome === 'commit-conflict') throw Error('REVISION_CONFLICT');
          },
        );
        if (outcome === 'settles') {
          await execution;
          expect(
            staged.map(({ baseRevision, revision }) => [
              baseRevision,
              revision,
            ]),
          ).toEqual([
            [2, 3],
            [3, 4],
          ]);
          const revised = staged.reduce(
            (doc, transaction) => applyModelPatches(doc, transaction.patches),
            document,
          );
          expect(revised.stories).toEqual(document.stories);
          expect(
            revised.rules.find(({ id }) => id === paymentRuleId)?.expression,
          ).toBe(paymentExpression);
          expect(
            revised.assumptions?.find(({ id }) => id === paymentDecisionId),
          ).toMatchObject({
            status: 'user_overridden',
            currentChoice: '自发出起 48 小时',
          });
          const restored = [...staged]
            .reverse()
            .reduce(
              (doc, transaction) =>
                applyModelPatches(doc, transaction.inversePatches),
              revised,
            );
          expect(restored).toEqual(document);
          await expect(runtime.prompt('重复提交', focus, 4)).rejects.toThrow(
            '重新核对',
          );
        } else {
          await expect(execution).rejects.toThrow();
          expect(staged).toHaveLength(0);
          if (outcome === 'wrong-preview') {
            expect(fake.prompt).toHaveBeenCalledOnce();
            await runtime.prompt(
              '确认当前预览',
              {
                ...focus,
                reviewExecution: {
                  kind: 'assumption',
                  previewId: preview.id,
                  revision: 2,
                },
              },
              2,
              staged,
            );
            expect(staged.map(({ revision }) => revision)).toEqual([3, 4]);
            return;
          }
          const revision = outcome === 'stale' ? 3 : 2;
          expect(
            runtime.commitMcpPatch(
              commandPatch(document, {
                operator: 'update_model_manifest',
                input: { name: 'normal modeling can resume' },
              }),
              revision,
            ),
          ).toMatchObject({
            success: true,
            transaction: { baseRevision: revision },
          });
        }
      } finally {
        runtime.dispose();
      }
    },
  );

  it.each([
    'foreign-reference',
    'duplicate',
    'partial',
    'clarification',
  ] as const)('I2/I4/I5 keeps %s results read-only', async (outcome) => {
    const { document } = await loadStoryLensScenario('decisions');
    const { runtime, fake, emit, patches } = setup();
    runtime.notifyModelChanged({
      rootPath,
      document,
      baseDocument: document,
      revision: 2,
    });
    try {
      fake.prompt.mockImplementationOnce(async () => {
        if (outcome === 'clarification') {
          emit(
            finishReview(
              reviewBlock({
                kind: 'clarify',
                known: ['老客户', '两个工作日', '节假日顺延'],
                unresolved: ['老客户认定', '工作日历', '起算方式'],
                question: '怎样认定老客户？',
              }),
            ),
          );
        } else if (outcome === 'foreign-reference') {
          emit(
            finishReview(
              reviewBlock({
                ...paymentProposal,
                evidence: [{ storyId: directOrderId, stepId: 'ship' }],
              }),
            ),
          );
        } else if (outcome === 'duplicate') {
          emit(
            finishReview(
              reviewBlock(paymentProposal) + reviewBlock(paymentProposal),
            ),
          );
        } else {
          emit({
            ...finishReview(reviewBlock(paymentProposal)),
            type: 'assistant-message',
            done: false,
            parts: [{ type: 'text', text: reviewBlock(paymentProposal) }],
          });
        }
      });
      const result = await runtime.prompt(
        '只让老客户两个工作日内付款，节假日顺延',
        paymentReview,
        2,
      );
      expect(result?.reviewProposal?.preview).toBeUndefined();
      expect(result?.reviewProposal?.suggestion.kind).toBe(
        outcome === 'clarification' ? 'clarify' : undefined,
      );
      expect(patches).toHaveLength(0);
    } finally {
      runtime.dispose();
    }
  });

  it.each([
    'unreported',
    'stale-target',
    'wrong-field',
    'fabricated',
    'changes-reference',
    'nothing-found',
    'still-incomplete',
    'verified',
  ] as const)(
    'D1-D3 supplements only verified proof for %s',
    async (outcome) => {
      const fixture = await loadStoryLensScenario('dispute');
      const baseline = structuredClone(fixture.document);
      if (outcome === 'still-incomplete')
        baseline.disputes![0].evidenceChain[0].proofValue =
          'a-different-receipt';
      const document =
        outcome === 'unreported'
          ? baseline
          : executeOperator(baseline, {
              operator: 'review_dispute',
              input: { id: paymentDisputeId, status: 'gap_reported' },
            }).document;
      const { runtime, fake, token, patches } = setup({
        approve: async () => true,
      });
      runtime.notifyModelChanged({
        rootPath,
        document,
        baseDocument: document,
        revision: 2,
      });
      const committed: PatchTransaction[] = [];
      try {
        fake.prompt.mockImplementationOnce(async () => {
          if (outcome === 'nothing-found') return;
          const dispute = document.disputes![0]!;
          const result = await runtime.requestSessionPatch(
            commandPatch(document, {
              operator: 'upsert_dispute_playbacks',
              input: {
                disputes: [
                  {
                    ...dispute,
                    status: 'accepted',
                    evidenceChain: [
                      ...dispute.evidenceChain.map((item) =>
                        outcome === 'changes-reference'
                          ? { ...item, proofValue: 'rewritten reference' }
                          : item,
                      ),
                      {
                        stepRef: dispute.fieldTarget!.targetStepRef,
                        proofField: 'paid_minor',
                        proofValue: outcome === 'fabricated' ? 7000 : 4500,
                        evidenceLabel: '支付回执',
                        explanation: '从现有回执重算。',
                      },
                    ],
                  },
                ],
              },
            }),
            token(),
          );
          expect(result.success).toBe(
            outcome === 'verified' || outcome === 'still-incomplete',
          );
        });
        const result = runtime.prompt(
          '核对支付流水',
          {
            kind: 'canvas',
            reviewRequest:
              outcome === 'stale-target' || outcome === 'wrong-field'
                ? {
                    kind: 'dispute',
                    targetStepRef: {
                      storyId: directOrderId,
                      stepId: outcome === 'stale-target' ? 'unknown' : 'pay',
                    },
                    fieldName: 'unknown_field',
                  }
                : { kind: 'dispute', disputeId: paymentDisputeId },
            reviewExecution: { kind: 'dispute', revision: 2 },
          },
          2,
          committed,
        );
        if (outcome === 'verified' || outcome === 'still-incomplete') {
          await expect(result).resolves.toEqual({
            proofOutcome: outcome === 'verified' ? 'ready' : 'incomplete',
          });
          expect(committed).toHaveLength(1);
          const after = applyModelPatches(document, committed[0].patches);
          expect(after.stories).toEqual(document.stories);
          expect(after.disputes?.[0]?.status).toBe(
            outcome === 'verified' ? 'pending_review' : 'gap_reported',
          );
          if (outcome === 'still-incomplete')
            expect(() =>
              executeOperator(after, {
                operator: 'review_dispute',
                input: { id: paymentDisputeId, status: 'accepted' },
              }),
            ).toThrow('请先补齐或核对有缺口的凭证');
        } else {
          if (outcome === 'nothing-found')
            await expect(result).resolves.toEqual({
              proofOutcome: 'unchanged',
            });
          else await expect(result).rejects.toThrow();
          if (['unreported', 'stale-target', 'wrong-field'].includes(outcome))
            expect(fake.prompt).not.toHaveBeenCalled();
          expect(committed).toHaveLength(0);
        }
        expect(patches).toHaveLength(0);
      } finally {
        runtime.dispose();
      }
    },
  );

  it('stages only rehearsal fields on existing steps in the requested prefix', async () => {
    const { runtime, fake, sessions, token, patches } = setup({
      resolveLaunchSpec: async () => externalLaunch,
    });
    const model = createDesktopStoryFixture();
    const story = model.stories[0]!;
    const [step, next] = story.steps;
    const asOf = step!.asOf;
    delete step!.asOf;
    runtime.notifyModelChanged({
      rootPath,
      document: model,
      baseDocument: model,
      revision: 2,
    });
    const propose = (changes: Partial<typeof step>) =>
      runtime.requestSessionPatch(
        commandPatch(model, {
          operator: 'upsert_stories',
          input: {
            stories: [
              {
                kind: 'fulfillment',
                storyId: story.id,
                steps: { upsert: [{ id: step!.id, ...changes }] },
              },
            ],
          },
        }),
        token(),
      );
    fake.prompt.mockImplementationOnce(async () => {
      expect(sessions[0].canUseTool?.('upsert_entities')).toBe(false);
      expect(sessions[0].canUseTool?.('upsert_stories')).toBe(true);
      expect(
        await runtime.requestSessionPatch(
          commandPatch(model, {
            operator: 'update_model_manifest',
            input: { name: 'not a sample' },
          }),
          token(),
        ),
      ).toMatchObject({
        success: false,
        error: expect.stringContaining('已有步骤的演练数据'),
      });
      expect(await propose({ id: next!.id })).toMatchObject({
        success: false,
        error: expect.stringContaining('演练缺口范围'),
      });
      expect(await propose({ activity: '修改业务动作' })).toMatchObject({
        success: false,
        error: expect.stringContaining('只能修改 asOf'),
      });
      expect(await propose({ asOf })).toMatchObject({
        success: true,
        undoable: true,
      });
    });
    try {
      await runtime.prompt(
        '拟样',
        {
          kind: 'canvas',
          rehearsal: { flowId: story.id, fromStep: 1, toStep: 1 },
        },
        2,
      );
      expect(patches).toHaveLength(1);
      const after = applyModelPatches(model, patches[0].patches);
      expect(after.stories[0].steps[0].asOf).toBe(asOf);
      expect(applyModelPatches(after, patches[0].inversePatches)).toEqual(
        model,
      );
    } finally {
      runtime.dispose();
    }
  });

  it('revokes read-only credentials before granting writes and reuses ordinary sessions', async () => {
    const {
      runtime,
      fake,
      sessions,
      token,
      patches,
      events,
      releaseStream,
      releaseConfig,
    } = setup({ resolveLaunchSpec: async () => externalLaunch });
    fake.prompt.mockImplementationOnce(async () => {
      expect(await runtime.requestSessionPatch(patch, token())).toMatchObject({
        success: false,
        error: expect.stringContaining('只读'),
      });
      expect(sessions[0].canUseTool?.('get_domain_model')).toBe(true);
      expect(sessions[0].canUseTool?.('upsert_entities')).toBe(false);
    });
    try {
      await runtime.prompt(
        '体检',
        {
          kind: 'entities',
          nodeIds: [document.entities[0].id],
          readOnly: true,
        },
        1,
      );
      expect(patches).toHaveLength(0);
      const readToken = token();
      const [oldListener] = fake.subscribe.mock.calls[0];
      fake.prompt.mockImplementationOnce(async () => {
        expect(runtime.ownsToken(readToken)).toBe(false);
        expect(sessions[0].canUseTool?.('upsert_entities')).toBe(false);
        oldListener({ type: 'agent-settled', aborted: true });
        await expect(
          runtime.requestSessionPatch(patch, readToken),
        ).resolves.toMatchObject({ success: false });
        await expect(
          runtime.requestSessionPatch(patch, token()),
        ).resolves.toMatchObject({ success: true, revision: 2 });
      });
      await runtime.prompt('修改', undefined, 1);
      const writeToken = token();
      await runtime.prompt('继续修改', undefined, 2);
      expect(token()).toBe(writeToken);
      expect(writeToken).not.toBe(readToken);
      expect(fake.start).toHaveBeenCalledTimes(2);
      expect(fake.prompt).toHaveBeenCalledTimes(3);
      expect(releaseStream).toHaveBeenCalledTimes(3);
      expect(releaseConfig).toHaveBeenCalledOnce();
      expect(fake.dispose).toHaveBeenCalledOnce();
      expect(patches.map(({ revision }) => revision)).toEqual([2]);
      const settled = { type: 'agent-settled', aborted: false };
      expect(events).toEqual([settled, settled, settled]);
    } finally {
      runtime.dispose();
    }
  });

  it('cancels once without waiting for the provider and keeps only committed writes', async () => {
    const oldPrompt = Promise.withResolvers<void>();
    const oldAbort = Promise.withResolvers<void>();
    const approval = Promise.withResolvers<boolean>();
    const firstStarted = Promise.withResolvers<void>();
    const nextStarted = Promise.withResolvers<void>();
    const nextPrompt = Promise.withResolvers<void>();
    const approve = vi
      .fn<NonNullable<AgentRuntimeOptions['approve']>>()
      .mockResolvedValue(true)
      .mockResolvedValueOnce(true)
      .mockReturnValueOnce(approval.promise);
    const {
      runtime,
      fake,
      events,
      patches,
      sessions,
      token,
      releaseStream,
      releaseConfig,
    } = setup({ approve, resolveLaunchSpec: async () => externalLaunch });
    let pendingWrite!: Promise<McpPatchResult>;
    const committed: PatchTransaction[] = [];
    const nextPatch = commandPatch(
      executeOperator(document, patch.command).document,
      {
        operator: 'update_model_manifest',
        input: { name: '第二轮提交' },
      },
    );
    fake.abort.mockReturnValueOnce(oldAbort.promise);
    fake.prompt.mockImplementationOnce(async () => {
      await runtime.requestSessionPatch(patch, token());
      pendingWrite = runtime.requestSessionPatch(nextPatch, token());
      firstStarted.resolve();
      await oldPrompt.promise;
    });
    fake.prompt.mockImplementationOnce(() => {
      nextStarted.resolve();
      return nextPrompt.promise;
    });
    try {
      const first = expect(
        runtime.prompt('更新模型名称', undefined, 1, committed, 'first'),
      ).rejects.toBeInstanceOf(AgentTurnCancelledError);
      await firstStarted.promise;
      const oldToken = token();
      const [oldListener] = fake.subscribe.mock.calls[0];
      await runtime.resetModel({ turnId: 'other' });
      expect(runtime.canCancelTurn('first')).toBe(true);
      expect(fake.abort).not.toHaveBeenCalled();
      oldListener({ type: 'agent-settled', aborted: false });
      await runtime.resetModel({ turnId: 'first' });
      await first;
      expect(runtime.canCancelTurn('first')).toBe(false);
      expect(runtime.ownsToken(oldToken)).toBe(false);
      expect(releaseStream).toHaveBeenCalledOnce();
      expect(releaseConfig).toHaveBeenCalledOnce();
      expect(fake.abort).toHaveBeenCalledOnce();
      expect(events).toEqual([{ type: 'agent-settled', aborted: true }]);
      expect(committed.map(({ revision }) => revision)).toEqual([2]);
      expect(approve.mock.calls[1][0].signal.aborted).toBe(true);

      const second = runtime.prompt(
        '继续更新模型名称',
        undefined,
        2,
        [],
        'second',
      );
      oldAbort.resolve();
      await nextStarted.promise;
      expect(fake.dispose.mock.invocationCallOrder[0]).toBeLessThan(
        fake.start.mock.invocationCallOrder[1],
      );
      oldListener({ type: 'assistant-message', parts: [], done: true });
      oldListener({ type: 'agent-settled', aborted: true });
      sessions[0].onClose?.();
      oldPrompt.resolve();
      await expect(pendingWrite).resolves.toMatchObject({ success: false });
      approval.resolve(true);
      await expect(
        runtime.requestSessionPatch(nextPatch, oldToken),
      ).resolves.toMatchObject({ success: false });
      await expect(
        runtime.requestSessionPatch(nextPatch, token()),
      ).resolves.toMatchObject({ success: true, revision: 3 });
      nextPrompt.resolve();
      await second;
      await runtime.resetModel({ turnId: 'second' });
      expect(runtime.ownsToken(token())).toBe(true);
      expect(approve).toHaveBeenCalledTimes(3);
      expect(fake.start).toHaveBeenCalledTimes(2);
      expect(fake.abort).toHaveBeenCalledOnce();
      expect(releaseStream).toHaveBeenCalledTimes(2);
      expect(patches.map(({ turnId, revision }) => [turnId, revision])).toEqual(
        [
          ['first', 2],
          ['second', 3],
        ],
      );
      expect(events).toEqual([
        { type: 'agent-settled', aborted: true },
        { type: 'agent-settled', aborted: false },
      ]);
    } finally {
      oldAbort.resolve();
      oldPrompt.resolve();
      approval.resolve(false);
      nextPrompt.resolve();
      runtime.dispose();
    }
  });

  it.each(['completed', 'aborted', 'incomplete'] as const)(
    'settles a plain %s turn once using the first provider result',
    async (outcome) => {
      const started = Promise.withResolvers<void>();
      const release = Promise.withResolvers<void>();
      const { runtime, fake, emit, events, token, patches, releaseStream } =
        setup({ resolveLaunchSpec: async () => externalLaunch });
      const settled: AgentStreamEvent = {
        type: 'agent-settled',
        aborted: outcome === 'aborted',
        ...(outcome === 'incomplete' && { incomplete: true as const }),
      };
      fake.prompt.mockImplementationOnce(async () => {
        await runtime.requestSessionPatch(patch, token());
        emit(settled);
        emit({ type: 'agent-settled', aborted: outcome === 'completed' });
        emit({ type: 'assistant-message', parts: [], done: true });
        started.resolve();
        await release.promise;
      });
      try {
        const pending = runtime.prompt(
          '更新模型名称',
          undefined,
          1,
          [],
          'settled',
        );
        const result =
          outcome === 'completed'
            ? expect(pending).resolves.toBeUndefined()
            : expect(pending).rejects.toThrow(
                outcome === 'aborted' ? AgentTurnCancelledError : '未完整结束',
              );
        await started.promise;
        expect(runtime.canCancelTurn('settled')).toBe(true);
        expect(events).toEqual([]);
        await expect(
          runtime.setConfigOption('model', 'smart'),
        ).resolves.toMatchObject({
          success: false,
          error: expect.stringContaining('尚未结束'),
        });
        const anotherEdit = commandPatch(
          executeOperator(document, patch.command).document,
          {
            operator: 'update_model_manifest',
            input: { name: '结束后的工具结果' },
          },
        );
        await expect(
          runtime.requestSessionPatch(anotherEdit, token()),
        ).resolves.toMatchObject({ success: false });
        expect(fake.setConfigOption).not.toHaveBeenCalled();
        release.resolve();
        await result;
        expect(events).toEqual([settled]);
        expect(patches.map(({ revision }) => revision)).toEqual([2]);
        expect(releaseStream).toHaveBeenCalledOnce();
        expect(runtime.canCancelTurn('settled')).toBe(false);
        await expect(
          runtime.setConfigOption('model', 'smart'),
        ).resolves.toMatchObject({ success: true });
        expect(fake.setConfigOption).toHaveBeenCalledOnce();
      } finally {
        release.resolve();
        runtime.dispose();
      }
    },
  );

  it('settles a disconnected turn before its provider rejects and reconnects', async () => {
    const started = Promise.withResolvers<void>();
    const provider = Promise.withResolvers<void>();
    const {
      runtime,
      fake,
      sessions,
      token,
      emit,
      events,
      releaseStream,
      releaseConfig,
    } = setup();
    fake.prompt.mockImplementationOnce(() => {
      started.resolve();
      return provider.promise;
    });
    try {
      const first = expect(
        runtime.prompt('连接断开', undefined, 1, [], 'disconnected'),
      ).rejects.toThrow('连接已断开');
      await started.promise;
      const oldToken = token();
      const [oldListener] = fake.subscribe.mock.calls[0];
      sessions[0].onClose?.();
      await first;
      expect(runtime.canCancelTurn('disconnected')).toBe(false);
      expect(runtime.ownsToken(oldToken)).toBe(false);
      expect(runtime.getSessionState()).toMatchObject({ phase: 'error' });
      expect(releaseStream).toHaveBeenCalledOnce();
      expect(releaseConfig).toHaveBeenCalledOnce();
      expect(fake.dispose).toHaveBeenCalledOnce();
      expect(fake.abort).not.toHaveBeenCalled();
      const fresh = {
        type: 'assistant-message',
        parts: [],
        done: true,
      } as const;
      fake.prompt.mockImplementationOnce(async () => {
        oldListener({ type: 'agent-settled', aborted: true });
        emit(fresh);
        provider.reject(new Error('迟到的断线错误'));
      });
      await runtime.prompt('重新连接', undefined, 1);
      const settled = { type: 'agent-settled', aborted: false };
      expect(events).toEqual([settled, fresh, settled]);
      expect(fake.start).toHaveBeenCalledTimes(2);
      expect(releaseStream).toHaveBeenCalledTimes(2);
    } finally {
      provider.resolve();
      runtime.dispose();
    }
  });

  it('waits for the previous writer to close before resuming a cancelled session', async () => {
    const started = Promise.withResolvers<void>();
    const releasing = Promise.withResolvers<void>();
    const released = Promise.withResolvers<void>();
    const { runtime, fake, sessions } = setup();
    const prompt = Promise.withResolvers<void>();
    fake.prompt.mockImplementationOnce(() => {
      started.resolve();
      return prompt.promise;
    });
    fake.dispose.mockImplementationOnce(() => {
      releasing.resolve();
      return released.promise;
    });
    try {
      const first = expect(
        runtime.prompt('first', undefined, 1, [], 'old'),
      ).rejects.toBeInstanceOf(AgentTurnCancelledError);
      await started.promise;
      await runtime.resetModel({ turnId: 'old' });
      await first;
      await releasing.promise;
      const next = runtime.prompt('second');
      await new Promise<void>((resolve) => setImmediate(resolve));
      expect(sessions).toHaveLength(1);
      expect(fake.prompt).toHaveBeenCalledOnce();
      released.resolve();
      await next;
      expect(sessions[1].sessionId).toBe('session');
      expect(fake.dispose).toHaveBeenCalledOnce();
    } finally {
      released.resolve();
      prompt.resolve();
      runtime.dispose();
    }
  });
  it('negotiates and reloads a saved session ID after replacing the client', async () => {
    const sessionDirectory = await mkdtemp(path.join(tmpdir(), 'editor-acp-'));
    const first = setup({ sessionDirectory });
    try {
      await first.runtime.warm();
      expect(
        JSON.parse(
          await readFile(
            path.join(sessionDirectory, 'acp-builtin.json'),
            'utf8',
          ),
        ),
      ).toBe('session');
      expect(first.fake.prompt).not.toHaveBeenCalled();
      await first.runtime.resetModel();
      await first.runtime.prompt('second');
      expect(first.sessions[1].sessionId).toBe('session');
      expect(first.sessions[0].mcpServers).not.toEqual(
        first.sessions[1].mcpServers,
      );
      first.runtime.dispose();
      const reopened = setup({ sessionDirectory });
      await reopened.runtime.prompt('reopened');
      expect(reopened.sessions[0].sessionId).toBe('session');
      reopened.runtime.dispose();
    } finally {
      await rm(sessionDirectory, { recursive: true, force: true });
    }
  });

  it.each(['reset', 'disconnect'] as const)(
    'settles an opening turn on %s without waiting for startup',
    async (outcome) => {
      const starting = Promise.withResolvers<void>();
      const start = Promise.withResolvers<void>();
      const { runtime, fake, token, sessions, releaseConfig } = setup();
      fake.start.mockImplementationOnce(() => {
        starting.resolve();
        return start.promise;
      });
      try {
        const warming = runtime.warm();
        const pending = expect(
          runtime.prompt('等待连接', undefined, 1, [], 'opening'),
        ).rejects.toThrow(outcome === 'reset' ? '已取消' : '连接已断开');
        await starting.promise;
        const oldToken = token();
        expect(runtime.canCancelTurn('opening')).toBe(true);
        await expect(
          runtime.setConfigOption('model', 'smart'),
        ).resolves.toMatchObject({
          success: false,
          error: expect.stringContaining('尚未结束'),
        });
        expect(runtime.ownsToken(oldToken)).toBe(true);
        if (outcome === 'reset')
          await runtime.resetModel({ turnId: 'opening' });
        else sessions[0].onClose?.();
        await pending;
        await expect(warming).resolves.toMatchObject({
          phase: outcome === 'reset' ? 'unconfigured' : 'error',
        });
        expect(runtime.ownsToken(oldToken)).toBe(false);
        expect(fake.dispose).toHaveBeenCalledOnce();
        expect(releaseConfig).toHaveBeenCalledOnce();
        expect(fake.prompt).not.toHaveBeenCalled();
        expect(fake.abort).not.toHaveBeenCalled();
        await runtime.prompt('重新连接', undefined, 1);
        expect(fake.prompt).toHaveBeenCalledOnce();
        expect(fake.start).toHaveBeenCalledTimes(2);
        expect(runtime.ownsToken(token())).toBe(true);
      } finally {
        start.resolve();
        runtime.dispose();
      }
    },
  );

  it('keeps the live sensor baseline and discards stale runs', async () => {
    const pending: ((
      result: Awaited<ReturnType<SensorsEngine['runFullSensors']>>,
    ) => void)[] = [];
    const runFullSensors = vi.fn<SensorsEngine['runFullSensors']>(
      () => new Promise((resolve) => pending.push(resolve)),
    );
    const { runtime, publishReport } = setup({ sensors: { runFullSensors } });
    const first = runtime.runSensors();
    const updated = structuredClone(document);
    updated.entities[0].label = 'new';
    runtime.notifyModelChanged({
      rootPath,
      revision: 2,
      document: updated,
      baseDocument: updated,
    });
    const second = runtime.runSensors();
    expect(runFullSensors.mock.calls[1][0]).toMatchObject({
      document: updated,
      baseDocument: document,
    });
    pending[0]({ report: healthyReport() });
    await first;
    expect(publishReport).not.toHaveBeenCalled();
    pending[1]({ report: healthyReport() });
    await second;
    expect(publishReport).toHaveBeenCalledWith(
      expect.objectContaining({ documentRevision: 2 }),
    );
    runtime.dispose();
  });

  it.each([undefined, '2026-11-12T18:00:00+08:00'])(
    'pins the What-If branch source and preserves confirmed first-step values with asOf %s',
    async (explicitAsOf) => {
      const { runtime, fake, token, patches } = setup();
      const document = createDesktopStoryFixture();
      const request = document.stories[0].steps[1];
      runtime.notifyModelChanged({
        rootPath,
        revision: 2,
        document,
        baseDocument: document,
      });
      const focus = {
        kind: 'what_if' as const,
        flowId: 'procurement',
        storyId: 'procurement',
        stepId: request.id,
        entityId: request.workObjectRef,
        triggerKind: 'missing_confirmation' as const,
      };
      const narration = '未按期收到交付确认，经办方提交仲裁移交单。';
      const triggerAsOf = '2026-11-12T09:00:00.000Z';
      const asOf = explicitAsOf ?? triggerAsOf;
      const values = { case_number: 'A-17' };
      fake.prompt.mockImplementation(async (text) => {
        expect(text).toContain('假设推演和争议举证只读');
        expect(text).toContain(
          '仅在确认触发条件及真实的补偿义务或救济移交后，用 grow_fulfillment 的 breachOutcomes 暂存',
        );
        expect(
          await runtime.handleMcpRead(
            { method: 'get_app_state' },
            { sessionToken: token() },
          ),
        ).toMatchObject({
          selection: { nodeIds: [focus.entityId] },
          whatIf: {
            request: { id: focus.entityId },
            forkSource: {
              storyId: focus.storyId,
              stepId: focus.stepId,
              asOf: triggerAsOf,
            },
            verdict: { breached: true },
          },
        });
        const record = (clock?: string) =>
          runtime.requestSessionPatch(
            {
              operator: 'grow_fulfillment',
              rationale: '按约定记录交付逾期的仲裁移交',
              command: {
                operator: 'grow_fulfillment',
                input: {
                  contractContextRef: document.stories[0]!.primaryContextRef,
                  breachOutcomes: [
                    {
                      requestRef: focus.entityId,
                      condition: '未按期收到交付确认',
                      breachRule: deliveryTimeoutRule,
                      forkSource: {
                        storyId: focus.storyId,
                        stepId: focus.stepId,
                        narration,
                        values,
                        ...(clock !== undefined && { asOf: clock }),
                      },
                      outcome: {
                        kind: 'terminal',
                        terminalRemedyKind: 'arbitration',
                        handoff: {
                          key: 'evidence.handoff',
                          name: 'Arbitration Referral',
                          label: '仲裁移交',
                          keyData: [
                            {
                              name: 'case_number',
                              label: '案号',
                              meaning: '仲裁移交登记编号',
                              valueType: 'string',
                              required: true,
                            },
                          ],
                        },
                      },
                    },
                  ],
                },
              },
              baseline: document,
            },
            token(),
          );
        await expect(
          record(new Date(Date.parse(triggerAsOf) - 1000).toISOString()),
        ).resolves.toMatchObject({
          success: false,
          error: expect.stringContaining('早于当前推演的触发时点'),
          revision: 2,
          undoable: false,
        });
        expect(patches).toHaveLength(0);
        await expect(record(explicitAsOf)).resolves.toMatchObject({
          success: true,
        });
      });
      await runtime.prompt(
        '确认未按期收到交付确认时，交由经办方提交仲裁移交单。',
        focus,
        2,
      );
      const [transaction] = patches;
      const edited = applyModelPatches(document, transaction.patches);
      expect(edited.stories).toContainEqual(
        expect.objectContaining({
          forkedFrom: expect.objectContaining({
            storyId: focus.storyId,
            stepId: focus.stepId,
            asOf,
          }),
          steps: [expect.objectContaining({ asOf, values, narration })],
        }),
      );
      expect(applyModelPatches(edited, transaction.inversePatches)).toEqual(
        document,
      );
      runtime.dispose();
    },
  );
});
