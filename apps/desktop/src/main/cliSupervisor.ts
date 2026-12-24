import { randomUUID } from 'node:crypto';
import { replay, type Method } from '@evidence/protocol';
import {
  assign,
  createActor,
  fromPromise,
  setup,
  waitFor,
  type ActorRefFrom,
} from 'xstate';
import { launchCli, type CliOptions, type RuntimeEvent } from './cliHost';

import { workspaceMethods } from '../workspaceBridge';
const allowed = new Set<Method>(workspaceMethods);
const resultUnknown = 'CLI_DISCONNECTED_RESULT_UNKNOWN';
type Host = {
  call(
    method: Method,
    params?: unknown,
    signal?: AbortSignal,
  ): Promise<Record<string, unknown>>;
  pid: number | undefined;
  exit: Promise<void>;
  shutdown(): Promise<void>;
};
type Notify = (
  message: RuntimeEvent | { type: 'disconnected'; sessionId: string },
) => void;
export interface CliSupervisor {
  start(): Promise<Host>;
  attach(
    windowId: number,
    root: string,
    notify: Notify,
    readOnly?: boolean,
  ): Promise<{ handle: string }>;
  connected(handle: string): boolean;
  sharesSession(handle: string): boolean;
  request(
    windowId: number,
    handle: string,
    method: Method,
    params?: Record<string, unknown>,
  ): Promise<Record<string, unknown>>;
  invoke(
    windowId: number,
    handle: string,
    method: Method,
    params?: Record<string, unknown>,
  ): Promise<Record<string, unknown>>;
  close(
    windowId: number,
    handle: string,
    discard?: boolean,
    mode?: Close['mode'],
  ): Promise<void>;
  detach(windowId: number): Promise<void>;
  shutdown(): Promise<void>;
}
type Close = {
  type: 'close';
  discard: boolean;
  mode: 'workspace.close' | 'workspace.detach';
};
type Owner = {
  chains: Map<string, string>;
  pending: Set<Promise<unknown>>;
  host: Host;
  lifecycle: ActorRefFrom<typeof referenceLifecycle>;
  windowId: number;
  sessionId: string;
  notify: Notify;
};
const referenceLifecycle = setup({
  types: {
    context: {} as {
      release: (event: Close) => Promise<void>;
      close?: Close;
      error?: unknown;
    },
    input: {} as { release: (event: Close) => Promise<void> },
    events: {} as Close | { type: 'disconnect' },
  },
  actors: {
    release: fromPromise<
      void,
      { release: (event: Close) => Promise<void>; close: Close }
    >(({ input }) => input.release(input.close)),
  },
}).createMachine({
  context: ({ input }) => input,
  initial: 'open',
  on: {
    disconnect: { target: '.disconnected' },
  },
  states: {
    open: {
      on: {
        close: {
          target: 'closing',
          actions: assign({ close: ({ event }) => event, error: undefined }),
        },
      },
    },
    closing: {
      invoke: {
        src: 'release',
        input: ({ context }) => ({
          release: context.release,
          close: context.close!,
        }),
        onDone: 'closed',
        onError: {
          target: 'open',
          actions: assign({ error: ({ event }) => event.error }),
        },
      },
    },
    closed: { type: 'final' },
    disconnected: { type: 'final' },
  },
});
export function createCliSupervisor(options: CliOptions): CliSupervisor {
  let running: Promise<Host> | undefined;
  let retired = Promise.resolve();
  const handles = new Map<string, Owner>();
  function start() {
    if (running) return running;
    const starting = retired
      .then(() =>
        launchCli({
          ...options,
          onExit(closed) {
            if (running !== starting) return;
            retired = closed;
            running = undefined;
            const owners = [...handles];
            handles.clear();
            for (const [handle, owner] of owners) {
              owner.lifecycle.send({ type: 'disconnect' });
              owner.notify({ type: 'disconnected', sessionId: handle });
            }
          },
          onEvent(message) {
            if (running !== starting) return;
            for (const [handle, owner] of handles)
              if (owner.sessionId === message.sessionId)
                owner.notify({ ...message, sessionId: handle });
          },
        }),
      )
      .catch((error) => {
        if (running === starting) running = undefined;
        throw error;
      });
    running = starting;
    return starting;
  }
  function ownerOf(windowId: number, handle: string, closing = false) {
    const owner = handles.get(handle);
    if (
      !owner ||
      owner.windowId !== windowId ||
      (!closing && !owner.lifecycle.getSnapshot().matches('open'))
    )
      throw Error('INVALID_WORKSPACE_HANDLE');
    return owner;
  }
  async function close(
    windowId: number,
    handle: string,
    discard = false,
    mode: 'workspace.close' | 'workspace.detach' = 'workspace.close',
  ) {
    const owner = ownerOf(windowId, handle, true);
    owner.lifecycle.send({ type: 'close', discard, mode });
    const state = await waitFor(
      owner.lifecycle,
      (state) => !state.matches('closing'),
    );
    if (state.matches('disconnected')) throw Error(resultUnknown);
    if (state.matches('open')) throw state.context.error;
  }
  async function request(
    windowId: number,
    handle: string,
    method: Method,
    params: Record<string, unknown> = {},
  ): Promise<Record<string, unknown>> {
    const owner = ownerOf(windowId, handle);
    if ('sessionId' in params) throw Error('INVALID_WORKSPACE_METHOD');
    const { host } = owner;
    const key = typeof params.chainId === 'string' ? params.chainId : undefined;
    if (method.startsWith('debug.') && key) {
      if (method === 'debug.start') {
        if (owner.chains.has(key) || owner.chains.size >= 8)
          throw Error('CHAIN_LIMIT');
        owner.chains.set(key, randomUUID());
      }
      const chainId = owner.chains.get(key);
      if (!chainId) throw Error('CHAIN_EXPIRED');
      params = { ...params, chainId };
    }
    const pending = host.call(method, {
      ...params,
      sessionId: owner.sessionId,
    });
    owner.pending.add(pending);
    let result;
    try {
      result = await pending;
      if (key && method === 'debug.stop') owner.chains.delete(key);
    } catch (error) {
      if (key && method === 'debug.start') owner.chains.delete(key);
      throw error;
    } finally {
      owner.pending.delete(pending);
    }
    if ('sessionId' in result) result.sessionId = handle;
    if (
      method === 'workspace.snapshot' &&
      result.data &&
      typeof result.data === 'object'
    )
      Object.assign(result.data, { sessionId: handle });
    if (method === 'events.resume') {
      const resumed = replay.parse(result);
      for (const event of resumed.events) event.params.sessionId = handle;
      return resumed;
    }
    return result;
  }
  return {
    start,
    async attach(
      windowId: number,
      root: string,
      notify: Owner['notify'],
      readOnly = false,
    ) {
      const starting = start();
      const host = await starting;
      const { sessionId } = await host.call('workspace.open', {
        root,
        readOnly,
        deferInitialArtifacts: true,
      });
      if (running !== starting) throw Error(resultUnknown);
      const handle = randomUUID();
      const session = String(sessionId);
      const chains = new Map<string, string>();
      const pending = new Set<Promise<unknown>>();
      const lifecycle = createActor(referenceLifecycle, {
        input: {
          async release({ mode, discard }) {
            await Promise.allSettled(pending);
            for (const [key, chainId] of chains) {
              await host.call('debug.stop', { sessionId: session, chainId });
              chains.delete(key);
            }
            await host.call(mode, { sessionId: session, discard });
            handles.delete(handle);
          },
        },
      }).start();
      handles.set(handle, {
        host,
        lifecycle,
        chains,
        pending,
        windowId,
        sessionId: session,
        notify,
      });
      return { handle };
    },
    connected: (handle: string) => handles.has(handle),
    sharesSession(handle: string) {
      const owner = handles.get(handle);
      if (!owner) return false;
      for (const other of handles.values())
        if (other !== owner && other.sessionId === owner.sessionId) return true;
      return false;
    },
    request,
    async invoke(
      windowId: number,
      handle: string,
      method: Method,
      params: Record<string, unknown> = {},
    ) {
      if (!allowed.has(method)) throw Error('INVALID_WORKSPACE_METHOD');
      return request(windowId, handle, method, params);
    },
    close,
    async detach(windowId: number) {
      for (const [handle, owner] of handles)
        if (owner.windowId === windowId) await close(windowId, handle);
    },
    async shutdown() {
      const host = await running;
      await host?.shutdown();
    },
  };
}
