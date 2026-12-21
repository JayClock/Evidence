import {
  QueryObserver,
  skipToken,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useEffect } from 'react';
import type { EvidenceStoryApi } from '@evidence/desktop-contracts/story';
import type { DomainModelDocument } from '@evidence/schema';
import {
  readStory,
  storyQueryPolicy,
  storyQueryScope,
  storyReadError,
  useStoryEditDelay,
} from './storyQueries';

export interface StoryComparisonSource {
  compare: EvidenceStoryApi['compare'];
  handle: string | undefined;
  rootPath: string;
  revision: number;
  document: DomainModelDocument;
}

function storyComparisonKey(
  handle: string | undefined,
  rootPath: string,
  revision: number,
  flowId?: string | null,
  variantId?: string,
  checkpointId?: string,
) {
  return [
    ...storyQueryScope(handle, rootPath, revision),
    'compare',
    flowId,
    variantId,
    checkpointId,
  ] as const;
}

/** Keep the completed read observed while its glossary return is available. */
export function useStoryComparisonRetention(
  handle: string | undefined,
  rootPath: string,
  revision: number,
  flowId?: string,
  variantId?: string,
) {
  const client = useQueryClient();
  useEffect(() => {
    if (handle === undefined || !flowId || !variantId) return;
    const queryKey = storyComparisonKey(
      handle,
      rootPath,
      revision,
      flowId,
      variantId,
    );
    if (client.getQueryData(queryKey) === undefined) return;
    const observer = new QueryObserver(client, {
      ...storyQueryPolicy,
      queryKey,
      enabled: false,
      notifyOnChangeProps: [],
    });
    return observer.subscribe(() => undefined);
  }, [client, handle, rootPath, revision, flowId, variantId]);
}

export function useStoryComparisonState({
  compare,
  handle,
  rootPath,
  revision,
  flowId,
  variantId,
  checkpointId,
}: Omit<StoryComparisonSource, 'document'> & {
  flowId?: string | null;
  variantId?: string;
  checkpointId?: string;
}) {
  const waitingForEdit = useStoryEditDelay(handle, rootPath, revision, {
    flowId: flowId ?? undefined,
    variantId,
    checkpointId,
  });
  const hasSelection = !!flowId && !!(variantId || checkpointId);
  const canRead = handle !== undefined && hasSelection;
  const query = useQuery({
    ...storyQueryPolicy,
    queryKey: storyComparisonKey(
      handle,
      rootPath,
      revision,
      flowId,
      variantId,
      checkpointId,
    ),
    enabled: !waitingForEdit,
    queryFn: canRead
      ? ({ signal }) =>
          readStory(signal, () =>
            compare({ rootPath, revision, flowId, variantId, checkpointId }),
          )
      : skipToken,
  });
  const loading = canRead && (query.isPending || query.isFetching);
  const error =
    !hasSelection || loading
      ? undefined
      : handle === undefined
        ? '当前工作区不可用，无法读取双例比较。'
        : query.isError
          ? storyReadError(query.error)
          : undefined;
  return {
    data: canRead && !loading && !query.isError ? query.data : undefined,
    error,
    loading,
    retry: () => {
      if (canRead && !waitingForEdit)
        void query.refetch({ cancelRefetch: false });
    },
  };
}
