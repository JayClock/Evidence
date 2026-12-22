import { assign, fromCallback, fromPromise, setup } from 'xstate';
import type {
  PersistenceState,
  PersistenceStatus,
  ReloadProjectInput,
} from '@evidence/desktop-contracts/projects';
import {
  validateEditorSnapshot,
  type remoteProjection,
} from './remoteProjection';

type Projection = ReturnType<typeof remoteProjection>;
type Binding = { root: string; projection: Projection; handle: string };
type Context = Binding & {
  status: PersistenceState;
  seq: number;
  error: string | null;
};
type Event =
  | { type: 'STATUS'; status: PersistenceStatus }
  | { type: 'DOCUMENT' }
  | { type: 'REFRESH'; handle: string; error: string | null }
  | { type: 'DISCONNECT'; handle: string }
  | { type: 'FLUSH'; handle: string }
  | { type: 'RELOAD'; handle: string; sourceDigest: string; revision: number };

export const errorMessage = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

const unknown =
  'CLI 连接中断，未确认操作的结果未知。请核对磁盘内容后再恢复编辑。';
const lostBinding = (cause: unknown) =>
  /CLI_DISCONNECTED|RESULT_UNKNOWN|SESSION_CLOSED|INVALID_WORKSPACE_HANDLE|INVALID_SNAPSHOT|INVALID_RECEIPT/.test(
    errorMessage(cause),
  );

export async function openEditor(root: string, reload?: ReloadProjectInput) {
  if (!root) throw Error('缺少项目路径：请从仪表盘重新打开项目。');
  const projects = window.evidenceAPI.projects;
  const result = await (reload
    ? projects.open(root, reload)
    : projects.open(root));
  if (!result.success) throw Error(result.error);
  const { project, snapshot, persistenceId } = result;
  if (
    !snapshot ||
    !persistenceId ||
    snapshot.sessionId !== persistenceId ||
    project.rootPath !== root ||
    (reload && reload.sourceDigest !== snapshot.sourceDigest) ||
    (result.sourceDigest !== undefined &&
      result.sourceDigest !== snapshot.sourceDigest)
  )
    throw Error('INVALID_SNAPSHOT');
  validateEditorSnapshot(persistenceId, snapshot);
  return { ...result, persistenceId, snapshot };
}

export const initialStatus = (projection: Projection): PersistenceState => {
  const { persistedRevision, revision } = projection.state();
  return { kind: persistedRevision === revision ? 'persisted' : 'queued' };
};

// Runtime owns the debounce and writes. This observer only accepts events for
// the current binding, including when a status read races a live notification.
const observe = fromCallback<Event, Binding>(({ input, sendBack }) => {
  const { projection, handle } = input;
  const api = window.evidenceAPI.projects;
  const status = (value: PersistenceStatus | null) => {
    if (value && value.persistenceId === handle)
      sendBack({ type: 'STATUS', status: value });
  };
  const failed = (cause: unknown) => {
    if (errorMessage(cause).includes('WORKSPACE_CLOSE_IN_PROGRESS')) return;
    if (lostBinding(cause)) sendBack({ type: 'DISCONNECT', handle });
    else sendBack({ type: 'REFRESH', handle, error: errorMessage(cause) });
  };
  const read = () =>
    void api.readPersistenceStatus(handle).then(status, failed);
  const offStatus = api.onPersistenceStatus(status);
  const offDocument = projection.client.subscribe((event) => {
    if (event.type !== 'document-changed' || projection.handle !== handle)
      return;
    sendBack({ type: 'DOCUMENT' });
    read();
  });
  const offRuntime = api.onRuntimeEvent((raw) => {
    const event = raw as {
      type: string;
      sessionId: string;
      seq: number;
      revision: number;
    };
    if (event.sessionId !== handle) return;
    if (event.type === 'disconnected') sendBack({ type: 'DISCONNECT', handle });
    else if (event.type === 'closeCancelled') {
      // A write may have reached Runtime while its snapshot was refused.
      const revision = projection.client.revision();
      void projection.refresh().then(() => {
        // A changed document has already triggered its own status read.
        if (
          projection.handle === handle &&
          projection.client.revision() === revision
        )
          read();
      }, failed);
    } else void projection.notify(event.seq, event.revision).catch(failed);
  });
  read();
  // Cover the gap between the opening snapshot and subscription.
  void projection.refresh().catch(failed);
  return () => {
    offRuntime();
    offDocument();
    offStatus();
  };
});

const flush = fromPromise(
  async ({ input, signal }: { input: Context; signal: AbortSignal }) => {
    const { projection, handle } = input;
    await projection.drain();
    signal.throwIfAborted();
    const expected = projection.client.revision();
    const receipt = (await window.evidenceAPI.projects.request(
      handle,
      'workspace.flush',
    )) as {
      sessionId: string;
      revision: number;
      persistedRevision: number;
      sourceDigest: string;
    };
    if (
      receipt?.sessionId !== handle ||
      !Number.isSafeInteger(receipt.revision) ||
      receipt.revision < expected ||
      receipt.persistedRevision !== receipt.revision ||
      !receipt.sourceDigest
    )
      throw Error('INVALID_RECEIPT');
    return { revision: receipt.revision, seq: input.seq };
  },
);

