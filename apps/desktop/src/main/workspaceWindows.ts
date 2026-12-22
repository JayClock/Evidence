import { randomUUID } from 'node:crypto';
import { BrowserWindow, dialog, ipcMain, type WebContents } from 'electron';
import type { Method } from '@evidence/protocol';
import type { EditorSnapshot } from '@evidence/model-session';
import {
  readPublishedDocumentation,
  type ProjectCatalog,
} from '@evidence/desktop-native/projects';
import { z } from 'zod';
import { openDocumentationWindow } from './documentationWindow';
import type { WorkspaceSettingsUpdate } from '@evidence/desktop-contracts/settings';
import type {
  CreateProjectInput,
  OpenProjectResult,
} from '@evidence/desktop-contracts/projects';
import type {
  EvidenceMcpAppRequest,
  EvidenceMcpAppResult,
  McpPatchInput,
  McpPatchResult,
} from '@evidence/mcp';
import { EVIDENCE_IPC_CHANNELS as channels } from '@evidence/desktop-contracts/ipc';
import type { createCliSupervisor } from './cliSupervisor';
import type { RuntimeEvent } from './cliHost';
import { runtimeChannels } from '../workspaceBridge';

type Supervisor = ReturnType<typeof createCliSupervisor>;
type Snapshot = EditorSnapshot & { root: string };
type Binding = {
  id: number;
  sender: WebContents;
  handle: string;
  root: string;
  revision: number;
  closing?: Promise<boolean>;
  turn?: { id: string; approvals: Set<string>; dialogs: AbortController };
};
const failure = (e: unknown) => ({
  success: false as const,
  error: e instanceof Error ? e.message : String(e),
});

const digest = z.string().regex(/^[0-9a-f]{64}$/);
const documentationInput = z.strictObject({
  handle: z.string().min(1),
  revision: z.number().int().nonnegative(),
  modelDigest: z.string().regex(/^sha256:[0-9a-f]{64}$/),
  openApiDigest: digest,
  operationId: z.string().min(1),
  method: z.enum([
    'GET',
    'POST',
    'PUT',
    'PATCH',
    'DELETE',
    'HEAD',
    'OPTIONS',
    'TRACE',
  ]),
  path: z.string().startsWith('/'),
});

