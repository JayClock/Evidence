import type { AgentStreamEvent } from '@evidence/agent';
import { assign, createActor, fromCallback, fromPromise, setup } from 'xstate';

type ProviderSettlement = Extract<AgentStreamEvent, { type: 'agent-settled' }>;

type PreparedTurn<Result> = {
  sessionToken: string;
  run: () => Promise<void>;
  subscribe: (listener: (event: AgentStreamEvent) => void) => () => void;
  finish: () => Result;
};

type Outcome<Result> =
  | { type: 'completed'; finish: () => Result }
  | { type: 'failed'; error: unknown }
  | { type: 'cancelled' };

type TurnJob<Turn, Result> = {
  turn: Turn;
  prepare: (signal: AbortSignal) => Promise<PreparedTurn<Result>>;
  receive: (event: AgentStreamEvent) => void;
  providerFinished: () => void;
  settle: (
    outcome: Outcome<Result>,
    provider: ProviderSettlement | undefined,
  ) => void;
};

type TurnEvent<Turn, Result> =
  | { type: 'PROMPT'; job: TurnJob<Turn, Result> }
  | { type: 'STREAM'; job: TurnJob<Turn, Result>; event: AgentStreamEvent }
  | {
      type: 'PROVIDER_SETTLED';
      job: TurnJob<Turn, Result>;
      event: ProviderSettlement;
    }
  | { type: 'CANCEL' }
  | { type: 'DISCONNECT'; error: Error };

type TurnContext<Turn, Result> = {
  job?: TurnJob<Turn, Result>;
  prepared?: PreparedTurn<Result>;
  provider?: ProviderSettlement;
  outcome?: Outcome<Result>;
};

export function createAgentTurnActor<Turn, Result>() {
  const machine = setup({
    types: {} as {
      context: TurnContext<Turn, Result>;
      events: TurnEvent<Turn, Result>;
    },
    actors: {
      prepare: fromPromise<PreparedTurn<Result>, TurnJob<Turn, Result>>(
        ({ input, signal }) => input.prepare(signal),
      ),
      run: fromPromise<void, PreparedTurn<Result>>(
        async ({ input, signal }) => {
          // Install the stream subscription and publish the running snapshot
          // before the provider can emit events or call a tool synchronously.
          await Promise.resolve();
          signal.throwIfAborted();
          await input.run();
        },
      ),
      stream: fromCallback<
        TurnEvent<Turn, Result>,
        { job: TurnJob<Turn, Result>; prepared: PreparedTurn<Result> }
      >(({ input, sendBack }) =>
        input.prepared.subscribe((event) => {
          if (event.type === 'agent-settled')
            sendBack({ type: 'PROVIDER_SETTLED', job: input.job, event });
          else sendBack({ type: 'STREAM', job: input.job, event });
        }),
      ),
    },
  }).createMachine({
    initial: 'idle',
    context: {},
    states: {
      idle: {
        on: {
          PROMPT: {
            target: 'active',
            actions: assign({ job: ({ event }) => event.job }),
          },
        },
      },
      active: {
        initial: 'preparing',
        on: {
          CANCEL: {
            target: 'settling',
            actions: assign({ outcome: { type: 'cancelled' } }),
          },
          DISCONNECT: {
            target: 'settling',
            actions: assign({
              outcome: ({ event }) => ({ type: 'failed', error: event.error }),
            }),
          },
        },
        states: {
          preparing: {
            invoke: {
              src: 'prepare',
              input: ({ context }) => context.job!,
              onDone: {
                target: 'running',
                actions: assign({ prepared: ({ event }) => event.output }),
              },
              onError: {
                target: '#agent-turn.settling',
                actions: assign({
                  outcome: ({ event }) => ({
                    type: 'failed',
                    error: event.error,
                  }),
                }),
              },
            },
          },
          running: {
            initial: 'streaming',
            invoke: [
              {
                src: 'stream',
                input: ({ context }) => ({
                  job: context.job!,
                  prepared: context.prepared!,
                }),
                onError: {
                  target: '#agent-turn.settling',
                  actions: assign({
                    outcome: ({ event }) => ({
                      type: 'failed',
                      error: event.error,
                    }),
                  }),
                },
              },
              {
                src: 'run',
                input: ({ context }) => context.prepared!,
                onDone: {
                  target: '#agent-turn.settling',
                  actions: assign({
                    outcome: ({ context }) => ({
                      type: 'completed',
                      finish: context.prepared!.finish,
                    }),
                  }),
                },
                onError: {
                  target: '#agent-turn.settling',
                  actions: assign({
                    outcome: ({ event }) => ({
                      type: 'failed',
                      error: event.error,
                    }),
                  }),
                },
              },
            ],
            states: {
              streaming: {
                on: {
                  PROVIDER_SETTLED: {
                    guard: ({ context, event }) => context.job === event.job,
                    target: 'finishing',
                    actions: [
                      assign({ provider: ({ event }) => event.event }),
                      ({ event }) => event.job.providerFinished(),
                    ],
                  },
                  STREAM: {
                    guard: ({ context, event }) => context.job === event.job,
                    actions: ({ event }) => event.job.receive(event.event),
                  },
                },
              },
              finishing: {},
            },
          },
        },
      },
      settling: {
        entry: ({ context }) =>
          context.job!.settle(context.outcome!, context.provider),
        always: {
          target: 'idle',
          actions: assign({
            job: undefined,
            prepared: undefined,
            provider: undefined,
            outcome: undefined,
          }),
        },
      },
    },
    id: 'agent-turn',
  });
  return createActor(machine).start();
}
