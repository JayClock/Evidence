import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { ipcMain, type WebContents } from 'electron';
import { z } from 'zod';
import {
  EVIDENCE_AGENT_IPC_CHANNELS as channels,
  AgentTurnFocusSchema,
  McpWriteInputSchema,
  type AgentActionResult,
  type AgentPromptInput,
  type AgentPromptResult,
  ResolveAgentPermissionSchema,
  type CanvasContextRegistration,
  type LiveModelInput,
  type McpWriteSettlement,
  type ModelPatchRequest,
  type PatchTransaction,
  type SensorTriggerInput,
} from '@evidence-poc/desktop-contracts/agentIpc';
import { AgentEventReplay } from './agentEventReplay';
import type {
  EvidenceMcpAppRequest,
  McpBridgeContext,
  McpPatchResult,
  McpToolInvocation,
} from '@evidence-poc/evidence-mcp';
import {
  createAgentRuntime,
  type AgentRuntime,
  type AgentRuntimeOptions,
} from './agentRuntime';

export interface AgentIpcOptions {
  createRuntime?: typeof createAgentRuntime;
  resolveLaunchSpec?: AgentRuntimeOptions['resolveLaunchSpec'];
  headlessEntry?: string;
  mcpEndpoint?: string;
  version?: string;
  sessionDirectoryFor?: (root: string, sender: WebContents) => string;
}

type Owner = {
  sender: WebContents;
  runtime: AgentRuntime;
  editorId?: string;
  prompt?: { turnId?: string; replay: AgentEventReplay };
  detach: () => void;
};

const toMessage = (error: unknown): string =>
  error instanceof Error ? error.message : '未知错误。';

