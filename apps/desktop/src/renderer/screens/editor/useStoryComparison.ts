import { useEffect, useMemo, useState } from 'react';
import type { Comparison } from '@evidence/desktop-contracts/story';
import type { EditorSessionState } from '../../state/useEditorSession';
export function useStoryComparison(
  { document, persistenceRevision: revision, rootPath }: EditorSessionState,
  flowId?: string | null,
  variantId?: string,
  checkpointId?: string,
) {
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
    void window.evidenceAPI.story.compare(request).then(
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
  }, [request]);
  return result && result.key === request ? result.data : undefined;
}
