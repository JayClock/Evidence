import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

export const STORY_REFRESH_DELAY = 180;

export function storyQueryScope(
  handle: string | undefined,
  rootPath: string,
  revision: number,
) {
  return ['story', handle, rootPath, revision] as const;
}

export const storyQueryPolicy = {
  staleTime: Infinity,
  // Keep completed reads available for short navigation and glossary visits.
  gcTime: 60_000,
  retry: false,
  retryOnMount: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  networkMode: 'always',
  structuralSharing: false,
} as const;

/** The editor owns the workspace lifetime, independently of individual views. */
export function useStoryQueryScope(
  handle: string | undefined,
  rootPath: string,
  revision: number,
) {
  const client = useQueryClient();
  const scope = useMemo(
    () => storyQueryScope(handle, rootPath, revision),
    [handle, rootPath, revision],
  );
  const active = useRef<typeof scope>(undefined);
  useEffect(() => {
    if (handle === undefined) return;
    active.current = scope;
    return () => {
      active.current = undefined;
      // Let the view detach its observers and allow Strict Mode effect replay.
      queueMicrotask(() => {
        if (active.current !== scope) client.removeQueries({ queryKey: scope });
      });
    };
  }, [client, handle, scope]);
}

/** Wait for edits to settle only while the same view is selected. */
export function useStoryEditDelay(
  handle: string | undefined,
  rootPath: string,
  revision: number,
  {
    flowId,
    variantId,
    checkpointId,
    step,
  }: {
    flowId?: string;
    variantId?: string;
    checkpointId?: string;
    step?: string | number | null;
  },
) {
  const scopedTarget = useMemo(
    () => ({ handle, rootPath, flowId, variantId, checkpointId, step }),
    [handle, rootPath, flowId, variantId, checkpointId, step],
  );
  const [edit, setEdit] = useState({
    target: scopedTarget,
    revision,
    waiting: false,
  });
  if (scopedTarget !== edit.target || revision !== edit.revision) {
    setEdit({
      target: scopedTarget,
      revision,
      waiting: handle !== undefined && scopedTarget === edit.target,
    });
  }
  useEffect(() => {
    if (!edit.waiting) return;
    const timer = setTimeout(() => {
      setEdit({ ...edit, waiting: false });
    }, STORY_REFRESH_DELAY);
    return () => clearTimeout(timer);
  }, [edit]);
  return edit.waiting;
}

export function storyReadError(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

/** Consume the signal so Query drops ignored replies. The IPC still runs. */
export async function readStory<T>(
  signal: AbortSignal,
  read: () => Promise<T>,
) {
  // An observer may detach during the mounting turn, including Strict Mode replay.
  await Promise.resolve();
  signal.throwIfAborted();
  const result = await read();
  signal.throwIfAborted();
  return result;
}
