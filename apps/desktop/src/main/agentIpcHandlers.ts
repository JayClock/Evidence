import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { ipcMain, type WebContents } from 'electron';
import { z } from 'zod';
import {
  EVIDENCE_AGENT_IPC_CHANNELS as channels,
  AgentTurnFocusSchema,
  CanvasContextRegistrationSchema,
  McpWriteInputSchema,
  PatchFeedbackSchema,
  SetAgentConfigOptionSchema,
  unconfiguredAgentSessionState,
  type AgentProjectInput,
  type SetAgentConfigOptionResult,
  type AgentActionResult,
  type AgentPromptInput,
  type AgentPromptResult,
  type LiveModelInput,
  type McpWriteSettlement,
  type ModelPatchRequest,
  type PatchTransaction,
  type SensorTriggerInput,
} from '@evidence/desktop-contracts/agentIpc';
import { AgentEventReplay } from './agentEventReplay';
import type {
  EvidenceMcpAppRequest,
  McpBridgeContext,
  McpPatchResult,
} from '@evidence/mcp';
import {
  createAgentRuntime,
  runStoryHardening,
  type HardeningCompletion,
  type AgentRuntime,
  type AgentRuntimeOptions,
} from '@evidence/desktop-services';

export interface AgentIpcOptions {
  createRuntime?: typeof createAgentRuntime;
  resolveLaunchSpec?: AgentRuntimeOptions['resolveLaunchSpec'];
  headlessEntry?: string;
  completeHardening?: HardeningCompletion;
  mcpEndpoint?: AgentRuntimeOptions['mcpEndpoint'];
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
  completeHardening,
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
        publishSessionState: (state) =>
          send(channels.sessionStateChanged, state),
        publishEvent: (event) => {
          owner.prompt?.replay.receive(event);
          send(channels.events, { event, turnId: owner.prompt?.turnId });
        },
        publishReport: (report) => send(channels.report, { report }),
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
    channels.getSessionState,
    (event, input: AgentProjectInput) => {
      const root = canonicalRoot(input.rootPath);
      return (
        existingOwner(event.sender, root)?.runtime.getSessionState() ??
        unconfiguredAgentSessionState(root)
      );
    },
  );
  ipcMain.handle(channels.warmSession, (event, input: AgentProjectInput) =>
    ownerFor(event.sender, input.rootPath).runtime.warm({ force: true }),
  );
  ipcMain.handle(
    channels.setConfigOption,
    async (event, value: unknown): Promise<SetAgentConfigOptionResult> => {
      try {
        const parsed = SetAgentConfigOptionSchema.safeParse(value);
        if (!parsed.success)
          return { success: false, error: '无效的 ACP 会话配置。' };
        const { rootPath, configId, value: selected } = parsed.data;
        const owner = existingOwner(event.sender, canonicalRoot(rootPath));
        if (!owner?.editorId) throw new Error('当前画布尚未同步。');
        return await owner.runtime.setConfigOption(configId, selected);
      } catch (error) {
        return { success: false, error: toMessage(error) };
      }
    },
  );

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
        const retryOfTurnId = z
          .string()
          .uuid()
          .optional()
          .parse(input.retryOfTurnId);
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
            retryOfTurnId,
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
  ipcMain.handle(
    channels.hardenStory,
    async (
      event,
      input: { rootPath: string; document: unknown; job: unknown },
    ) => {
      const root = canonicalRoot(input.rootPath);
      if (!existingOwner(event.sender, root)?.editorId)
        throw new Error('当前工作区尚未连接。');
      const controller = new AbortController();
      const abort = () => controller.abort();
      event.sender.once('destroyed', abort);
      try {
        return await runStoryHardening(
          root,
          input.document,
          input.job,
          completeHardening,
          AbortSignal.any([controller.signal, AbortSignal.timeout(90_000)]),
        );
      } finally {
        event.sender.removeListener('destroyed', abort);
      }
    },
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
    const bindingEditor = previous?.editorId !== input.editorId;
    if (bindingEditor) {
      if (input.revision !== 1) throw new Error('编辑会话已关闭。');
      if (previous?.editorId !== undefined) previous.detach();
    }
    const owner = ownerFor(event.sender, input.rootPath);
    const { editorId, feedback, ...snapshot } = input;
    owner.runtime.notifyModelChanged(
      snapshot,
      PatchFeedbackSchema.optional().parse(feedback),
    );
    owner.editorId = editorId;
    if (bindingEditor) void owner.runtime.warm();
  });
  ipcMain.handle(channels.canvasContext, (event, input: unknown) => {
    const { rootPath, selection } =
      CanvasContextRegistrationSchema.parse(input);
    ownerFor(event.sender, rootPath).runtime.setCanvasSelection(selection);
  });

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
    ): Promise<McpPatchResult> {
      const owner = editorFor(sender);
      if (!owner || !owner.runtime.ownsToken(sessionToken))
        throw new Error('ACP 会话已失效。');
      return owner.runtime.requestSessionPatch(patch, sessionToken);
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
    resetModels: async ({ rewarm = true } = {}) => {
      await Promise.all(
        [...owners.values()].map(({ runtime, editorId }) =>
          runtime.resetModel({ rewarm: rewarm && editorId !== undefined }),
        ),
      );
    },
    dispose: () => {
      mcpWrites.clear();
      for (const owner of owners.values()) owner.detach();
      for (const channel of Object.values(channels))
        if (channel !== channels.sessionStateChanged)
          ipcMain.removeHandler(channel);
    },
  };
};
