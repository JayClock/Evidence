import { EventEmitter } from 'node:events';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  EVIDENCE_AGENT_IPC_CHANNELS as channels,
  type AgentSessionState,
  type LiveModelInput,
  type PatchTransaction,
} from '@evidence/desktop-contracts/agentIpc';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { registerAgentIpc } from './agentIpcHandlers';
import { createAgentRuntime } from '@evidence/desktop-services';

type Handler = (event: { sender: unknown }, input: unknown) => unknown;
const ipc = vi.hoisted(() => new Map<string, Handler>());
vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, listener: Handler) => ipc.set(channel, listener),
    removeHandler: (channel: string) => ipc.delete(channel),
  },
}));

const renderer = () =>
  Object.assign(new EventEmitter(), {
    isDestroyed: () => false,
    send: vi.fn(),
  });
const invoke = (
  channel: string,
  sender: ReturnType<typeof renderer>,
  input: unknown,
) => {
  const handler = ipc.get(channel);
  if (!handler) throw new Error(`Missing test IPC handler: ${channel}`);
  return handler({ sender }, input);
};

const rootPath = '/models/procurement';
const document = createDesktopFixture();
const initial: LiveModelInput = {
  rootPath,
  document,
  baseDocument: document,
  revision: 1,
  editorId: 'editor',
};
const transaction: PatchTransaction = {
  id: 'test-commit',
  turnId: '88014208-7b66-4300-b372-5dffd701146f',
  baseRevision: 1,
  revision: 2,
  rationale: 'test',
  operator: 'update_model_manifest',
  source: 'agent',
  affectedIds: [],
  createdIds: [],
  createdEntities: [],
  patches: [{ op: 'replace', path: '/manifest/name', value: 'new' }],
  inversePatches: [
    { op: 'replace', path: '/manifest/name', value: document.manifest.name },
  ],
};
const manifestPatch = {
  operator: 'update_model_manifest',
  rationale: 'MCP 更新名称',
  command: {
    operator: 'update_model_manifest',
    input: { name: 'new' },
  },
  baseline: document,
} as const;

