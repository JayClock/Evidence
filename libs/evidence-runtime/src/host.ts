import { realpathSync } from 'node:fs';
import type { Method, Request } from '@evidence/protocol';
import { automateWorkspace } from './automation.js';
import type { startChainDebug } from './chainDebugService.js';
import { DetachedWorkspaces } from './detachedWorkspaces.js';
import { openEditor } from './editor.js';
import { workspaceIdentities } from './lease.js';
import { createAgentHandlers } from './rpc/handlers/agent.js';
import { debugHandlers } from './rpc/handlers/debug.js';
import { deliveryHandlers } from './rpc/handlers/delivery.js';
import { storyHandlers } from './rpc/handlers/story.js';
import { createWorkspaceHandlers } from './rpc/handlers/workspace.js';
import {
  operationHandler,
  WorkspaceCall,
  type RpcRequest,
  type SessionHandlers,
} from './rpc/request.js';
import { WorkspaceSession, type Notification } from './rpc/session.js';
import type { AgentPorts } from './workspaceAgent.js';
import { WorkspaceOwner, WorkspaceQueue } from './workspaceOwner.js';

export const capabilities: Method[] = [
  'shutdown',
  'workspace.open',
  'workspace.create',
  'workspace.snapshot',
  'workspace.saveDraft',
  'workspace.saveCopy',
  'story.syncReads',
  'workspace.flush',
  'workspace.settings',
  'workspace.configure',
  'workspace.status',
  'workspace.regenerate',
  'mcp.read',
  'mcp.write',
  'sensors.run',
  'sensors.latest',
  'agent.state',
  'agent.warm',
  'agent.configure',
  'agent.reset',
  'agent.selection',
  'workspace.close',
  'model.apply',
  'model.undo',
  'model.redo',
  'checkpoint.create',
  'checkpoint.restore',
  'assumption.resolve',
  'check.run',
  'model.compile',
  'model.inspect',
  'model.lineage',
  'story.compare',
  'story.reviewChanges',
  'story.deleteImpact',
  'story.step',
  'story.read',
  'story.simulate',
  'story.counterexamples',
  'story.saveCounterexample',
  'story.runCounterexamples',
  'journey.run',
  'delivery.preview',
  'delivery.context',
  'delivery.verify',
  'delivery.diff',
  'delivery.export',
  'acceptance.run',
  'debug.start',
  'debug.invoke',
  'debug.reset',
  'debug.stop',
  'debug.run',
  'agent.start',
  'agent.reply',
  'agent.cancel',
  'agent.reviewDiscard',
  'approval.resolve',
  'task.cancel',
  'events.resume',
];

