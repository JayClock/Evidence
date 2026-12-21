import {
  assign,
  createActor,
  fromPromise,
  setup,
  type ActorRefFrom,
  type SnapshotFrom,
} from 'xstate';
import type {
  ChainSnapshot,
  ChainStartInput,
  EvidenceChainDebugApi,
} from '@evidence/desktop-contracts/chainDebug';
import type { ChainRunReport } from './useChainSession';

type Owner = {
  api: EvidenceChainDebugApi;
  request: ChainStartInput;
  onReset: () => void;
};
type Progress = {
  snapshot: ChainSnapshot;
  report?: ChainRunReport;
  error?: string;
};
type Execution = (session: {
  id: string;
  snapshot: ChainSnapshot;
  roles: ReadonlyMap<string, string>;
  active: () => boolean;
  publish: (progress: Progress) => void;
}) => Promise<void>;
type Command =
  | { type: 'RUN'; execute: Execution }
  | { type: 'RESET' }
  | { type: 'ROLE'; ref: string; roleRef: string };

type Context = {
  current: Owner;
  desired?: Owner;
  snapshot?: ChainSnapshot;
  report?: ChainRunReport;
  roles: ReadonlyMap<string, string>;
  error?: string;
  resetPending: boolean;
};

export const chainErrorMessage = (error: unknown) =>
  error instanceof Error
    ? error.message.replace(
        /^Error invoking remote method '[^']+': Error: /,
        '',
      )
    : String(error);

const initial = (owner: Owner): Context => ({
  current: owner,
  desired: owner,
  roles: new Map(),
  resetPending: false,
  snapshot: undefined,
  report: undefined,
  error: undefined,
});

function nextOwner({ desired }: Context) {
  if (!desired) throw Error('Missing replacement chain');
  return desired;
}
const sessionMachine = setup({
  types: {} as {
    context: Context;
    input: Owner;
    events:
      | Command
      | { type: 'SELECT'; owner?: Owner }
      | { type: 'PROGRESS'; value: Progress };
  },
  actors: {
    start: fromPromise<ChainSnapshot, Owner>(({ input }) =>
      input.api.startSession(input.request),
    ),
    stop: fromPromise<void, Owner>(({ input }) =>
      input.api.stopSession(input.request.id),
    ),
    reset: fromPromise<ChainSnapshot, Owner>(({ input }) =>
      input.api.resetSession(input.request.id),
    ),
    run: fromPromise<void, { perform: (signal: AbortSignal) => Promise<void> }>(
      ({ input, signal }) => input.perform(signal),
    ),
  },
  actions: {
    select: assign(({ event }) =>
      event.type === 'SELECT' ? { desired: event.owner } : {},
    ),
  },
  guards: {
    stillWanted: ({ context }) => context.current === context.desired,
  },
}).createMachine({
  context: ({ input }) => initial(input),
  initial: 'starting',
  states: {
    starting: {
      // A cancelled invoke would discard its late result and leak the remote session.
      on: { SELECT: { actions: 'select' } },
      invoke: {
        src: 'start',
        input: ({ context }) => context.current,
        onDone: [
          {
            guard: 'stillWanted',
            target: 'connected',
            actions: assign({ snapshot: ({ event }) => event.output }),
          },
          { target: 'stopping' },
        ],
        onError: [
          {
            guard: 'stillWanted',
            target: 'failed',
            actions: assign({
              error: ({ event }) =>
                `联调启动失败。${chainErrorMessage(event.error)}`,
            }),
          },
          { target: 'choose' },
        ],
      },
    },
    connected: {
      on: { SELECT: { target: 'stopping', actions: 'select' } },
      initial: 'ready',
      states: {
        ready: {
          on: {
            RUN: { target: 'running', actions: assign({ error: undefined }) },
            RESET: 'resetting',
            ROLE: {
              guard: ({ context, event }) =>
                !!context.snapshot?.steps
                  .find((step) => step.ref === event.ref)
                  ?.allowedRoles.some((role) => role.ref === event.roleRef),
              actions: assign({
                roles: ({ context, event }) =>
                  new Map(context.roles).set(event.ref, event.roleRef),
              }),
            },
          },
        },
        running: {
          on: {
            PROGRESS: { actions: assign(({ event }) => event.value) },
            // Runtime is exclusive. Drain the dispatched call without starting another step.
            RESET: { actions: assign({ resetPending: true }) },
          },
          invoke: {
            src: 'run',
            input: ({ context, event, self }) => {
              const { snapshot, roles, current } = context;
              if (event.type !== 'RUN' || !snapshot)
                throw Error('Expected a ready chain');
              return {
                perform: (signal: AbortSignal) =>
                  event.execute({
                    id: current.request.id,
                    snapshot,
                    roles,
                    active: () =>
                      !signal.aborted &&
                      !self.getSnapshot().context.resetPending,
                    publish: (value) => self.send({ type: 'PROGRESS', value }),
                  }),
              };
            },
            onDone: [
              {
                guard: ({ context }) => context.resetPending,
                target: 'resetting',
              },
              { target: 'ready' },
            ],
            onError: {
              target: '#release',
              actions: assign({
                snapshot: undefined,
                error: ({ event }) =>
                  `执行结果未知，请先核对后端记录。${chainErrorMessage(event.error)}`,
              }),
            },
          },
        },
        resetting: {
          invoke: {
            src: 'reset',
            input: ({ context }) => context.current,
            onDone: {
              target: 'ready',
              actions: [
                assign(({ context, event }) => ({
                  ...initial(context.current),
                  snapshot: event.output,
                })),
                ({ context }) => context.current.onReset(),
              ],
            },
            onError: {
              target: '#release',
              actions: assign({
                snapshot: undefined,
                error: ({ event }) =>
                  `重置失败，请重新连接。${chainErrorMessage(event.error)}`,
              }),
            },
          },
        },
      },
    },
    stopping: {
      id: 'release',
      on: { SELECT: { actions: 'select' } },
      invoke: {
        src: 'stop',
        input: ({ context }) => context.current,
        onDone: [
          { guard: 'stillWanted', target: 'failed' },
          { target: 'choose' },
        ],
        onError: [
          { guard: 'stillWanted', target: 'failed' },
          {
            guard: ({ context }) => !!context.desired,
            target: 'failed',
            actions: assign(({ context, event }) => ({
              ...initial(nextOwner(context)),
              error: `旧会话释放失败，请核对后重新连接。${chainErrorMessage(event.error)}`,
            })),
          },
          { target: 'closed' },
        ],
      },
    },
    failed: { on: { SELECT: { target: 'choose', actions: 'select' } } },
    choose: {
      always: [
        {
          guard: ({ context }) => !!context.desired,
          target: 'starting',
          actions: assign(({ context }) => initial(nextOwner(context))),
        },
        { target: 'closed' },
      ],
    },
    closed: { type: 'final' },
  },
});