const reload = fromPromise<
  void,
  Binding & { sourceDigest: string; revision: number }
>(async ({ input, signal }) => {
  const { projection, root, handle, sourceDigest, revision } = input;
  await projection.drain();
  signal.throwIfAborted();
  if (projection.client.revision() !== revision)
    throw Error('草稿已变化，请重新核对。');
  const next = await openEditor(root, { persistenceId: handle, sourceDigest });
  signal.throwIfAborted();
  if (
    next.persistenceId === handle ||
    next.snapshot.persistedRevision !== next.snapshot.revision
  )
    throw Error('INVALID_SNAPSHOT');
  projection.rebind(next.persistenceId, next.snapshot);
});

export const editorPersistence = setup({
  types: { context: {} as Context, events: {} as Event, input: {} as Binding },
  actors: { observe, flush, reload },
  actions: {
    disconnect: assign(({ context }) => {
      context.projection.disconnect();
      return {
        error: unknown,
        status: { kind: 'unknown', error: unknown } as const,
      };
    }),
    lock: ({ context }) => context.projection.setLocked(true),
    unlock: ({ context }) => context.projection.setLocked(false),
  },
}).createMachine({
  id: 'editorPersistence',
  context: ({ input }) => ({
    ...input,
    status: initialStatus(input.projection),
    seq: -1,
    error: null,
  }),
  initial: 'connected',
  states: {
    connected: {
      invoke: { src: 'observe', input: ({ context }) => context },
      initial: 'ready',
      on: {
        DISCONNECT: {
          guard: ({ context, event }) => event.handle === context.handle,
          target: 'disconnected',
          actions: 'disconnect',
        },
        REFRESH: {
          guard: ({ context, event }) => context.handle === event.handle,
          actions: assign({ error: ({ event }) => event.error }),
        },
        DOCUMENT: {
          actions: assign({
            status: ({ context }) =>
              context.status.kind === 'conflict'
                ? context.status
                : initialStatus(context.projection),
          }),
        },
        STATUS: {
          guard: ({ context, event: { status } }) =>
            status.persistenceId === context.handle &&
            status.seq > context.seq &&
            status.revision === context.projection.client.revision() &&
            context.status.kind !== 'conflict',
          actions: assign({
            status: ({ event }) => event.status,
            seq: ({ event }) => event.status.seq,
          }),
        },
      },
      states: {
        ready: {
          on: {
            FLUSH: {
              guard: ({ context, event }) =>
                event.handle === context.handle &&
                !context.projection.client.isDocumentLocked() &&
                context.status.kind !== 'conflict',
              target: 'flushing',
            },
            RELOAD: {
              guard: ({ context, event }) =>
                event.handle === context.handle &&
                !context.projection.client.isDocumentLocked(),
              target: '#editorPersistence.reloading',
            },
          },
        },
        flushing: {
          invoke: {
            src: 'flush',
            input: ({ context }) => context,
            onDone: {
              target: 'ready',
              actions: assign({
                status: ({ context, event }) =>
                  context.status.kind !== 'conflict' &&
                  event.output.seq === context.seq &&
                  event.output.revision === context.projection.client.revision()
                    ? { kind: 'persisted' }
                    : context.status,
              }),
            },
            onError: [
              {
                guard: ({ event }) =>
                  errorMessage(event.error).includes(
                    'WORKSPACE_CLOSE_IN_PROGRESS',
                  ),
                target: 'ready',
              },
              {
                guard: ({ event }) => lostBinding(event.error),
                target: '#editorPersistence.disconnected',
                actions: 'disconnect',
              },
              {
                target: 'ready',
                actions: assign({
                  status: ({ context, event }) => {
                    if (context.status.kind === 'conflict')
                      return context.status;
                    const error = errorMessage(event.error);
                    return {
                      kind: error.includes('SOURCE_CHANGED')
                        ? 'conflict'
                        : 'failed',
                      error,
                    };
                  },
                }),
              },
            ],
          },
        },
      },
    },
    disconnected: {
      on: {
        RELOAD: {
          guard: ({ context, event }) => event.handle === context.handle,
          target: 'reloading',
        },
      },
    },
    reloading: {
      entry: 'lock',
      invoke: {
        src: 'reload',
        input: ({ context, event }) => {
          if (event.type !== 'RELOAD') throw Error('INVALID_RELOAD');
          return {
            ...context,
            sourceDigest: event.sourceDigest,
            revision: event.revision,
          };
        },
        onDone: {
          target: 'connected',
          actions: [
            assign(({ context }) => ({
              handle: context.projection.handle,
              seq: -1,
              status: initialStatus(context.projection),
              error: null,
            })),
            'unlock',
          ],
        },
        onError: [
          {
            guard: ({ context, event }) =>
              context.status.kind === 'unknown' || lostBinding(event.error),
            target: 'disconnected',
            actions: [
              'disconnect',
              assign({ error: ({ event }) => errorMessage(event.error) }),
            ],
          },
          {
            target: 'connected',
            actions: [
              assign({
                error: ({ event }) =>
                  errorMessage(event.error) === 'WORKSPACE_DISK_CHANGED'
                    ? '磁盘内容已变化，请重新核对。'
                    : errorMessage(event.error),
              }),
              'unlock',
            ],
          },
        ],
      },
    },
  },
});
