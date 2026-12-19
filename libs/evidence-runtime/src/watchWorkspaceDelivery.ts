import type { PendingAssumption } from '@evidence/model-core';
import {
  openWorkspace,
  watchModelSource,
  type ResolvedWorkspaceConfig,
} from '@evidence/model-io';
import { equalJsonData } from '@evidence/schema';
import { withWorkspaceLease } from './lease.js';
import {
  readWorkspaceArtifactRevision,
  syncWorkspaceArtifacts,
} from './syncWorkspaceArtifacts.js';

type DeliveryFailure = {
  readonly kind: 'blocked' | 'failed';
  readonly error: string;
};

export type WatchWorkspaceDeliveryResult =
  | {
      readonly kind: 'synced';
      readonly flowCount: number;
      readonly warnings: readonly Readonly<{ code: string; message: string }>[];
      readonly pendingAssumptions: readonly (Readonly<
        Omit<PendingAssumption, 'storyIds'>
      > & { readonly storyIds: readonly string[] })[];
    }
  | DeliveryFailure;

export interface WatchWorkspaceDeliveryOptions {
  signal: AbortSignal;
  onResult: (result: WatchWorkspaceDeliveryResult) => void;
  onError: (error: unknown) => void;
}

/** Watch a saved workspace and release its writer lease after all work drains. */
export async function watchWorkspaceDelivery(
  root: string,
  { signal, onResult, onError }: WatchWorkspaceDeliveryOptions,
): Promise<void> {
  if (signal.aborted) return;
  await withWorkspaceLease([root], async () => {
    const workspace = openWorkspace(root);
    let finish!: () => void;
    const stopped = new Promise<void>((resolve) => {
      finish = resolve;
    });
    let stopping = false;
    let ready = false;
    let dirty = false;
    let running: Promise<void> | undefined;
    let settled: readonly [string, ResolvedWorkspaceConfig] | undefined;
    let lastFailure: DeliveryFailure | undefined;

    const stop = () => {
      stopping = true;
      finish();
    };
    const fail = (error: unknown) => {
      if (stopping) return;
      stop();
      onError(error);
    };

    async function sync(): Promise<WatchWorkspaceDeliveryResult | undefined> {
      try {
        const revision = await readWorkspaceArtifactRevision(workspace);
        const key = [
          revision.sourceDigest,
          revision.inputs.effectiveConfig,
        ] as const;
        if (stopping || equalJsonData(key, settled)) return;
        const result = await syncWorkspaceArtifacts(revision, {
          isCurrent: () => !stopping,
        });
        if (!result || stopping) return;
        if (result.kind !== 'failed') settled = key;
        if (result.kind !== 'synced') return result;
        return {
          kind: 'synced',
          flowCount: result.plan.stats?.flowCount ?? 0,
          warnings: result.plan.warnings.map(({ code, message }) => ({
            code,
            message,
          })),
          pendingAssumptions: result.plan.pendingAssumptions,
        };
      } catch (error) {
        return {
          kind: 'failed',
          error: error instanceof Error ? error.message : String(error),
        };
      }
    }

    async function drain() {
      while (dirty && !stopping) {
        dirty = false;
        const result = await sync();
        if (!result || stopping || equalJsonData(result, lastFailure)) continue;
        lastFailure = result.kind === 'synced' ? undefined : result;
        onResult(result);
      }
    }

    function schedule() {
      if (stopping) return;
      dirty = true;
      if (!ready || running) return;
      running = drain()
        .catch(fail)
        .finally(() => {
          running = undefined;
          if (dirty) schedule();
        });
    }

    signal.addEventListener('abort', stop, { once: true });
    try {
      const watcher = watchModelSource(workspace.model, schedule, {
        additionalFiles: [workspace.config],
        persistent: true,
        onError: fail,
      });
      try {
        await Promise.race([watcher.ready, stopped]);
        ready = true;
        schedule();
        await stopped;
      } finally {
        stop();
        try {
          await watcher.close();
        } finally {
          await running;
        }
      }
    } finally {
      signal.removeEventListener('abort', stop);
    }
  });
}
