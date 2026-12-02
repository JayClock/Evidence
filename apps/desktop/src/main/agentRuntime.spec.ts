import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type {
  AgentPermissionRequest,
  PatchTransaction,
} from '@evidence-poc/desktop-contracts/agentIpc';
import type {
  AcpAgentSession,
  AcpAgentSessionOptions,
  AcpPermissionRequest,
  AgentStreamEvent,
} from '@evidence-poc/evidence-agent';
import {
  applyModelPatches,
  type ModelPatchRequest,
} from '@evidence-poc/evidence-model-core';
import { MCP_SESSION_TOKEN_ENV } from '@evidence-poc/evidence-mcp';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import { healthyReport } from '@evidence-poc/desktop-testing/desktopApi';
import { createDesktopStoryFixture } from '@evidence-poc/desktop-testing/story';
import type { SensorsEngine } from '@evidence-poc/evidence-agent-sensors';
import { createAgentRuntime, type AgentRuntimeOptions } from './agentRuntime';

const rootPath = path.resolve('/models/procurement');
const document = createDesktopFixture();
const patch: ModelPatchRequest = {
  operator: 'apply_model_patch',
  rationale: '更新名称',
  patches: [{ op: 'replace', path: '/manifest/name', value: 'edited' }],
};
const tool = {
  name: patch.operator,
  input: { rationale: patch.rationale, patches: patch.patches },
};
const launch = {
  agentId: 'builtin',
  launch: { command: process.execPath },
  supportsMcpPassthrough: true,
};
const permission: AcpPermissionRequest = {
  sessionId: 'session',
  toolCall: {
    toolCallId: 'call',
    name: tool.name,
    title: '更新名称',
    kind: 'edit',
    rawInput: tool.input,
  },
  options: [
    { optionId: 'once', name: 'Allow', kind: 'allow_once' },
    { optionId: 'reject', name: 'Deny', kind: 'reject_once' },
  ],
};

const setup = (options: Partial<AgentRuntimeOptions> = {}) => {
  const events: AgentStreamEvent[] = [];
  const patches: PatchTransaction[] = [];
  const permissions: AgentPermissionRequest[] = [];
  const publishReport = vi.fn();
  let update = (_event: AgentStreamEvent) => undefined as void;
  const fake = {
    start: vi.fn(async () => undefined),
    getSessionId: () => 'session',
    prompt: vi.fn(async (_text: string): Promise<void> => undefined),
    abort: vi.fn(async () => undefined),
    dispose: vi.fn(async () => undefined),
    subscribe: (listener: typeof update) => {
      update = listener;
      return () => undefined;
    },
  } satisfies AcpAgentSession;
  const sessions: AcpAgentSessionOptions[] = [];
  const runtime = createAgentRuntime({
    rootPath,
    headlessEntry: '/test/headless.js',
    mcpEndpoint: '/test/bridge.sock',
    resolveLaunchSpec: async () => launch,
    sessionFactory: (options) => {
      sessions.push(options);
      return fake;
    },
    transport: {
      publishEvent: (event) => events.push(event),
      publishReport,
      publishPatch: (patch) => patches.push(patch),
      publishPermission: (request) => permissions.push(request),
    },
    ...options,
  });
  runtime.notifyModelChanged({
    rootPath,
    document,
    baseDocument: document,
    revision: 1,
  });
  return {
    runtime,
    fake,
    sessions,
    events,
    patches,
    permissions,
    publishReport,
    emit: (event: AgentStreamEvent) => update(event),
    token: () =>
      sessions
        .at(-1)!
        .mcpServers.flatMap((server) => ('env' in server ? server.env : []))
        .find(({ name }) => name === MCP_SESSION_TOKEN_ENV)!.value,
  };
};

