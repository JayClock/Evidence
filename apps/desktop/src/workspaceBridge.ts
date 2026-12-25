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
  'story.compare',
  'story.reviewChanges',
  'story.deleteImpact',
  'story.step',
  'debug.start',
  'debug.invoke',
  'debug.reset',
  'debug.stop',
  'story.read',
  'story.simulate',
  'story.counterexamples',
  'story.saveCounterexample',
  'story.runCounterexamples',
  'story.syncReads',
  'journey.run',
  'delivery.preview',
  'delivery.context',
  'delivery.verify',
  'delivery.diff',
  'delivery.export',
  'events.resume',
  'task.cancel',
  'agent.start',
  'agent.reply',
  'agent.cancel',
  'agent.reviewDiscard',
  'workspace.status',
  'agent.state',
  'agent.warm',

  'agent.configure',
  'agent.selection',
  'sensors.run',
  'sensors.latest',
] as const satisfies readonly Method[];

export const runtimeChannels = {
  invoke: 'workspace:invoke',

  event: 'workspace:event',
} as const;
export function workspaceBridge(
  invoke: (channel: string, ...args: unknown[]) => Promise<unknown>,
  subscribe: (listener: (message: unknown) => void) => () => void,
) {
  return {
    request: (
      handle: string,
      method: Method,
      params: Record<string, unknown> = {},
    ) => {
      if (!(workspaceMethods as readonly Method[]).includes(method))
        throw Error('INVALID_WORKSPACE_METHOD');
      return invoke(runtimeChannels.invoke, handle, method, params);
    },
    subscribe,
  };
}
