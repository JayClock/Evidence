import type { EvidenceDesktopApi } from '@evidence/desktop-contracts/ipc';
import type { RuntimeEvent } from '../main/cliHost';
import type { agentClient } from './agent';
import type { workspaceBridge } from '../workspaceBridge';

export function workspaceQueries(
  agent: ReturnType<typeof agentClient>,
  bridge: ReturnType<typeof workspaceBridge>,
) {
  const { owner, query } = agent;
  let latest = 0;
  function revision(root: string, expected?: number) {
    const binding = owner(root);
    if (expected !== undefined && expected !== binding.revision)
      throw Error('REVISION_CONFLICT');
    return binding.revision;
  }
  const story: EvidenceDesktopApi['story'] = {
    compare: async ({
      rootPath,
      revision: v,
      flowId,
      variantId,
      checkpointId,
    }) =>
      query(rootPath, 'story.compare', {
        revision: revision(rootPath, v),
        flowId,
        variantId,
        checkpointId,
      }),
    step: async ({ rootPath, revision: v, flow, step }) =>
      query(rootPath, 'story.step', {
        revision: revision(rootPath, v),
        flowId: flow.flowId,
        stepRef: step.ref,
      }),
    simulate: async ({ rootPath, revision: v, flow, step, triggerId }) =>
      query(rootPath, 'story.simulate', {
        revision: revision(rootPath, v),
        flowId: flow.flowId,
        changes: { stepRef: step.ref, triggerId },
      }),
    async load({ rootPath, preferredFlowId, revision: v }) {
      const generation = ++latest;
      const data = await query<
        Omit<Awaited<ReturnType<typeof story.load>>, 'snapshotId'>
      >(rootPath, 'story.project', {
        revision: revision(rootPath, v),
        flowId: preferredFlowId,
      });
      if (generation !== latest) throw Error('STALE_RESPONSE');
      return { ...data, snapshotId: crypto.randomUUID() };
    },
  };
  const preview: EvidenceDesktopApi['projects']['deliveryLivePreview'] =
    async ({ rootPath, revision: v }) => {
      try {
        return {
          success: true,
          analysis: await query(rootPath, 'delivery.preview', {
            revision: revision(rootPath, v),
          }),
        };
      } catch (error) {
        return { success: false, revision: v, error: String(error) };
      }
    };
  type Chain = {
    id: string;
    handle: string;
    rootPath: string;
    revision: number;
  };
  let active: Chain | undefined;
  function chain(id: string) {
    if (
      !active ||
      active.id !== id ||
      owner(active.rootPath).handle !== active.handle
    )
      throw Error('CHAIN_EXPIRED');
    return active;
  }
  const chainDebug: EvidenceDesktopApi['chainDebug'] = {
    async startSession({ rootPath, id, flowId, target, revision: v }) {
      if (active) await chainDebug.stopSession(active.id);
      const current = {
        id,
        handle: owner(rootPath).handle,
        revision: revision(rootPath, v),
        rootPath,
      };
      active = current;
      try {
        const result = await query<
          Awaited<ReturnType<typeof chainDebug.startSession>>
        >(rootPath, 'debug.start', {
          revision: current.revision,
          chainId: id,
          flowId,
          target,
        });
        chain(id);
        return result;
      } catch (error) {
        if (active === current)
          await chainDebug.stopSession(id).catch(() => undefined);
        throw error;
      }
    },
    async resetSession(id) {
      const current = chain(id);
      return query(current.rootPath, 'debug.reset', {
        chainId: id,
        revision: current.revision,
      });
    },
    async stopSession(id) {
      if (active?.id !== id) return;
      const { handle } = active;
      active = undefined;
      await bridge.request(handle, 'debug.stop', { chainId: id });
    },
    async invoke({ id, ...input }) {
      const current = chain(id);
      const taskId = crypto.randomUUID();
      type Result = Awaited<ReturnType<typeof chainDebug.invoke>>;
      return new Promise<Result>((resolve, reject) => {
        function fail(error: unknown) {
          off();
          reject(error);
        }
        const off = bridge.subscribe((raw) => {
          const e = raw as RuntimeEvent | { type: 'disconnected' };
          if (e.type === 'disconnected') return fail(Error('CLI_DISCONNECTED'));
          if (e.sessionId !== current.handle || e.taskId !== taskId) return;
          if (e.type === 'failed' || e.type === 'cancelled')
            return fail(Error('CHAIN_FAILED'));
          if (e.type !== 'completed') return;
          off();
          try {
            if (
              current !== chain(id) ||
              e.revision !== revision(current.rootPath)
            )
              throw Error('CHAIN_EXPIRED');
            resolve(e.data as unknown as Result);
          } catch (error) {
            reject(error);
          }
        });
        void bridge
          .request(current.handle, 'debug.invoke', {
            ...input,
            revision: current.revision,
            chainId: id,
            taskId,
          })
          .catch(fail);
      });
    },
  };
  return { story, preview, chainDebug };
}
