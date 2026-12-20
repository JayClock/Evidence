import type { EvidenceDesktopApi } from '@evidence/desktop-contracts/ipc';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { EditorClient } from '@evidence/model-session/view';
import { diffDomainModels, type ModelDiff } from '@evidence/model-core';
import type { DomainModelDocument } from '@evidence/schema';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';

export interface DeliveryHubController {
  loading: boolean;
  stale: boolean;
  error: string | null;
  analysis: LiveDeliveryPreview | null;
  modelDiff?: ModelDiff;
  refresh?: () => void;
  session?: EditorClient;
}

export const useDeliveryHub = (
  api: Pick<EvidenceDesktopApi['projects'], 'deliveryLivePreview'>,
  rootPath: string,
  session: EditorClient,
  baseDocument: DomainModelDocument,
  settingsRevision?: number,
): DeliveryHubController => {
  const [loading, setLoading] = useState(false);
  const [stale, setStale] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<LiveDeliveryPreview | null>(null);
  const [modelDiff, setModelDiff] = useState<ModelDiff>();
  const refreshPreview = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    setAnalysis(null);
    setModelDiff(undefined);
    let generation = 0;

    let timer: ReturnType<typeof setTimeout> | undefined;

    const run = async (
      ticket: number,
      revision: number,
      document: DomainModelDocument,
    ) => {
      try {
        const result = await api.deliveryLivePreview({
          rootPath,
          revision,
          document,
          baseDocument,
        });
        if (ticket !== generation) return;
        if (!result.success) throw new Error(result.error);
        if (result.analysis.revision !== revision)
          throw new Error('API 预览版本不匹配。');

        setModelDiff(diffDomainModels(baseDocument, document));
        setAnalysis(result.analysis);
        setStale(false);
      } catch (cause) {
        if (ticket !== generation) return;
        const message = cause instanceof Error ? cause.message : String(cause);
        setAnalysis(null);
        setModelDiff(undefined);
        setError(message);
      } finally {
        if (ticket === generation) setLoading(false);
      }
    };
    const refresh = (notice: string | null = null) => {
      const ticket = ++generation;
      const revision = session.revision();
      const document = session.getDocument();

      setStale(true);
      setLoading(true);
      setError(notice);
      clearTimeout(timer);
      timer = setTimeout(() => void run(ticket, revision, document), 150);
    };
    const unsubscribe = session.subscribe((event) => {
      if (event.type === 'document-changed') refresh();
    });
    refreshPreview.current = refresh;
    refresh();
    return () => {
      generation++;

      refreshPreview.current = null;
      clearTimeout(timer);
      unsubscribe();
    };
  }, [api, rootPath, session, baseDocument, settingsRevision]);
  const refresh = useCallback(() => refreshPreview.current?.(), []);
  return {
    loading,
    stale,
    error,
    analysis,
    modelDiff,
    refresh,
    session,
  };
};