/** Only the native window registry can bind a writable session. */
export function createWorkspaceWindows(
  supervisor: Supervisor,
  projectCatalog: ProjectCatalog,
  owns: (sender: WebContents, root: string) => boolean,
) {
  const editors = new Map<WebContents, Binding>();
  const opening = new Map<
    WebContents,
    { root: string; result: Promise<OpenProjectResult> }
  >();
  const observed = new WeakSet<WebContents>();
  function retireTurn(b: Binding) {
    const turn = b.turn;
    b.turn = undefined;
    turn?.dialogs.abort();
  }
  function owner(sender: WebContents, handle?: string) {
    const b = editors.get(sender);
    if (
      !b ||
      b.closing ||
      !owns(sender, b.root) ||
      (handle !== undefined && handle !== b.handle)
    )
      throw Error('INVALID_WORKSPACE_HANDLE');
    return b;
  }
  function request(
    b: Binding,
    method: Method,
    params: Record<string, unknown> = {},
  ) {
    return supervisor.request(b.id, b.handle, method, params);
  }
  async function mutate(
    b: Binding,
    method: Method,
    params: Record<string, unknown>,
  ) {
    const result = await request(b, method, {
      ...params,
      expectedRevision: b.revision,
      operationId: randomUUID(),
    });
    b.revision = Math.max(b.revision, Number(result.revision));
    return result.data;
  }
  async function ask(b: Binding, event: RuntimeEvent) {
    const { approvalId, operator, actionDigest } = event.data;
    const turn = b.turn;
    // The host broadcasts each ticket to every window on the workspace.
    if (
      !turn ||
      turn.id !== event.taskId ||
      typeof approvalId !== 'string' ||
      turn.approvals.has(approvalId) ||
      b.closing
    )
      return;
    turn.approvals.add(approvalId);
    const win = BrowserWindow.fromWebContents(b.sender);
    const answer =
      win &&
      (await dialog
        .showMessageBox(win, {
          type: 'question',
          message: '允许助手修改工作区？',
          detail: [b.root, operator, actionDigest].join('\n'),
          buttons: ['拒绝', '仅允许本次'],
          defaultId: 0,
          cancelId: 0,
          signal: turn.dialogs.signal,
        })
        .catch(() => null));
    if (turn !== b.turn || owner(b.sender) !== b) return;
    await request(b, 'approval.resolve', {
      approvalId,
      taskId: turn.id,
      operationId: randomUUID(),
      // Reviews can contain multiple staged writes with distinct revisions.
      expectedRevision: event.revision,
      allow: answer?.response === 1,
    });
  }
  function notify(
    sender: WebContents,
    event: RuntimeEvent | { type: 'disconnected' },
  ) {
    const b = editors.get(sender);
    if (!b) return;
    if (event.type === 'disconnected') {
      retireTurn(b);
      editors.delete(sender);
    } else {
      if (b.handle !== event.sessionId) return;
      if (
        b.turn &&
        b.turn.id === event.taskId &&
        (event.type === 'completed' ||
          event.type === 'cancelled' ||
          event.type === 'failed')
      )
        retireTurn(b);
      if (event.type === 'applied')
        b.revision = Math.max(b.revision, event.revision);
      if (event.type === 'approval') void ask(b, event).catch(() => undefined);
      if (event.type === 'persistence' || event.type === 'artifacts') {
        const status = {
          ...(event.data.status as object),
          persistenceId: b.handle,
        };
        if (!sender.isDestroyed())
          sender.send(
            event.type === 'persistence'
              ? channels.persistenceStatus
              : channels.artifactStatus,
            status,
          );
        event = { ...event, data: {} };
      }
    }
    if (!sender.isDestroyed()) sender.send(runtimeChannels.event, event);
  }
  async function close(b: Binding, discard = false, windowLeaving = false) {
    if (b.turn) {
      const taskId = b.turn.id;
      retireTurn(b);
      // Another window may keep the Runtime session alive after this one leaves.
      await request(b, 'agent.cancel', { taskId });
    }
    await supervisor.close(
      b.id,
      b.handle,
      discard,
      windowLeaving ? 'workspace.detach' : 'workspace.close',
    );
    if (editors.get(b.sender) === b) editors.delete(b.sender);
  }
  async function finish(b: Binding, windowLeaving: boolean): Promise<boolean> {
    try {
      await close(b, false, windowLeaving);
      return true;
    } catch {
      if (b.sender.isDestroyed()) return false;
      const window = BrowserWindow.fromWebContents(b.sender);
      if (!window || window.isDestroyed()) return false;
      const { response } = await dialog.showMessageBox(window, {
        type: 'warning',
        message: '修改尚未保存，关闭会丢失本次修改。',
        buttons: ['返回编辑器', '重试', '另存副本', '放弃修改'],
        defaultId: 0,
        cancelId: 0,
      });
      if (response === 1) return finish(b, windowLeaving);
      if (response === 2) {
        const target = await dialog.showOpenDialog(window, {
          properties: ['openDirectory', 'createDirectory'],
        });
        if (target.canceled || !target.filePaths[0]) return false;
        await mutate(b, 'workspace.saveCopy', {
          destination: target.filePaths[0],
        });
      } else if (response !== 3) return false;
      await close(b, true, windowLeaving);
      return true;
    }
  }
  function drain(b: Binding, windowLeaving = false) {
    return (b.closing ??= finish(b, windowLeaving)
      .catch(() => false)
      .finally(() => {
        delete b.closing;
      }));
  }
  function observe(sender: WebContents) {
    if (observed.has(sender)) return;
    observed.add(sender);
    const window = BrowserWindow.fromWebContents(sender);
    window?.on('close', (event) => {
      const b = editors.get(sender);
      if (!b) return;
      event.preventDefault();
      if (!b.closing)
        void drain(b, true).then((ok) => {
          if (ok && !window.isDestroyed()) window.close();
        });
    });
    sender.once('destroyed', () => {
      const b = editors.get(sender);
      // Quitting can start while the detached window is still flushing.
      // Share its pending result before the next window drain begins.
      if (b && !b.closing)
        void drain(b, true).then((ok) => {
          if (!ok) console.warn('Workspace detach failed');
        });
    });
  }
  async function transient(
    method: 'workspace.open' | 'workspace.create',
    params: Record<string, unknown>,
  ) {
    const host = await supervisor.start();
    const { sessionId } = await host.call(method, params);
    try {
      const result = await host.call('workspace.snapshot', { sessionId });
      const snap = result.data as Snapshot;
      return {
        ...projectCatalog.remember(snap),
        sourceDigest: snap.sourceDigest,
        issues: [],
      };
    } finally {
      await host.call('workspace.close', { sessionId });
    }
  }
  async function load(
    sender: WebContents,
    root: string,
    discard: boolean,
  ): Promise<OpenProjectResult> {
    try {
      if (!owns(sender, root) && editors.has(sender))
        throw Error('INVALID_WORKSPACE_HANDLE');
      if (!owns(sender, root))
        return await transient('workspace.open', { root, readOnly: true });
      let b = editors.get(sender);
      if (b && (discard || b.root !== root)) {
        // Parse the replacement before releasing the last in-memory copy.
        if (discard)
          await transient('workspace.open', { root, readOnly: true });
        await close(b, discard);
        b = undefined;
      }
      if (!b) {
        const { handle } = await supervisor.attach(sender.id, root, (event) =>
          notify(sender, event),
        );
        if (!owns(sender, root)) {
          await supervisor.close(sender.id, handle);
          throw Error('SESSION_CLOSED');
        }
        b = { id: sender.id, sender, handle, root, revision: 0 };
        editors.set(sender, b);
        observe(sender);
      }
      const snapshot = (await request(b, 'workspace.snapshot'))
        .data as Snapshot;
      owner(sender, b.handle);
      b.revision = Math.max(b.revision, snapshot.revision);
      return {
        ...projectCatalog.remember(snapshot),
        snapshot,
        issues: [],
        sourceDigest: snapshot.sourceDigest,
        persistenceId: b.handle,
      };
    } catch (error) {
      return failure(error);
    }
  }
  ipcMain.handle(
    channels.openDocumentation,
    async ({ sender, senderFrame }, input: unknown) => {
      try {
        if (!senderFrame || senderFrame !== sender.mainFrame)
          throw Error('INVALID_WORKSPACE_HANDLE');
        const target = documentationInput.parse(input);
        const binding = owner(sender, target.handle);
        if (target.revision !== binding.revision)
          throw Error('接口预览已过期，请重新打开当前接口。');
        const parent = BrowserWindow.fromWebContents(sender);
        if (!parent) throw Error('WINDOW_UNAVAILABLE');
        const publication = readPublishedDocumentation(binding.root, target);
        await openDocumentationWindow({
          parent,
          operationId: target.operationId,
          ...publication,
        });
        return { success: true as const };
      } catch (error) {
        return failure(error);
      }
    },
  );
  ipcMain.handle(
    runtimeChannels.invoke,
    async (
      { sender },
      handle: string,
      method: Method,
      params: Record<string, unknown>,
    ) => {
      const b = owner(sender, handle);
      if (method !== 'agent.start' && method !== 'agent.reply')
        return supervisor.invoke(sender.id, b.handle, method, params);
      if (b.turn) throw Error('TURN_BUSY');
      if (typeof params.taskId !== 'string') throw Error('INVALID_PARAMS');
      const turn = {
        id: params.taskId,
        approvals: new Set<string>(),
        dialogs: new AbortController(),
      };
      b.turn = turn;
      try {
        return await supervisor.invoke(sender.id, b.handle, method, params);
      } catch (error) {
        if (b.turn === turn) retireTurn(b);
        throw error;
      }
    },
  );
  return {
    open(sender: WebContents, root: string, reload?: 'discard-pending') {
      const pending = opening.get(sender);
      if (pending)
        return pending.root === root
          ? pending.result
          : Promise.resolve(failure(Error('INVALID_WORKSPACE_HANDLE')));
      const result = load(sender, root, reload === 'discard-pending').finally(
        () => opening.delete(sender),
      );
      opening.set(sender, { root, result });
      return result;
    },
    async create({
      targetPath: root,
      name,
      modelId,
      templateId,
      createDirectory,
    }: Partial<CreateProjectInput> & { name: string }) {
      try {
        return await transient('workspace.create', {
          root,
          name,
          modelId,
          templateId,
          createDirectory,
        });
      } catch (error) {
        return failure(error);
      }
    },
    async saveDraft(sender: WebContents, handle: string, destination: string) {
      const b = owner(sender, handle);
      const { root } = (await mutate(b, 'workspace.saveDraft', {
        destination,
      })) as { root: string };
      return transient('workspace.open', { root, readOnly: true });
    },
    async flush(sender: WebContents, handle: string) {
      try {
        await request(owner(sender, handle), 'workspace.flush');
        return { success: true as const };
      } catch (error) {
        return failure(error);
      }
    },
    async settings(
      sender: WebContents,
      root: string,
      input?: WorkspaceSettingsUpdate,
    ) {
      const b = owner(sender);
      if (root !== b.root) throw Error('INVALID_WORKSPACE_HANDLE');
      return input
        ? mutate(b, 'workspace.configure', {
            configRevision: input.expectedRevision,
            config: input.config,
          })
        : (await request(b, 'workspace.settings')).data;
    },
    async mcpWrite(sender: WebContents, patch: McpPatchInput) {
      return (await mutate(owner(sender), 'mcp.write', {
        request: patch,
      })) as McpPatchResult;
    },
    async mcpRead(sender: WebContents, message: EvidenceMcpAppRequest) {
      const result = await request(owner(sender), 'mcp.read', {
        request: message,
      });
      return (result.data as { value: EvidenceMcpAppResult }).value;
    },
    async resetModels() {
      await Promise.all(
        [...editors.values()].map(async (b) => {
          await request(b, 'agent.reset');
          await request(b, 'agent.warm');
        }),
      );
    },
    hasPending: () => editors.size > 0 || opening.size > 0,
    async drain() {
      await Promise.allSettled(
        [...opening.values()].map((item) => item.result),
      );
      return (
        await Promise.all([...editors.values()].map((b) => drain(b)))
      ).every(Boolean);
    },
  };
}
export type WorkspaceWindows = ReturnType<typeof createWorkspaceWindows>;
