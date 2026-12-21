import { randomUUID } from 'node:crypto';
import { replay, type Method } from '@evidence/protocol';
import { launchCli, type CliOptions, type RuntimeEvent } from './cliHost';

import { workspaceMethods } from '../workspaceBridge';
const allowed = new Set<Method>(workspaceMethods);
type Owner = {
  chains: Map<string, string>;
  closing?: Promise<void>;
  windowId: number;
  sessionId: string;
  notify: (message: RuntimeEvent | { type: 'disconnected' }) => void;
};
export function createCliSupervisor(options: CliOptions) {
  let running: ReturnType<typeof launchCli> | undefined;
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
            const owners = [...handles.values()];
            handles.clear();
            for (const owner of owners) owner.notify({ type: 'disconnected' });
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
    if (!owner || owner.windowId !== windowId || (!closing && owner.closing))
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
    // BrowserWindow.close, WebContents.destroyed and application quit may race.
    // Each handle represents exactly one runtime reference.
    if (owner.closing) return owner.closing;
    owner.closing = (async () => {
      const host = await running;
      if (!host) throw Error('SESSION_CLOSED');
      for (const chainId of owner.chains.values())
        await host.call('debug.stop', { sessionId: owner.sessionId, chainId });
      owner.chains.clear();
      await host.call(mode, { sessionId: owner.sessionId, discard });
      handles.delete(handle);
    })().finally(() => {
      delete owner.closing;
    });
    return owner.closing;
  }
  async function request(
    windowId: number,
    handle: string,
    method: Method,
    params: Record<string, unknown> = {},
  ): Promise<Record<string, unknown>> {
    const owner = ownerOf(windowId, handle);
    if ('sessionId' in params) throw Error('INVALID_WORKSPACE_METHOD');
    const host = await running;
    if (!host) throw Error('SESSION_CLOSED');
    ownerOf(windowId, handle);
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
    const result = await host
      .call(method, { ...params, sessionId: owner.sessionId })
      .catch((error) => {
        if (key && method === 'debug.start') owner.chains.delete(key);
        throw error;
      });
    if (key && method === 'debug.stop') owner.chains.delete(key);
    ownerOf(windowId, handle);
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
      const { sessionId, ...state } = await host.call('workspace.open', {
        root,
        readOnly,
      });
      if (running !== starting) throw Error('CLI_DISCONNECTED_RESULT_UNKNOWN');
      const handle = randomUUID();
      handles.set(handle, {
        chains: new Map(),
        windowId,
        sessionId: String(sessionId),
        notify,
      });
      return { ...state, handle };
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
