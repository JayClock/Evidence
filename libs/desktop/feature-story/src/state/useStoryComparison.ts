import { useEffect, useMemo, useState } from 'react';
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

export function useStoryComparison({
  compare,
  document,
  rootPath,
  revision,
  flowId,
  variantId,
  checkpointId,
}: StoryComparisonSource & {
  flowId?: string | null;
  variantId?: string;
  checkpointId?: string;
}) {
  const request = useMemo(
    () =>
      flowId && (variantId || checkpointId)
        ? { document, rootPath, revision, flowId, variantId, checkpointId }
        : undefined,
    [document, rootPath, revision, flowId, variantId, checkpointId],
  );
  const [result, setResult] = useState<{
    key: typeof request;
    data: Comparison;
  }>();
  useEffect(() => {
    if (!request) return;
    let active = true;
    void compare(request).then(
      (data) => {
        if (active) setResult({ key: request, data });
      },
      () => {
        if (active) setResult(undefined);
      },
    );
    return () => {
      active = false;
    };
  }, [compare, request]);
  return result && result.key === request ? result.data : undefined;
}