describe('agent transaction IPC', () => {
  it('includes turn usage in the prompt result even if the live event is missed', async () => {
    const owner = renderer();
    const event = {
      type: 'turn-usage',
      usage: {
        llmTurns: 2,
        inputTokens: 10,
        outputTokens: 9,
        cacheReadTokens: 5,
        cacheWriteTokens: 0,
        costUsd: null,
      },
    } as const;
    const binding = registerAgentIpc({
      createRuntime: (options) => ({
        ...createAgentRuntime(options),
        notifyModelChanged: vi.fn(),
        prompt: async () => {
          options.transport.publishEvent(event);
        },
      }),
    });
    try {
      invoke(channels.modelChanged, owner, initial);
      const turnId = transaction.turnId;
      await expect(
        invoke(channels.prompt, owner, {
          rootPath,
          editorId: initial.editorId,
          revision: 1,
          text: 'model',
          turnId,
        }),
      ).resolves.toEqual({ success: true, transactions: [], events: [event] });
      expect(owner.send).toHaveBeenCalledWith(channels.events, {
        rootPath,
        event,
        turnId,
      });
    } finally {
      binding.dispose();
    }
  });

  it('consumes a staged MCP write once and only from the owning editor', async () => {
    const owner = renderer();
    const other = renderer();
    const binding = registerAgentIpc();
    try {
      invoke(channels.modelChanged, owner, initial);
      const result = await binding.requestMcpPatch(
        owner as never,
        manifestPatch,
        async (ticket) => {
          const input = {
            ticket,
            rootPath,
            editorId: initial.editorId,
            revision: 1,
          };
          const unknownTicket = `${ticket.slice(0, -1)}${ticket.endsWith('0') ? '1' : '0'}`;
          for (const sender of [owner, other]) {
            for (const candidateRoot of [rootPath, `${rootPath}-other`]) {
              for (const editorId of [initial.editorId, 'stale']) {
                for (const candidateTicket of [ticket, unknownTicket]) {
                  if (
                    sender === owner &&
                    candidateRoot === rootPath &&
                    editorId === initial.editorId &&
                    candidateTicket === ticket
                  )
                    continue;
                  expect(
                    invoke(channels.commitMcpPatch, sender, {
                      ...input,
                      rootPath: candidateRoot,
                      editorId,
                      ticket: candidateTicket,
                    }),
                  ).toMatchObject({ success: false });
                }
              }
            }
          }
          const committed = invoke(channels.commitMcpPatch, owner, input);
          expect(invoke(channels.commitMcpPatch, owner, input)).toMatchObject({
            success: false,
          });
          return committed;
        },
      );
      expect(result).toMatchObject({
        success: true,
        transaction: {
          operator: 'update_model_manifest',
          source: 'mcp',
          baseRevision: 1,
          revision: 2,
        },
      });
      expect(
        owner.send.mock.calls.filter(
          ([channel]) => channel === channels.patchCommitted,
        ),
      ).toEqual([
        [
          channels.patchCommitted,
          expect.objectContaining({ rootPath, editorId: initial.editorId }),
        ],
      ]);
      expect(other.send).not.toHaveBeenCalled();
    } finally {
      binding.dispose();
    }
  });

  it('requires a new ticket after the owning editor attempts a stale revision', async () => {
    const owner = renderer();
    const binding = registerAgentIpc();
    try {
      invoke(channels.modelChanged, owner, initial);
      const commit = (ticket: string, revision: number) =>
        invoke(channels.commitMcpPatch, owner, {
          ticket,
          rootPath,
          editorId: initial.editorId,
          revision,
        });
      await binding.requestMcpPatch(
        owner as never,
        manifestPatch,
        async (ticket) => {
          expect(commit(ticket, initial.revision + 1)).toMatchObject({
            success: false,
          });
          expect(commit(ticket, initial.revision)).toMatchObject({
            success: false,
          });
        },
      );
      expect(owner.send.mock.calls.map(([channel]) => channel)).not.toContain(
        channels.patchCommitted,
      );
      await expect(
        binding.requestMcpPatch(owner as never, manifestPatch, async (ticket) =>
          commit(ticket, initial.revision),
        ),
      ).resolves.toMatchObject({
        success: true,
        transaction: { baseRevision: 1, revision: 2 },
      });
    } finally {
      binding.dispose();
    }
  });

  it('publishes once to the owning editor and returns committed writes even when the turn fails', async () => {
    const owner = renderer();
    const other = renderer();
    const binding = registerAgentIpc({
      createRuntime: (options) => ({
        ...createAgentRuntime(options),
        notifyModelChanged: vi.fn(),
        prompt: async (_text, _focus, revision, commits, turnId) => {
          expect(revision).toBe(1);
          expect(turnId).toBe(transaction.turnId);
          if (!commits) throw new Error('No transaction collector');
          commits.push(transaction);
          options.transport.publishPatch(transaction);
          throw new Error('provider failed after commit');
        },
      }),
    });
    try {
      invoke(channels.modelChanged, owner, initial);
      expect(() => invoke(channels.modelChanged, other, initial)).toThrow(
        '另一个编辑窗口',
      );
      const input = {
        rootPath,
        text: 'model',
        revision: 1,
        editorId: initial.editorId,
        turnId: transaction.turnId,
      };
      await expect(
        invoke(channels.prompt, owner, { ...input, editorId: 'stale' }),
      ).resolves.toMatchObject({ success: false });
      await expect(
        invoke(channels.prompt, other, input),
      ).resolves.toMatchObject({ success: false });
      await expect(
        invoke(channels.prompt, owner, {
          ...input,
          focus: {
            nodeId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
            inquiry: 'what-if',
          },
        }),
      ).resolves.toMatchObject({ success: false, transactions: [] });
      expect(owner.send).not.toHaveBeenCalledWith(
        channels.patchCommitted,
        expect.anything(),
      );
      const payload = { rootPath, editorId: initial.editorId, transaction };
      await expect(invoke(channels.prompt, owner, input)).resolves.toEqual({
        success: false,
        error: 'provider failed after commit',
        transactions: [transaction],
      });
      expect(
        owner.send.mock.calls.filter(
          ([channel]) => channel === channels.patchCommitted,
        ),
      ).toEqual([[channels.patchCommitted, payload]]);
      expect(other.send).not.toHaveBeenCalled();
    } finally {
      binding.dispose();
    }
    expect(ipc.size).toBe(0);
  });

  it('prewarms only on binding and scopes configuration and broadcasts to the owning editor', async () => {
    const owner = renderer();
    const other = renderer();
    const state: AgentSessionState = {
      rootPath,
      agentId: 'external',
      phase: 'ready',
      configOptions: [],
    };
    const warm = vi.fn(async () => state);
    const dispose = vi.fn();
    const resetModel = vi.fn(async () => undefined);
    const setConfigOption =
      vi.fn<
        (
          id: string,
          value: string | boolean,
        ) => Promise<{ success: true; state: AgentSessionState }>
      >();
    const createRuntime = vi.fn<typeof createAgentRuntime>((options) => {
      setConfigOption.mockImplementation(async () => {
        options.transport.publishSessionState(state);
        return { success: true, state };
      });
      return {
        ...createAgentRuntime(options),
        notifyModelChanged: vi.fn(),
        getSessionState: () => state,
        warm,
        setConfigOption,
        resetModel,
        dispose,
      };
    });
    const binding = registerAgentIpc({ createRuntime });
    const config = { rootPath, configId: 'model', value: 'smart' };
    try {
      expect(
        invoke(channels.getSessionState, owner, { rootPath }),
      ).toMatchObject({ phase: 'unconfigured' });
      await expect(
        invoke(channels.setConfigOption, owner, config),
      ).resolves.toMatchObject({ success: false });
      expect(createRuntime).not.toHaveBeenCalled();
      invoke(channels.modelChanged, owner, initial);
      invoke(channels.modelChanged, owner, { ...initial, revision: 2 });
      expect(warm).toHaveBeenCalledOnce();
      expect(invoke(channels.getSessionState, owner, { rootPath })).toBe(state);
      await expect(
        invoke(channels.warmSession, owner, { rootPath }),
      ).resolves.toBe(state);
      expect(warm).toHaveBeenLastCalledWith({ force: true });
      await expect(
        invoke(channels.setConfigOption, other, config),
      ).resolves.toMatchObject({ success: false });
      for (const invalid of [
        { ...config, extra: true },
        { ...config, configId: '' },
        { ...config, value: 1 },
      ])
        await expect(
          invoke(channels.setConfigOption, owner, invalid),
        ).resolves.toMatchObject({ success: false });
      await expect(
        invoke(channels.setConfigOption, owner, config),
      ).resolves.toEqual({ success: true, state });
      expect(setConfigOption).toHaveBeenCalledExactlyOnceWith('model', 'smart');
      expect(owner.send).toHaveBeenCalledExactlyOnceWith(
        channels.sessionStateChanged,
        state,
      );
      expect(other.send).not.toHaveBeenCalled();
      await binding.resetModels();
      expect(resetModel).toHaveBeenCalledExactlyOnceWith({ rewarm: true });
      owner.emit('destroyed');
      expect(dispose).toHaveBeenCalledOnce();
      expect(
        invoke(channels.getSessionState, other, { rootPath }),
      ).toMatchObject({ phase: 'unconfigured' });
    } finally {
      binding.dispose();
    }
  });

  it('assigns a stable desktop transcript directory to each project', () => {
    const owner = renderer();
    const dispose = vi.fn();
    const createRuntime = vi.fn<typeof createAgentRuntime>((options) => ({
      ...createAgentRuntime(options),
      notifyModelChanged: vi.fn(),
      dispose,
    }));
    const sessionsRoot = path.resolve('desktop-sessions');
    const binding = registerAgentIpc({
      createRuntime,
      sessionDirectoryFor: (root) =>
        path.join(sessionsRoot, path.basename(root)),
    });
    try {
      invoke(channels.modelChanged, owner, initial);
      invoke(channels.modelChanged, owner, {
        ...initial,
        editorId: 'reopened',
      });
      expect(dispose).toHaveBeenCalledOnce();
      expect(createRuntime).toHaveBeenCalledTimes(2);
      expect(() =>
        invoke(channels.modelChanged, owner, { ...initial, revision: 2 }),
      ).toThrow('编辑会话已关闭');
      const first = createRuntime.mock.calls[0]?.[0].sessionDirectory;
      expect(first && path.dirname(first)).toBe(sessionsRoot);
      expect(createRuntime.mock.calls[1]?.[0].sessionDirectory).toBe(first);
      owner.emit('destroyed');
      expect(dispose).toHaveBeenCalledTimes(2);
      invoke(channels.modelChanged, renderer(), {
        ...initial,
        rootPath: '/models/another-project',
      });
      expect(createRuntime.mock.calls[2]?.[0].sessionDirectory).not.toBe(first);
    } finally {
      binding.dispose();
    }
  });
});
