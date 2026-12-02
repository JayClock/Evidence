import { EventEmitter } from 'node:events';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  EVIDENCE_AGENT_IPC_CHANNELS as channels,
  type LiveModelInput,
  type AgentPermissionRequest,
  type PatchTransaction,
} from '@evidence-poc/desktop-contracts/agentIpc';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import { registerAgentIpc } from './agentIpcHandlers';
import { createAgentRuntime } from './agentRuntime';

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
  operator: 'apply_model_patch',
  source: 'agent',
  affectedIds: [],
  createdIds: [],
  createdEntities: [],
  patches: [{ op: 'replace', path: '/manifest/name', value: 'new' }],
  inversePatches: [
    { op: 'replace', path: '/manifest/name', value: document.manifest.name },
  ],
};

describe('agent transaction IPC', () => {
  it('consumes a staged MCP write once and only from the owning editor', async () => {
    const owner = renderer();
    const other = renderer();
    const binding = registerAgentIpc();
    try {
      invoke(channels.modelChanged, owner, initial);
      const result = await binding.requestMcpPatch(
        owner as never,
        {
          operator: 'apply_model_patch',
          rationale: 'MCP 更新名称',
          patches: transaction.patches,
        },
        async (ticket) => {
          const input = {
            ticket,
            rootPath,
            editorId: initial.editorId,
            revision: 1,
          };
          expect(invoke(channels.commitMcpPatch, other, input)).toMatchObject({
            success: false,
          });
          expect(
            invoke(channels.commitMcpPatch, owner, {
              ...input,
              editorId: 'stale',
            }),
          ).toMatchObject({ success: false });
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
          operator: 'apply_model_patch',
          source: 'mcp',
          baseRevision: 1,
          revision: 2,
        },
      });
      expect(owner.send).toHaveBeenCalledExactlyOnceWith(
        channels.patchCommitted,
        expect.objectContaining({ rootPath, editorId: initial.editorId }),
      );
      expect(other.send).not.toHaveBeenCalled();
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
      expect(owner.send).not.toHaveBeenCalled();
      const payload = { rootPath, editorId: initial.editorId, transaction };
      await expect(invoke(channels.prompt, owner, input)).resolves.toEqual({
        success: false,
        error: 'provider failed after commit',
        transactions: [transaction],
      });
      expect(owner.send).toHaveBeenCalledExactlyOnceWith(
        channels.patchCommitted,
        payload,
      );
      expect(other.send).not.toHaveBeenCalled();
    } finally {
      binding.dispose();
    }
    expect(ipc.size).toBe(0);
  });

  it('returns permission decisions only from the editor that issued the turn', async () => {
    const owner = renderer();
    const other = renderer();
    const request = {
      rootPath,
      requestId: '85014208-7b66-4300-b372-5dffd701146f',
      sessionId: 'ACP fixture',
      toolCallId: 'call',
      title: '变更画布',
      kind: 'edit',
      input: { name: 'test' },
      options: [{ optionId: 'once', kind: 'allow_once', name: 'Allow' }],
    } satisfies AgentPermissionRequest;
    const binding = registerAgentIpc({
      createRuntime: (options) => {
        let confirmation: ((outcome: string) => void) | undefined;
        return {
          ...createAgentRuntime(options),
          prompt: async () => {
            const result = new Promise<string>((resolve) => {
              confirmation = resolve;
            });
            options.transport.publishPermission(request);
            expect(await result).toBe('allow_once');
          },
          resolvePermission: (requestId, outcome) => {
            if (!confirmation || requestId !== request.requestId) return false;
            confirmation(outcome);
            confirmation = undefined;
            return true;
          },
        };
      },
    });
    try {
      invoke(channels.modelChanged, owner, initial);
      const pending = invoke(channels.prompt, owner, {
        rootPath,
        text: '更新',
        revision: 1,
        editorId: initial.editorId,
      });
      expect(owner.send).toHaveBeenCalledWith(
        channels.permissionRequest,
        request,
      );
      const response = {
        rootPath,
        requestId: request.requestId,
        outcome: 'allow_once',
      };
      expect(invoke(channels.resolvePermission, other, response)).toMatchObject(
        { success: false },
      );
      expect(
        invoke(channels.resolvePermission, owner, {
          ...response,
          outcome: 'allow_always',
        }),
      ).toMatchObject({ success: false });
      expect(invoke(channels.resolvePermission, owner, response)).toEqual({
        success: true,
      });
      expect(invoke(channels.resolvePermission, owner, response)).toMatchObject(
        { success: false },
      );
      await expect(pending).resolves.toMatchObject({ success: true });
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
