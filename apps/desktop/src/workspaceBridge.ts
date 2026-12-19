import type { Method } from '@evidence/protocol';
export const workspaceMethods = [
  'workspace.snapshot',
  'workspace.flush',
  'model.apply',
  'model.undo',
  'model.redo',
  'assumption.resolve',
  'checkpoint.create',
  'checkpoint.restore',
  'model.inspect',
  'model.compile',
  'model.lineage',
  'check.run',
  'story.project',
  'story.simulate',
  'story.syncReads',
  'journey.run',
  'delivery.preview',
  'delivery.verify',
  'delivery.diff',
  'delivery.export',
  'events.resume',
  'task.cancel',
  'agent.start',
  'agent.reply',
  'agent.cancel',
  'approval.resolve',
  'agent.state',
  'agent.warm',
  'agent.reset',
  'agent.configure',
  'agent.selection',
  'sensors.run',
  'sensors.latest',
] as const satisfies readonly Method[];

export const runtimeChannels = {
  attach: 'workspace:attach',
  invoke: 'workspace:invoke',
  close: 'workspace:close',
  event: 'workspace:event',
} as const;
export function workspaceBridge(
  invoke: (channel: string, ...args: unknown[]) => Promise<unknown>,
  subscribe: (listener: (message: unknown) => void) => () => void,
) {
  return {
    attach: () => invoke(runtimeChannels.attach),
    request: (
      handle: string,
      method: (typeof workspaceMethods)[number],
      params: Record<string, unknown> = {},
    ) => {
      if (!workspaceMethods.includes(method))
        throw Error('INVALID_WORKSPACE_METHOD');
      return invoke(runtimeChannels.invoke, handle, method, params);
    },
    close: (handle: string, discard = false) =>
      invoke(runtimeChannels.close, handle, discard),
    subscribe,
  };
}