type SessionActor = ActorRefFrom<typeof sessionMachine>;
// One preload connection owns one chain, even across editor unmounts.
const sessions = new Map<EvidenceChainDebugApi, SessionActor>();
export type SessionView = Pick<
  Context,
  'snapshot' | 'roles' | 'report' | 'error'
> & {
  busy: boolean;
  canReset: boolean;
  send: (command: Command) => void;
};

export function connectChain(
  owner: Owner,
  update: (view: SessionView) => void,
) {
  const { api } = owner;
  let closed = false;
  let release: (() => void) | undefined;
  // Coalesce StrictMode's setup/cleanup/setup before starting a remote session.
  queueMicrotask(() => {
    if (closed) return;
    let actor = sessions.get(api);
    if (actor) actor.send({ type: 'SELECT', owner });
    else {
      actor = createActor(sessionMachine, { input: owner });
      sessions.set(api, actor);
      actor.subscribe({ complete: () => sessions.delete(api) });
      actor.start();
    }
    const session = actor;
    const send = (command: Command) => {
      if (!closed && session.getSnapshot().context.desired === owner)
        session.send(command);
    };
    const publish = (state: SnapshotFrom<typeof sessionMachine>) => {
      const { current, desired, snapshot, report, roles, error, resetPending } =
        state.context;
      if (current !== owner || desired !== owner) return;
      const ready = state.matches({ connected: 'ready' });
      update({
        snapshot,
        report,
        roles,
        error,
        send,
        busy: !ready && !state.matches('failed'),
        canReset:
          ready || (state.matches({ connected: 'running' }) && !resetPending),
      });
    };
    const subscription = session.subscribe(publish);
    publish(session.getSnapshot());
    release = () => {
      subscription.unsubscribe();
      if (session.getSnapshot().context.desired === owner)
        session.send({ type: 'SELECT' });
    };
  });
  return () => {
    closed = true;
    release?.();
  };
}