describe('ACP editor runtime', () => {
  it('starts lazily, pins focus and streams throughout a reused session', async () => {
    const { runtime, fake, sessions, token, events, emit } = setup();
    expect(fake.start).not.toHaveBeenCalled();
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
          { method: 'get_selected_entity' },
          { sessionToken: token() },
        ),
      ).resolves.toMatchObject({ entity: { id: focus.nodeIds[0] } });
      emit({ type: 'agent-settled', aborted: false });
    });
    await runtime.prompt('第一轮', focus, 1);
    await runtime.prompt('第二轮', focus, 1);
    expect(events).toHaveLength(2);
    expect(fake.start).toHaveBeenCalledOnce();
    expect(fake.prompt.mock.calls[0][0]).toContain('【对象焦点：');
    expect(sessions[0]).toMatchObject({
      cwd: rootPath,
      mcpServers: [
        { args: ['/test/headless.js', '--mcp-stdio'], name: 'evidence-mcp' },
      ],
      instructions: expect.any(Array),
    });
    expect(sessions[0].mcpServers[0]).not.toHaveProperty('token');
    expect(runtime.ownsToken(token())).toBe(true);
    runtime.dispose();
    expect(runtime.ownsToken(token())).toBe(false);
  });

  it('matches one ACP permission to one MCP write and rejects unknown, stale, and absent turn credentials', async () => {
    const { runtime, fake, sessions, token, patches, permissions } = setup();
    const committed: PatchTransaction[] = [];
    fake.prompt.mockImplementation(async () => {
      expect(runtime.commitMcpPatch(patch, 1)).toMatchObject({
        success: false,
        error: expect.stringContaining('AI 正在编辑'),
      });
      expect(
        runtime.commitMcpPatch(patch, 1, { sessionToken: 'stale' }),
      ).toMatchObject({ success: false });
      const read = {
        ...permission,
        toolCall: { toolCallId: 'read', title: 'Read', kind: 'read' as const },
      };
      await expect(sessions[0].requestPermission(read)).resolves.toEqual({
        outcome: { outcome: 'selected', optionId: 'once' },
      });
      expect(permissions).toHaveLength(0);
      const approval = sessions[0].requestPermission(permission);
      expect(permissions[0]).toMatchObject({
        rootPath,
        sessionId: 'session',
        title: '更新名称',
        modelChange: true,
      });
      expect(
        runtime.resolvePermission(permissions[0].requestId, 'allow_once'),
      ).toBe(true);
      expect(
        runtime.resolvePermission(permissions[0].requestId, 'allow_once'),
      ).toBe(false);
      await expect(approval).resolves.toEqual({
        outcome: { outcome: 'selected', optionId: 'once' },
      });
      expect(
        await runtime.requestSessionPatch(patch, token(), tool),
      ).toMatchObject({ success: true, revision: 2, undoable: true });
      expect(permissions).toHaveLength(1);
      const repeat = runtime.requestSessionPatch(patch, token(), tool);
      expect(permissions).toHaveLength(2);
      expect(permissions[1].title).toBe('应用模型补丁');
      runtime.resolvePermission(permissions[1].requestId, 'reject_once');
      expect(await repeat).toMatchObject({ success: false });
    });
    await runtime.prompt(
      '改名称',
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
        {
          ...patch,
          patches: [
            { op: 'replace', path: '/manifest/name', value: 'standalone' },
          ],
        },
        2,
      ),
    ).toMatchObject({
      success: true,
      transaction: { source: 'mcp', revision: 3 },
    });
    runtime.dispose();
  });

  it('denies writes during a read-only inquiry and when a pending approval is cancelled', async () => {
    const { runtime, fake, sessions, token, permissions } = setup();
    fake.prompt.mockImplementationOnce(async () => {
      expect(
        await runtime.requestSessionPatch(patch, token(), tool),
      ).toMatchObject({
        success: false,
        error: expect.stringContaining('只读'),
      });
      expect(await sessions[0].requestPermission(permission)).toMatchObject({
        outcome: { optionId: 'reject' },
      });
    });
    await runtime.prompt(
      '体检',
      { kind: 'entities', nodeIds: [document.entities[0].id], readOnly: true },
      1,
    );
    expect(permissions).toHaveLength(0);
    fake.prompt.mockImplementationOnce(async () => {
      const pending = sessions[0].requestPermission(permission);
      await runtime.abort();
      expect(await pending).toEqual({ outcome: { outcome: 'cancelled' } });
      expect(
        runtime.resolvePermission(permissions[0].requestId, 'allow_once'),
      ).toBe(false);
      expect(
        runtime.commitMcpPatch(patch, 1, { sessionToken: token() }),
      ).toMatchObject({ success: false });
    });
    await runtime.prompt('停止', undefined, 1);
    expect(fake.abort).toHaveBeenCalledOnce();
    runtime.dispose();
  });

  it('negotiates and reloads a saved session ID after replacing the client', async () => {
    const sessionDirectory = await mkdtemp(path.join(tmpdir(), 'editor-acp-'));
    const first = setup({ sessionDirectory });
    try {
      await first.runtime.prompt('first');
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

  it('disposes a concurrently opening client when configuration changes', async () => {
    const { runtime, fake, token } = setup();
    let finish = () => undefined as void;
    fake.start.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = () => resolve(undefined);
        }),
    );
    const pending = expect(runtime.prompt('obsolete')).rejects.toThrow(
      '已取消',
    );
    await vi.waitFor(() => expect(fake.start).toHaveBeenCalled());
    expect(runtime.ownsToken(token())).toBe(true);
    await runtime.resetModel();
    expect(runtime.ownsToken(token())).toBe(false);
    finish();
    await pending;
    expect(fake.dispose).toHaveBeenCalled();
    expect(fake.prompt).not.toHaveBeenCalled();
    runtime.dispose();
  });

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

  it('provides What-If context and a pinned fork source to MCP', async () => {
    const { runtime, fake, token } = setup();
    const document = createDesktopStoryFixture();
    const [sign, request, confirmation] = document.stories[0].steps;
    sign.values = { signed_at: sign.asOf };
    request.values = {
      started_at: request.asOf,
      expired_at: '2026-11-11T09:00:00Z',
    };
    confirmation.values = { confirmed_at: confirmation.asOf };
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
    fake.prompt.mockImplementation(async (text) => {
      expect(text).toContain('异常探问');
      expect(
        await runtime.handleMcpRead(
          { method: 'get_app_state' },
          { sessionToken: token() },
        ),
      ).toMatchObject({
        selection: { nodeIds: [focus.entityId] },
        whatIf: {
          request: { id: focus.entityId },
          forkSource: { storyId: focus.storyId, stepId: focus.stepId },
          verdict: { breached: true },
        },
      });
    });
    await runtime.prompt('核对违约结果', focus, 2);
    runtime.dispose();
  });
});