export function createRuntimeHost(
  notify: (message: Notification) => void,
  options: {
    acceptsFollowUps?: () => boolean;
    automated?: boolean;
    resolveProfiles?: Parameters<typeof startChainDebug>[2];
    agent?: AgentPorts;
    drafts?: string;
    templates?: string;
  } = {},
) {
  const sessions = new Map<string, WorkspaceSession>();
  const roots = new Map<string, WorkspaceSession>();
  const requests = new WorkspaceQueue();
  const detached = new DetachedWorkspaces();
  let opening = 0;
  let stopping: Promise<void> | undefined;

  const resolveProfiles = () => options.resolveProfiles;
  const workspace = createWorkspaceHandlers(open, options);
  const handlers: SessionHandlers = {
    ...workspace.handlers,
    ...storyHandlers,
    ...createAgentHandlers(options),
    ...deliveryHandlers,
    ...debugHandlers,
    'workspace.close': (call, { params }) =>
      release(call.session, params.discard),
    'workspace.detach': (call, { params }) =>
      release(call.session, params.discard, true),
    'events.resume': (call, { params }) => call.session.resume(params.after),
    'agent.cancel': (call, { params }) =>
      call.session.cancelTask(params.taskId, true),
    'task.cancel': (call, { params }) => call.session.cancelTask(params.taskId),
    'approval.resolve': operationHandler<'approval.resolve'>(
      (call, { params }) => {
        call.session.resolveApproval(params);
        return { data: { taskId: params.taskId, accepted: true } };
      },
    ),
  };

  async function open(
    root: string,
    readOnly = false,
    deferInitialArtifacts = false,
  ) {
    const real = realpathSync(root);
    const identity = JSON.stringify([readOnly, ...workspaceIdentities(real)]);
    const current = roots.get(identity);
    if (current) {
      current.clients++;
      if (!deferInitialArtifacts) current.automation?.startInitial();
      return current.editor.state();
    }
    if (sessions.size + opening + detached.size >= 64)
      throw Error('SESSION_LIMIT');
    let owner: WorkspaceOwner | undefined;
    opening++;
    try {
      if (!readOnly) owner = await detached.acquire(real);
      const editor = await openEditor(real, {
        readOnly,
        owner,
        applied: (state, feedback) => {
          session.invalidate();
          if (!session.turn) session.agent?.synchronize(feedback);
          session.emit(state.revision, 'applied');
        },
        persisted: (saved) => {
          session.automation?.schedule(saved);
          session.emit(saved.revision, 'persisted', {
            sourceDigest: saved.sourceDigest,
          });
        },
        status: (status) => {
          if (options.automated)
            session.emit(status.revision, 'persistence', { status });
          if (status.kind === 'conflict' || status.kind === 'failed')
            session.emit(status.revision, status.kind);
        },
      });
      const session = new WorkspaceSession(
        editor,
        identity,
        owner,
        notify,
        resolveProfiles,
      );
      if (options.automated && owner) {
        try {
          session.automation = automateWorkspace(editor, owner, (status) =>
            session.emit(status.revision, 'artifacts', { status }),
          );
          if (!deferInitialArtifacts) session.automation.startInitial();
        } catch (error) {
          await editor.close(true);
          throw error;
        }
      }
      roots.set(identity, session);
      sessions.set(editor.state().sessionId, session);
      return editor.state();
    } catch (error) {
      await owner?.pipeline.drain();
      owner?.release();
      throw error;
    } finally {
      opening--;
    }
  }

  async function close(
    session: WorkspaceSession,
    discard = false,
    detach = false,
  ) {
    let retire: (() => void) | undefined;
    await session.editor.close(discard, async () => {
      await session.stopWork();
      if (detach && !discard && session.automation) {
        const pending = await session.automation.detach();
        retire = () => detached.retire(session.editor.root, pending);
      } else await session.automation?.close(discard);
    });
    session.finishClose();
    sessions.delete(session.editor.state().sessionId);
    roots.delete(session.identity);
    if (retire) retire();
    else session.owner?.release();
  }

  async function release(
    session: WorkspaceSession,
    discard?: boolean,
    detach = false,
  ) {
    if (detach && !options.automated) throw Error('METHOD_NOT_FOUND');
    if (session.clients > 1) {
      if (!discard) await session.editor.verifySaved();
      session.clients--;
    } else await close(session, discard, detach);
    return {};
  }

  async function handle(
    request: Request,
    signal?: AbortSignal,
  ): Promise<unknown> {
    signal?.throwIfAborted();
    if (stopping) throw Error('HOST_CLOSING');
    if (request.method === 'agent.cancel' || request.method === 'task.cancel')
      return dispatch(request, signal);
    const { params } = request;
    const session =
      'sessionId' in params ? sessions.get(params.sessionId) : undefined;
    const paths = session ? [session.editor.root] : [];
    if ('root' in params && params.root) paths.push(params.root);
    if ('destination' in params) paths.push(params.destination);
    if (
      request.method === 'delivery.preview' ||
      request.method === 'story.reviewChanges'
    ) {
      // Serialize snapshot capture with edits, not the lifetime of an analysis.
      const { result } = await requests.run(paths, async () => ({
        result: dispatch(request, signal),
      }));
      return result;
    }
    return requests.run(paths, () => dispatch(request, signal));
  }

  async function dispatch(
    request: Request,
    signal?: AbortSignal,
  ): Promise<unknown> {
    signal?.throwIfAborted();
    if (request.method === 'workspace.open') {
      const { root, readOnly, deferInitialArtifacts } = request.params;
      return open(root, readOnly, deferInitialArtifacts);
    }
    if (request.method === 'workspace.create')
      return workspace.create(request.params);
    if (request.method === 'initialize' || request.method === 'shutdown')
      throw Error('METHOD_NOT_FOUND');
    return dispatchSession(request, signal);
  }

  function dispatchSession<M extends keyof SessionHandlers>(
    request: RpcRequest<M>,
    signal?: AbortSignal,
  ) {
    const { method, params } = request;
    const session = sessions.get(params.sessionId);
    if (!session) throw Error('SESSION_CLOSED');
    if (method !== 'workspace.close' && method !== 'workspace.detach')
      session.owner?.assertHeld(session.editor.root);
    const call = new WorkspaceCall(session, signal);
    if ('revision' in params) call.assertRevision(params.revision);
    if (
      call.snapshot.readOnly &&
      (method === 'acceptance.run' || method.startsWith('debug.'))
    )
      throw Error('READ_ONLY');
    if (
      session.turn &&
      'operationId' in params &&
      !method.startsWith('agent.') &&
      method !== 'approval.resolve'
    )
      throw Error('TURN_BUSY');
    return handlers[method](call, request);
  }

  return {
    handle,
    shutdown(discard = false) {
      // Shutdown callers share one barrier. If saving fails, the caller with
      // a live transport can still save a copy, retry, or explicitly discard.
      return (stopping ??= requests
        .drain()
        .then(async () => {
          const results = await Promise.allSettled([
            ...Array.from(sessions.values(), (session) =>
              close(session, discard),
            ),
            detached.drain(),
          ]);
          for (const result of results)
            if (result.status === 'rejected') throw result.reason;
        })
        .catch((error) => {
          stopping = undefined;
          throw error;
        }));
    },
  };
}
