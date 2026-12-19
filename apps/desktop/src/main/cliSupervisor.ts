import { randomUUID } from 'node:crypto';
import { type Method } from '@evidence/protocol';
import { launchCli, type CliOptions, type RuntimeEvent } from './cliHost';

import { workspaceMethods } from '../workspaceBridge';
const allowed = new Set<Method>(workspaceMethods);
type Owner = {
  windowId: number;
  sessionId: string;
  notify: (message: RuntimeEvent | { type: 'disconnected' }) => void;
};
export function createCliSupervisor(options: CliOptions) {
  let running: ReturnType<typeof launchCli> | undefined;
  const handles = new Map<string, Owner>();
  function start() {
    return (running ??= launchCli({
      ...options,
      onExit() {
        running = undefined;
        const owners = [...handles.values()];
        handles.clear();
        for (const owner of owners) owner.notify({ type: 'disconnected' });
      },
      onEvent(message) {
        for (const [handle, owner] of handles)
          if (owner.sessionId === message.sessionId)
            owner.notify({ ...message, sessionId: handle });
      },
    }).catch((error) => {
      running = undefined;
      throw error;
    }));
  }
  function ownerOf(windowId: number, handle: string) {
    const owner = handles.get(handle);
    if (!owner || owner.windowId !== windowId)
      throw Error('INVALID_WORKSPACE_HANDLE');
    return owner;
  }
  async function close(windowId: number, handle: string, discard = false) {
    const owner = ownerOf(windowId, handle);
    const host = await running;
    if (!host) throw Error('SESSION_CLOSED');
    await host.call('workspace.close', { sessionId: owner.sessionId, discard });
    handles.delete(handle);
  }
  async function request(
    windowId: number,
    handle: string,
    method: Method,
    params: Record<string, unknown> = {},
  ) {
    const owner = ownerOf(windowId, handle);
    if ('sessionId' in params) throw Error('INVALID_WORKSPACE_METHOD');
    const host = await running;
    if (!host) throw Error('SESSION_CLOSED');
    const result = await host.call(method, {
      ...params,
      sessionId: owner.sessionId,
    });
    ownerOf(windowId, handle);
    if ('sessionId' in result) result.sessionId = handle;
    if (
      method === 'workspace.snapshot' &&
      result.data &&
      typeof result.data === 'object'
    )
      Object.assign(result.data, { sessionId: handle });
    if (method === 'events.resume' && Array.isArray(result.events))
      for (const e of result.events) e.params.sessionId = handle;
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
      const host = await start();
      const { sessionId, ...state } = await host.call('workspace.open', {
        root,
        readOnly,
      });
      const handle = randomUUID();
      handles.set(handle, { windowId, sessionId: String(sessionId), notify });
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
