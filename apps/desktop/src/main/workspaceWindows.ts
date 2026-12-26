import { randomUUID } from 'node:crypto';
import { realpathSync } from 'node:fs';
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  type OpenDialogOptions,
  type WebContents,
} from 'electron';
import { createActor, fromPromise, setup } from 'xstate';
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
  ReloadProjectInput,
  InspectDiskResult,
} from '@evidence/desktop-contracts/projects';
import type {
  EvidenceMcpAppRequest,
  EvidenceMcpAppResult,
  McpPatchInput,
  McpPatchResult,
} from '@evidence/mcp';
import { EVIDENCE_IPC_CHANNELS as channels } from '@evidence/desktop-contracts/ipc';
import type { CliSupervisor } from './cliSupervisor';
import type { RuntimeEvent } from './cliHost';
import { runtimeChannels } from '../workspaceBridge';
import {
  createWindowLifecycle,
  type CloseRecovery,
  type OpenWorkspace,
  type WindowLifecycle,
} from './windowLifecycle';
type Snapshot = EditorSnapshot & { root: string };
type Binding = {
  id: number;
  sender: WebContents;
  handle: string;
  root: string;
  identity: string;
  revision: number;
  turn?: { id: string; approvals: Set<string>; dialogs: AbortController };
};
type EditorWindow = { lifecycle: WindowLifecycle; binding?: Binding };
const resultUnknown = 'CLI_DISCONNECTED_RESULT_UNKNOWN';
const invalidHandle = 'INVALID_WORKSPACE_HANDLE';
const reloadInUse = 'WORKSPACE_RELOAD_IN_USE';
const diskChanged = 'WORKSPACE_DISK_CHANGED';
const rootIdentity = (root: string) => {
  const actual = realpathSync.native(root).normalize('NFC');
  return process.platform === 'linux' ? actual : actual.toLowerCase();
};
const quitMachine = setup({
  types: {
    input: {} as () => Promise<boolean>,
    context: {} as { shutdown: () => Promise<boolean> },
  },
  actors: {
    shutdown: fromPromise<boolean, () => Promise<boolean>>(({ input }) =>
      input(),
    ),
  },
}).createMachine({
  context: ({ input }) => ({ shutdown: input }),
  initial: 'active',
  states: {
    active: { on: { quit: 'draining' } },
    draining: {
      invoke: {
        src: 'shutdown',
        input: ({ context }) => context.shutdown,
        onDone: [
          { guard: ({ event }) => event.output, target: 'finished' },
          { target: 'active' },
        ],
        onError: {
          target: 'active',
          actions: () => console.warn('Workspace shutdown failed'),
        },
      },
    },
    finished: { type: 'final' },
  },
});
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
  supervisor: CliSupervisor,
  projectCatalog: ProjectCatalog,
  owns: (sender: WebContents, root: string) => boolean,
) {
  const editors = new Map<WebContents, EditorWindow>();
  const observed = new WeakSet<WebContents>();
  let afterShutdown: (() => Promise<void>) | undefined;
  const quit = createActor(quitMachine, {
    input: async () => {
      if (!(await drain(true))) return false;
      await transientTail;
      await supervisor.shutdown();
      await afterShutdown?.();
      return true;
    },
  }).start();
  function retireTurn(b: Binding) {
    const turn = b.turn;
    b.turn = undefined;
    turn?.dialogs.abort();
  }
  function owner(sender: WebContents, handle?: string) {
    const window = editors.get(sender);
    const b = window?.binding;
    if (
      !window ||
      !b ||
      !owns(sender, b.root) ||
      (handle !== undefined && handle !== b.handle)
    )
      throw Error(invalidHandle);
    if (!supervisor.connected(b.handle)) throw Error(resultUnknown);
    if (!window.lifecycle.state().matches('idle'))
      throw Error('WORKSPACE_CLOSE_IN_PROGRESS');
    return b;
  }
  function request(
    b: Binding,
    method: Method,
    params: Record<string, unknown> = {},
  ) {
    if (!supervisor.connected(b.handle))
      return Promise.reject(Error(resultUnknown));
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
      editors.get(b.sender)?.lifecycle.state().matches('closing')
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
    if (
      turn !== b.turn ||
      editors.get(b.sender)?.binding !== b ||
      !owns(b.sender, b.root)
    )
      return;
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
    event: RuntimeEvent | { type: 'disconnected'; sessionId: string },
  ) {
    const b = editors.get(sender)?.binding;
    if (!b || b.handle !== event.sessionId) return;
    if (event.type === 'disconnected') {
      retireTurn(b);
    } else {
      if (!supervisor.connected(b.handle)) return;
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
          ...(event.type === 'persistence' && { seq: event.seq }),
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
  async function release(b: Binding, discard: boolean, windowLeaving = false) {
    if (!supervisor.connected(b.handle)) {
      if (!discard) throw Error(resultUnknown);
      return;
    }
    if (b.turn) {
      const taskId = b.turn.id;
      retireTurn(b);
      // A shared Runtime session can outlive its initiating window.
      await request(b, 'agent.cancel', { taskId });
    }
    await supervisor.close(
      b.id,
      b.handle,
      discard,
      windowLeaving ? 'workspace.detach' : 'workspace.close',
    );
  }
  function parentFor(sender: WebContents) {
    const window =
      !sender.isDestroyed() && BrowserWindow.fromWebContents(sender);
    return window && !window.isDestroyed() ? window : undefined;
  }
  async function recover(
    b: Binding,
    error: unknown,
    copyError?: unknown,
  ): Promise<CloseRecovery> {
    const cause = failure(error).error;
    const detail =
      copyError === undefined
        ? cause
        : `另存副本失败，请重新选择目录。${failure(copyError).error}`;
    const unknown =
      !supervisor.connected(b.handle) ||
      cause.includes(resultUnknown) ||
      detail.includes(resultUnknown);
    const conflict = /SOURCE_CHANGED|REVISION_CONFLICT/.test(cause);
    const choices: CloseRecovery[] = ['return'];
    const buttons = ['返回编辑器'];
    if (!unknown && !conflict) {
      choices.push('retry');
      buttons.push('重试保存');
    }
    if (!unknown) {
      choices.push('copy');
      buttons.push('另存副本');
    }
    choices.push('discard');
    buttons.push('放弃并关闭');
    const options = {
      type: 'warning' as const,
      message: unknown
        ? '写入结果未知。返回编辑器核对磁盘，或明确放弃并关闭。'
        : conflict
          ? '磁盘版本已变化。请返回编辑器核对，或将修改另存为副本。'
          : '修改尚未保存。',
      detail,
      buttons,
      defaultId: 0,
      cancelId: 0,
    };
    const parent = parentFor(b.sender);
    const { response } = await (parent
      ? dialog.showMessageBox(parent, options)
      : dialog.showMessageBox(options));
    return choices[response] ?? 'return';
  }
  async function closeWindow(
    sender: WebContents,
    editor: EditorWindow,
    windowLeaving: boolean,
  ) {
    const started = editor.lifecycle
      .state()
      .can({ type: 'close', windowLeaving });
    const closed = await editor.lifecycle.close(windowLeaving);
    if (
      !closed &&
      started &&
      !sender.isDestroyed() &&
      editor.binding &&
      supervisor.connected(editor.binding.handle)
    )
      sender.send(runtimeChannels.event, {
        type: 'closeCancelled',
        sessionId: editor.binding.handle,
      });
    if (closed && editors.get(sender) === editor) {
      if (windowLeaving) parentFor(sender)?.close();
      if (editor.lifecycle.state().matches('released')) editors.delete(sender);
    }
    return closed;
  }
  function observe(sender: WebContents) {
    if (observed.has(sender)) return;
    observed.add(sender);
    // A native reload must not replace a disconnected canvas. Only the
    // completed close flow may override the renderer's beforeunload guard.
    sender.on('will-prevent-unload', (event) => {
      const editor = editors.get(sender);
      if (!editor || editor.lifecycle.state().matches('released'))
        event.preventDefault();
    });
    const window = BrowserWindow.fromWebContents(sender);
    window?.on('close', (event) => {
      const editor = editors.get(sender);
      if (!editor || editor.lifecycle.state().matches('released')) return;
      event.preventDefault();
      void closeWindow(sender, editor, true);
    });
    sender.once('destroyed', () => {
      const editor = editors.get(sender);
      if (editor) void closeWindow(sender, editor, true);
    });
  }
  async function drain(windowLeaving = false) {
    const results = await Promise.all(
      [...editors].map(([sender, editor]) =>
        closeWindow(sender, editor, windowLeaving),
      ),
    );
    return results.every(Boolean);
  }
  // The Runtime can share read-only references too. Read and release each disk
  // snapshot before another inspection can obtain the same cached reference.
  let transientTail = Promise.resolve();
  function transientSnapshot(
    method: 'workspace.open' | 'workspace.create',
    params: Record<string, unknown>,
  ) {
    const operation = transientTail.then(async () => {
      const host = await supervisor.start();
      const { sessionId } = await host.call(method, params);
      try {
        const { data } = await host.call('workspace.snapshot', { sessionId });
        return data as Snapshot;
      } finally {
        await host.call('workspace.close', { sessionId });
      }
    });
    transientTail = operation.then(
      () => undefined,
      () => undefined,
    );
    return operation;
  }
  async function transient(
    method: 'workspace.open' | 'workspace.create',
    params: Record<string, unknown>,
  ) {
    const snapshot = await transientSnapshot(method, params);
    return {
      ...projectCatalog.remember(snapshot),
      sourceDigest: snapshot.sourceDigest,
      issues: [],
    };
  }
  async function readDisk(root: string) {
    const snapshot = await transientSnapshot('workspace.open', {
      root,
      readOnly: true,
    });
    if (
      !snapshot.sourceDigest ||
      rootIdentity(snapshot.root) !== rootIdentity(root)
    )
      throw Error('WORKSPACE_DISK_UNAVAILABLE');
    return {
      success: true as const,
      rootPath: root,
      document: snapshot.document,
      sourceDigest: snapshot.sourceDigest,
    };
  }
  function competingOpen(
    sender: WebContents,
    identity: string,
    reload: boolean,
  ) {
    for (const [otherSender, { lifecycle, binding }] of editors) {
      if (otherSender === sender) continue;
      const opening = lifecycle.state().context.opening;
      if (opening?.identity === identity && (reload || opening.reload))
        return true;
      if (
        reload &&
        binding?.identity === identity &&
        supervisor.connected(binding.handle)
      )
        return true;
    }
    return false;
  }
  async function load(
    sender: WebContents,
    editor: EditorWindow,
    { root, identity, reload }: OpenWorkspace,
  ): Promise<OpenProjectResult> {
    const previous = editor.binding;
    let candidate: Binding | undefined;
    let released: Binding | undefined;
    try {
      if (competingOpen(sender, identity, !!reload)) throw Error(reloadInUse);
      if (reload) {
        if (
          !previous ||
          previous.handle !== reload.persistenceId ||
          previous.root !== root ||
          previous.identity !== identity
        )
          throw Error(invalidHandle);
        if (supervisor.sharesSession(previous.handle)) throw Error(reloadInUse);
        // Validate the confirmed disk version before releasing the pending draft.
        const disk = await readDisk(root);
        if (disk.sourceDigest !== reload.sourceDigest) throw Error(diskChanged);
        if (supervisor.sharesSession(previous.handle)) throw Error(reloadInUse);
      }
      let b = previous;
      if (b && (reload || b.root !== root)) {
        const wasConnected = supervisor.connected(b.handle);
        await release(b, !!reload);
        if (wasConnected) released = b;
        b = undefined;
      }
      if (!b) {
        const { handle } = await supervisor.attach(sender.id, root, (event) =>
          notify(sender, event),
        );
        candidate = b = {
          id: sender.id,
          sender,
          handle,
          root,
          identity,
          revision: 0,
        };
      }
      const { data } = await request(b, 'workspace.snapshot');
      const snapshot = data as Snapshot;
      if (
        snapshot.sessionId !== b.handle ||
        rootIdentity(snapshot.root) !== identity ||
        !Number.isSafeInteger(snapshot.revision) ||
        !Number.isSafeInteger(snapshot.persistedRevision) ||
        snapshot.revision < snapshot.persistedRevision ||
        !snapshot.sourceDigest
      )
        throw Error('WORKSPACE_SNAPSHOT_MISMATCH');
      if (
        reload &&
        (snapshot.sourceDigest !== reload.sourceDigest ||
          snapshot.revision !== snapshot.persistedRevision ||
          supervisor.sharesSession(b.handle))
      )
        throw Error(diskChanged);
      if (!sender.isDestroyed() && !owns(sender, root))
        throw Error(invalidHandle);
      if (!supervisor.connected(b.handle)) throw Error(resultUnknown);
      const result = projectCatalog.remember(snapshot);
      b.revision = Math.max(b.revision, snapshot.revision);
      editor.binding = b;
      return {
        ...result,
        snapshot,
        issues: [],
        sourceDigest: snapshot.sourceDigest,
        persistenceId: b.handle,
      };
    } catch (error) {
      if (candidate && supervisor.connected(candidate.handle)) {
        try {
          await release(candidate, true);
        } catch (cleanupError) {
          console.warn('Workspace replacement cleanup failed', cleanupError);
        }
      }
      // A failure after releasing the old Runtime session leaves the renderer
      // on its existing draft, with the old handle locked for disk inspection.
      if (released) {
        notify(sender, { type: 'disconnected', sessionId: released.handle });
        return failure(Error('WORKSPACE_RELOAD_RESULT_UNKNOWN'));
      }
      return failure(error);
    }
  }
  function editorFor(sender: WebContents) {
    const editor = editors.get(sender);
    if (editor) return editor;
    const entry: EditorWindow = {
      lifecycle: createWindowLifecycle({
        open: (intent) => load(sender, entry, intent),
        async close({ windowLeaving }, discard) {
          if (!entry.binding) return;
          await release(entry.binding, discard, windowLeaving);
          delete entry.binding;
        },
        recover: (error, copyError) =>
          recover(entry.binding!, error, copyError),
        async flush() {
          await request(entry.binding!, 'workspace.flush');
        },
        async copy() {
          const parent = parentFor(sender);
          const options: OpenDialogOptions = {
            properties: ['openDirectory', 'createDirectory'],
          };
          const target = await (parent
            ? dialog.showOpenDialog(parent, options)
            : dialog.showOpenDialog(options));
          if (target.canceled || !target.filePaths[0]) return false;
          await mutate(entry.binding!, 'workspace.saveCopy', {
            destination: target.filePaths[0],
          });
          return true;
        },
      }),
    };
    editors.set(sender, entry);
    observe(sender);
    return entry;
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
    async open(sender: WebContents, root: string, reload?: ReloadProjectInput) {
      try {
        if (!quit.getSnapshot().matches('active') || sender.isDestroyed())
          throw Error('WORKSPACE_CLOSE_IN_PROGRESS');
        if (!owns(sender, root)) {
          if (reload || editors.has(sender)) throw Error(invalidHandle);
          return await transient('workspace.open', { root, readOnly: true });
        }
        const identity = rootIdentity(root);
        const editor = editorFor(sender);
        const result = await editor.lifecycle.open({
          type: 'open',
          root,
          identity,
          reload,
        });
        if (
          !editor.binding &&
          editor.lifecycle.state().matches('idle') &&
          editors.get(sender) === editor
        )
          editors.delete(sender);
        return result;
      } catch (error) {
        return failure(error);
      }
    },
    async inspectDisk(
      sender: WebContents,
      root: string,
    ): Promise<InspectDiskResult> {
      const editor = editors.get(sender);
      const binding = editor?.binding;
      try {
        if (
          !editor ||
          !binding ||
          binding.root !== root ||
          !owns(sender, root) ||
          !editor.lifecycle.state().matches('idle') ||
          !quit.getSnapshot().matches('active')
        )
          throw Error(invalidHandle);
        const result = await readDisk(root);
        if (editors.get(sender)?.binding !== binding || !owns(sender, root))
          throw Error(invalidHandle);
        return result;
      } catch (error) {
        return failure(error);
      }
    },
    async create({
      targetPath: root,
      name,
      modelId,
      templateId,
      createDirectory,
    }: Partial<CreateProjectInput> & { name: string }) {
      try {
        if (!quit.getSnapshot().matches('active'))
          throw Error('WORKSPACE_CLOSE_IN_PROGRESS');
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
    async mcpWrite(
      sender: WebContents,
      patch: McpPatchInput,
      mcpOperationId?: string,
      trackOperation?: true,
    ) {
      return (await mutate(owner(sender), 'mcp.write', {
        request: patch,
        ...(mcpOperationId && { mcpOperationId }),
        ...(trackOperation && { trackOperation }),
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
        [...editors.values()].map(async ({ lifecycle, binding }) => {
          if (
            !binding ||
            !lifecycle.state().matches('idle') ||
            !supervisor.connected(binding.handle)
          )
            return;
          await request(binding, 'agent.reset');
          await request(owner(binding.sender, binding.handle), 'agent.warm');
        }),
      );
    },
    reloadWindow(sender: WebContents, ignoreCache: boolean) {
      // Chromium ignores beforeunload until the first user gesture.
      const editor = editors.get(sender);
      if (
        editor &&
        (!editor.lifecycle.state().matches('idle') ||
          !editor.binding ||
          !supervisor.connected(editor.binding.handle))
      )
        return;
      if (ignoreCache) sender.reloadIgnoringCache();
      else sender.reload();
    },
    hasPending: () => editors.size > 0,
    drain: () => drain(),
    registerQuit(finalize?: () => Promise<void>) {
      afterShutdown = finalize;
      quit.subscribe((state) => {
        if (state.matches('finished')) app.quit();
      });
      app.on('before-quit', (event) => {
        if (quit.getSnapshot().matches('finished')) return;
        event.preventDefault();
        quit.send({ type: 'quit' });
      });
    },
  };
}
export type WorkspaceWindows = ReturnType<typeof createWorkspaceWindows>;
