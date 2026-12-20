import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type {
  Comparison,
  EvidenceStoryApi,
} from '@evidence/desktop-contracts/story';
import type { DomainModelDocument } from '@evidence/schema';

export interface StoryComparisonSource {
  compare: EvidenceStoryApi['compare'];
  rootPath: string;
  revision: number;
  document: DomainModelDocument;
}

export function useStoryComparisonState({
  compare,
  document,
  rootPath,
  revision,
  flowId,
  variantId,
  checkpointId,
  restoredComparison,
}: StoryComparisonSource & {
  flowId?: string | null;
  variantId?: string;
  checkpointId?: string;
  restoredComparison?: Comparison;
}) {
  const [attempt, retry] = useReducer((count: number) => count + 1, 0);
  const request = useMemo(
    () =>
      flowId && (variantId || checkpointId)
        ? { document, rootPath, revision, flowId, variantId, checkpointId }
        : undefined,
    // Keep each retry distinct so earlier responses cannot become current.
    [document, rootPath, revision, flowId, variantId, checkpointId],
  );
  const restoredRequest = useRef(restoredComparison ? request : undefined);
  const [result, setResult] = useState<
    | {
        key: typeof request;
        attempt: number;
        data?: Comparison;
        error?: string;
      }
    | undefined
  >(() =>
    restoredComparison
      ? { key: request, attempt: 0, data: restoredComparison }
      : undefined,
  );
  useEffect(() => {
    if (!request || (attempt === 0 && request === restoredRequest.current))
      return;
    let active = true;
    void compare(request).then(
      (data) => {
        if (active) setResult({ key: request, attempt, data });
      },
      (error: unknown) => {
        if (active)
          setResult({
            key: request,
            attempt,
            error: error instanceof Error ? error.message : String(error),
          });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt, compare, request]);
  const current =
    result?.key === request && result?.attempt === attempt ? result : undefined;
  return {
    data: current?.data,
    error: current?.error,
    loading: !!request && !current,
    retry,
  };
}

export function useStoryComparison(
  input: Parameters<typeof useStoryComparisonState>[0],
) {
  return useStoryComparisonState(input).data;
}
