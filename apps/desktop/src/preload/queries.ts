import type {
  CallReceipt,
  ChainSnapshot,
} from '@evidence/desktop-contracts/chainDebug';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import type { EvidenceDesktopApi } from '@evidence/desktop-contracts/ipc';
import type {
  BusinessCounterexample,
  BusinessRegressionResult,
} from '@evidence/desktop-contracts/story';
import type { RuntimeEvent } from '../main/cliHost';
import type { agentClient } from './agent';
import type { workspaceBridge } from '../workspaceBridge';

export function workspaceQueries(
  agent: ReturnType<typeof agentClient>,
  bridge: ReturnType<typeof workspaceBridge>,
) {
  const { owner, query } = agent;
  function revision(root: string, expected?: number) {
    const binding = owner(root);
    if (expected !== undefined && expected !== binding.revision)
      throw Error('REVISION_CONFLICT');
    return binding.revision;
  }
  const story: EvidenceDesktopApi['story'] = {
    compare: ({ rootPath, revision, flowId, variantId, checkpointId }) =>
      query(
        rootPath,
        'story.compare',
        { revision, flowId, variantId, checkpointId },
        revision,
      ),
    reviewChanges: ({ rootPath, revision, baseline }) =>
      query(rootPath, 'story.reviewChanges', { revision, baseline }, revision),
    step: ({ rootPath, revision, flowId, stepRef }) =>
      query(rootPath, 'story.step', { revision, flowId, stepRef }, revision),
    simulate: ({ rootPath, revision, flowId, stepRef, triggerId }) =>
      query(
        rootPath,
        'story.simulate',
        { revision, flowId, changes: { stepRef, triggerId } },
        revision,
      ),
    counterexamples: ({ rootPath, revision }) =>
      query<{ cases: BusinessCounterexample[] }>(
        rootPath,
        'story.counterexamples',
        { revision },
        revision,
      ).then(({ cases }) => cases),
    saveCounterexample: ({
      rootPath,
      revision,
      flowId,
      stepRef,
      triggerId,
      name,
      expected,
    }) =>
      query(
        rootPath,
        'story.saveCounterexample',
        { revision, flowId, stepRef, triggerId, name, expected },
        revision,
      ),
    runCounterexamples: ({ rootPath, revision, id }) =>
      query<{ results: BusinessRegressionResult[] }>(
        rootPath,
        'story.runCounterexamples',
        { revision, id },
        revision,
      ).then(({ results }) => results),
    read: ({ rootPath, revision, flowId }) =>
      query(rootPath, 'story.read', { revision, flowId }, revision),
  };
  const preview: EvidenceDesktopApi['projects']['deliveryLivePreview'] =
    async ({ rootPath, revision: v }) => {
      try {
        const analysis = await query<LiveDeliveryPreview>(
          rootPath,
          'delivery.preview',
          { revision: v },
          v,
        );
        if (!Array.isArray(analysis?.storyReadiness))
          throw Error(
            'PROTOCOL_VERSION_MISMATCH: delivery preview has no story readiness',
          );
        return { success: true, analysis };
      } catch (error) {
        return { success: false, revision: v, error: String(error) };
      }
    };
  const implementationContext: NonNullable<
    EvidenceDesktopApi['projects']['deliveryImplementationContext']
  > = ({ rootPath, revision, target, audience }) =>
    query(
      rootPath,
      'delivery.context',
      { revision, target, audience },
      revision,
    );
  type Chain = {
    id: string;
    handle: string;
    rootPath: string;
    revision: number;
    pendingInvokes: Set<(error: unknown) => void>;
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
  function alreadyReleased(current: Chain, error: unknown) {
    if (!(error instanceof Error)) return false;
    const code = error.message.replace(
      /^Error invoking remote method '[^']+': Error: /,
      '',
    );
    if (code === 'CHAIN_EXPIRED') return true;
    if (code !== 'INVALID_WORKSPACE_HANDLE') return false;
    // Main releases the workspace's chains before replacing its handle.
    try {
      return owner(current.rootPath).handle !== current.handle;
    } catch {
      return true;
    }
  }
  const chainDebug: EvidenceDesktopApi['chainDebug'] = {
    async startSession({ rootPath, id, flowId, target, revision: v }) {
      if (active) await chainDebug.stopSession(active.id);
      const current: Chain = {
        id,
        handle: owner(rootPath).handle,
        revision: revision(rootPath, v),
        rootPath,
        pendingInvokes: new Set(),
      };
      active = current;
      try {
        const result = await query<ChainSnapshot>(rootPath, 'debug.start', {
          revision: current.revision,
          chainId: id,
          flowId,
          target,
        });
        if (current !== chain(id)) throw Error('CHAIN_EXPIRED');
        return result;
      } catch (error) {
        if (active === current) await chainDebug.stopSession(id);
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
      const current = active;
      if (current?.id !== id) return;
      active = undefined;
      for (const fail of current.pendingInvokes) fail(Error('CHAIN_EXPIRED'));
      try {
        await bridge.request(current.handle, 'debug.stop', { chainId: id });
      } catch (error) {
        if (!alreadyReleased(current, error)) throw error;
      }
    },
    async invoke({ id, ...input }) {
      const current = chain(id);
      const { pendingInvokes } = current;
      const taskId = crypto.randomUUID();
      type Result = { receipt: CallReceipt; snapshot: ChainSnapshot };
      return new Promise<Result>((resolve, reject) => {
        function cleanup() {
          if (!pendingInvokes.delete(fail)) return false;
          off();
          return true;
        }
        function fail(error: unknown) {
          if (cleanup()) reject(error);
        }
        const off = bridge.subscribe((raw) => {
          const e = raw as
            | RuntimeEvent
            | { type: 'disconnected'; sessionId: string };
          if (e.sessionId !== current.handle) return;
          if (e.type === 'disconnected') return fail(Error('CLI_DISCONNECTED'));
          if (e.taskId !== taskId) return;
          if (e.type === 'failed' || e.type === 'cancelled')
            return fail(Error('CHAIN_FAILED'));
          if (e.type !== 'completed' || !cleanup()) return;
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
        pendingInvokes.add(fail);
        try {
          void bridge
            .request(current.handle, 'debug.invoke', {
              ...input,
              revision: current.revision,
              chainId: id,
              taskId,
            })
            .catch(fail);
        } catch (error) {
          fail(error);
        }
      });
    },
  };
  return { story, preview, implementationContext, chainDebug };
}