/** A project's write stream belongs to the editor that published its live model. */
export const registerAgentIpc = ({
  createRuntime = createAgentRuntime,
  resolveLaunchSpec,
  headlessEntry,
  mcpEndpoint,
  version,
  sessionDirectoryFor,
}: AgentIpcOptions = {}) => {
  const owners = new Map<string, Owner>();
  const mcpWrites = new Map<
    string,
    { owner: Owner; patch: ModelPatchRequest }
  >();
  const canonicalRoot = (rootPath: string) => {
    if (typeof rootPath !== 'string' || !path.isAbsolute(rootPath))
      throw new Error('无效的项目路径。');
    return path.resolve(rootPath);
  };
  const existingOwner = (sender: WebContents, root: string) => {
    const owner = owners.get(root);
    if (owner && owner.sender !== sender)
      throw new Error('该项目已由另一个编辑窗口打开。');
    return owner;
  };
  const ownerFor = (sender: WebContents, rootPath: string): Owner => {
    const root = canonicalRoot(rootPath);
    const existing = existingOwner(sender, root);
    if (existing) return existing;
    const send = (channel: string, payload: object) => {
      if (!sender.isDestroyed()) sender.send(channel, { rootPath, ...payload });
    };
    const sessionDirectory = sessionDirectoryFor?.(root, sender);
    const runtime = createRuntime({
      rootPath,
      resolveLaunchSpec,
      headlessEntry,
      mcpEndpoint,
      version,
      sessionDirectory,
      transport: {
        publishEvent: (event) => {
          owner.prompt?.replay.receive(event);
          send(channels.events, { event, turnId: owner.prompt?.turnId });
        },
        publishReport: (report) => send(channels.report, { report }),
        publishPermission: (request) =>
          send(channels.permissionRequest, request),
        publishPatch: (transaction) =>
          send(channels.patchCommitted, {
            editorId: owner.editorId,
            transaction,
          }),
      },
    });
    const detach = () => {
      sender.removeListener('destroyed', detach);
      runtime.dispose();
      owners.delete(root);
    };
    const owner: Owner = { sender, runtime, detach };
    owners.set(root, owner);
    sender.once('destroyed', detach);
    return owner;
  };

  ipcMain.handle(
    channels.prompt,
    async (event, input: AgentPromptInput): Promise<AgentPromptResult> => {
      const transactions: PatchTransaction[] = [];
      try {
        const owner = existingOwner(
          event.sender,
          canonicalRoot(input.rootPath),
        );
        if (
          !owner?.editorId ||
          input.editorId !== owner.editorId ||
          !Number.isSafeInteger(input.revision) ||
          typeof input.text !== 'string'
        )
          throw new Error('当前画布尚未同步。');
        if (owner.prompt) throw new Error('本轮访谈尚未结束。');
        const focus = AgentTurnFocusSchema.optional().parse(input.focus);
        const turnId = z.string().uuid().optional().parse(input.turnId);
        const replay = new AgentEventReplay();
        owner.prompt = { turnId, replay };
        let action: AgentActionResult;
        try {
          await owner.runtime.prompt(
            input.text,
            focus,
            input.revision,
            transactions,
            turnId,
          );
          action = { success: true };
        } catch (error) {
          action = { success: false, error: toMessage(error) };
        } finally {
          owner.prompt = undefined;
        }
        const events = replay.complete();
        return { ...action, transactions, ...(events && { events }) };
      } catch (error) {
        return { success: false, error: toMessage(error), transactions };
      }
    },
  );

  ipcMain.handle(
    channels.commitMcpPatch,
    (event, value: unknown): McpWriteSettlement => {
      try {
        const input = McpWriteInputSchema.parse(value);
        const pending = mcpWrites.get(input.ticket);
        const owner = existingOwner(
          event.sender,
          canonicalRoot(input.rootPath),
        );
        if (
          !pending ||
          !owner ||
          owner !== pending.owner ||
          owner.editorId !== input.editorId
        )
          throw new Error('MCP 写入请求已失效或不属于当前窗口。');
        mcpWrites.delete(input.ticket);
        return owner.runtime.commitMcpPatch(pending.patch, input.revision);
      } catch (error) {
        return { success: false, error: toMessage(error) };
      }
    },
  );

  ipcMain.handle(
    channels.resolvePermission,
    (event, value: unknown): AgentActionResult => {
      try {
        const request = ResolveAgentPermissionSchema.parse(value);
        const owner = existingOwner(
          event.sender,
          canonicalRoot(request.rootPath),
        );
        if (
          !owner?.runtime.resolvePermission(request.requestId, request.outcome)
        )
          throw new Error('权限审批已结束或不属于当前窗口。');
        return { success: true };
      } catch (error) {
        return { success: false, error: toMessage(error) };
      }
    },
  );
  ipcMain.handle(
    channels.abort,
    async (event, input: { rootPath: string }): Promise<AgentActionResult> => {
      try {
        await existingOwner(
          event.sender,
          canonicalRoot(input.rootPath),
        )?.runtime.abort();
        return { success: true };
      } catch (error) {
        return { success: false, error: toMessage(error) };
      }
    },
  );
  ipcMain.handle(
    channels.triggerSensors,
    async (event, input: SensorTriggerInput) =>
      (
        await ownerFor(event.sender, input.rootPath).runtime.runSensors(
          input.scopeRefs,
        )
      ).report,
  );
  ipcMain.handle(
    channels.latestReport,
    (event, input: { rootPath: string }) =>
      existingOwner(
        event.sender,
        canonicalRoot(input.rootPath),
      )?.runtime.latestReport() ?? null,
  );
  ipcMain.handle(channels.modelChanged, (event, input: LiveModelInput) => {
    if (
      typeof input.editorId !== 'string' ||
      input.editorId.length === 0 ||
      input.editorId.length > 100
    )
      throw new Error('无效的编辑会话。');
    const root = canonicalRoot(input.rootPath);
    const previous = existingOwner(event.sender, root);
    if (previous?.editorId !== input.editorId) {
      if (input.revision !== 1) throw new Error('编辑会话已关闭。');
      if (previous?.editorId !== undefined) previous.detach();
    }
    const owner = ownerFor(event.sender, input.rootPath);
    owner.runtime.notifyModelChanged(input);
    owner.editorId = input.editorId;
  });
  ipcMain.handle(
    channels.canvasContext,
    (event, input: CanvasContextRegistration) => {
      ownerFor(event.sender, input.rootPath).runtime.setCanvasContext(
        input.context,
      );
    },
  );

  const editorFor = (sender: WebContents) =>
    [...owners.values()].find(
      (owner) => owner.sender === sender && owner.editorId !== undefined,
    );

  return {
    sessionContents: (token: string) =>
      [...owners.values()].find(({ runtime }) => runtime.ownsToken(token))
        ?.sender ?? null,
    handleMcpRead: (
      sender: WebContents,
      request: EvidenceMcpAppRequest,
      context: McpBridgeContext,
    ) => editorFor(sender)?.runtime.handleMcpRead(request, context),
    async requestSessionPatch(
      sender: WebContents,
      patch: ModelPatchRequest,
      sessionToken: string,
      tool?: McpToolInvocation,
    ): Promise<McpPatchResult> {
      const owner = editorFor(sender);
      if (!owner || !owner.runtime.ownsToken(sessionToken))
        throw new Error('ACP 会话已失效。');
      return owner.runtime.requestSessionPatch(patch, sessionToken, tool);
    },
    async requestMcpPatch<TResult>(
      sender: WebContents,
      patch: ModelPatchRequest,
      authorize: (ticket: string) => Promise<TResult>,
    ): Promise<TResult> {
      const owner = editorFor(sender);
      if (!owner) throw new Error('当前画布尚未同步。');
      const ticket = randomUUID();
      mcpWrites.set(ticket, { owner, patch });
      try {
        return await authorize(ticket);
      } finally {
        mcpWrites.delete(ticket);
      }
    },
    resetModels: async () => {
      await Promise.all(
        [...owners.values()].map(({ runtime }) => runtime.resetModel()),
      );
    },
    dispose: () => {
      mcpWrites.clear();
      for (const owner of owners.values()) owner.detach();
      for (const channel of Object.values(channels))
        if (channel !== channels.permissionRequest)
          ipcMain.removeHandler(channel);
    },
  };
};
