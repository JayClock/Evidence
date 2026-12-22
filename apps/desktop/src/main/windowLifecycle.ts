import type {
  OpenProjectResult,
  ReloadProjectInput,
} from '@evidence/desktop-contracts/projects';
import {
  assign,
  createActor,
  fromPromise,
  setup,
  waitFor,
  type SnapshotFrom,
} from 'xstate';

export type OpenWorkspace = {
  type: 'open';
  root: string;
  identity: string;
  reload?: ReloadProjectInput;
};
type CloseWindow = { type: 'close'; windowLeaving: boolean };
export type CloseRecovery = 'return' | 'retry' | 'copy' | 'discard';
type WindowOperations = {
  open: (intent: OpenWorkspace) => Promise<OpenProjectResult>;
  close: (intent: CloseWindow, discard: boolean) => Promise<void>;
  recover: (error: unknown, copyError?: unknown) => Promise<CloseRecovery>;
  flush: () => Promise<void>;
  copy: () => Promise<boolean>;
};
type WindowContext = {
  operations: WindowOperations;
  opening?: OpenWorkspace;
  closing?: CloseWindow;
  result?: OpenProjectResult;
  closeError?: unknown;
  copyError?: unknown;
};
const windowMachine = setup({
  types: {
    context: {} as WindowContext,
    input: {} as WindowOperations,
    events: {} as OpenWorkspace | CloseWindow,
  },
  actors: {
    open: fromPromise<
      OpenProjectResult,
      { run: WindowOperations['open']; intent: OpenWorkspace }
    >(({ input }) => input.run(input.intent)),
    close: fromPromise<
      void,
      {
        run: WindowOperations['close'];
        intent: CloseWindow;
        discard: boolean;
      }
    >(({ input }) => input.run(input.intent, input.discard)),
    recover: fromPromise<
      CloseRecovery,
      {
        choose: WindowOperations['recover'];
        error: unknown;
        copyError?: unknown;
      }
    >(({ input }) => input.choose(input.error, input.copyError)),
    flush: fromPromise<void, WindowOperations['flush']>(({ input }) => input()),
    copy: fromPromise<boolean, WindowOperations['copy']>(({ input }) =>
      input(),
    ),
  },
  actions: {
    rememberClose: assign({ closing: ({ event }) => event as CloseWindow }),
  },
}).createMachine({
  id: 'workspaceWindow',
  context: ({ input }) => ({ operations: input }),
  initial: 'idle',
  states: {
    idle: {
      on: {
        open: {
          target: 'opening',
          actions: assign({ opening: ({ event }) => event }),
        },
        close: { target: 'closing', actions: 'rememberClose' },
      },
    },
    opening: {
      initial: 'loading',
      states: {
        loading: {
          on: {
            close: { target: 'closeRequested', actions: 'rememberClose' },
          },
        },
        closeRequested: {},
      },
      invoke: {
        src: 'open',
        input: ({ context }) => ({
          run: context.operations.open,
          intent: context.opening!,
        }),
        onDone: [
          {
            guard: ({ context }) => context.closing !== undefined,
            target: 'closing',
            actions: assign({
              result: ({ event }) => event.output,
              opening: undefined,
            }),
          },
          {
            target: 'idle',
            actions: assign({
              result: ({ event }) => event.output,
              opening: undefined,
            }),
          },
        ],
      },
    },
    closing: {
      initial: 'trying',
      states: {
        trying: {
          invoke: {
            src: 'close',
            input: ({ context }) => ({
              run: context.operations.close,
              intent: context.closing!,
              discard: false,
            }),
            onDone: '#workspaceWindow.released',
            onError: {
              target: 'recovering',
              actions: assign({ closeError: ({ event }) => event.error }),
            },
          },
        },
        recovering: {
          invoke: {
            src: 'recover',
            input: ({ context }) => ({
              choose: context.operations.recover,
              error: context.closeError,
              copyError: context.copyError,
            }),
            onDone: [
              {
                guard: ({ event }) => event.output === 'retry',
                target: 'retrying',
                actions: assign({ copyError: undefined }),
              },
              {
                guard: ({ event }) => event.output === 'copy',
                target: 'copying',
              },
              {
                guard: ({ event }) => event.output === 'discard',
                target: 'discarding',
                actions: assign({ copyError: undefined }),
              },
              { target: '#workspaceWindow.idle' },
            ],
            onError: '#workspaceWindow.idle',
          },
        },
        retrying: {
          invoke: {
            src: 'flush',
            input: ({ context }) => context.operations.flush,
            onDone: 'trying',
            onError: {
              target: 'recovering',
              actions: assign({ closeError: ({ event }) => event.error }),
            },
          },
        },
        copying: {
          invoke: {
            src: 'copy',
            input: ({ context }) => context.operations.copy,
            onDone: [
              {
                guard: ({ event }) => event.output,
                target: 'discarding',
                actions: assign({ copyError: undefined }),
              },
              { target: '#workspaceWindow.idle' },
            ],
            onError: {
              target: 'recovering',
              actions: assign({ copyError: ({ event }) => event.error }),
            },
          },
        },
        discarding: {
          invoke: {
            src: 'close',
            input: ({ context }) => ({
              run: context.operations.close,
              intent: context.closing!,
              discard: true,
            }),
            onDone: '#workspaceWindow.released',
            onError: {
              target: 'recovering',
              actions: assign({ closeError: ({ event }) => event.error }),
            },
          },
        },
      },
      exit: assign({
        closing: undefined,
        closeError: undefined,
        copyError: undefined,
      }),
    },
    released: { type: 'final' },
  },
});

export interface WindowLifecycle {
  state(): SnapshotFrom<typeof windowMachine>;
  open(intent: OpenWorkspace): Promise<OpenProjectResult>;
  close(windowLeaving: boolean): Promise<boolean>;
}

export function createWindowLifecycle(
  operations: WindowOperations,
): WindowLifecycle {
  const actor = createActor(windowMachine, { input: operations }).start();
  return {
    state: () => actor.getSnapshot(),
    async open(intent: OpenWorkspace): Promise<OpenProjectResult> {
      const state = actor.getSnapshot();
      if (state.matches({ opening: 'loading' })) {
        const pending = state.context.opening!;
        if (
          pending.root !== intent.root ||
          pending.reload?.persistenceId !== intent.reload?.persistenceId ||
          pending.reload?.sourceDigest !== intent.reload?.sourceDigest
        )
          return { success: false, error: 'WORKSPACE_OPEN_IN_PROGRESS' };
      } else if (state.can(intent)) {
        actor.send(intent);
      } else {
        return { success: false, error: 'WORKSPACE_CLOSE_IN_PROGRESS' };
      }
      const ready = await waitFor(
        actor,
        (snapshot) => !snapshot.matches('opening'),
      );
      return ready.context.result!;
    },
    async close(windowLeaving: boolean) {
      actor.send({ type: 'close', windowLeaving });
      const settled = await waitFor(
        actor,
        (state) => state.matches('idle') || state.matches('released'),
      );
      return settled.matches('released');
    },
  };
}
