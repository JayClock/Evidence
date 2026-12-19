import type { EvidenceDesktopApi } from '@evidence/desktop-contracts/ipc';
import { useEffect, useRef, useState } from 'react';
import type { EditorClient } from '@evidence/model-session/view';
import type { DomainModelDocument } from '@evidence/schema';
import type {
  LiveDeliveryPreview,
  LiveDeliveryResult,
} from '@evidence/desktop-contracts/delivery';

export interface DeliveryHubController {
  loading: boolean;
  stale: boolean;
  error: string | null;
  analysis: LiveDeliveryPreview | null;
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
  const refreshPreview = useRef<(() => void) | null>(null);
  const previousSettings = useRef(settingsRevision);

  useEffect(() => {
    setAnalysis(null);
    let generation = 0;

    let timer: ReturnType<typeof setTimeout> | undefined;

    const run = async (
      ticket: number,
      revision: number,
      request: Promise<LiveDeliveryResult>,
    ) => {
      try {
        const result = await request;
        if (ticket !== generation) return;
        if (!result.success) throw new Error(result.error);
        if (result.analysis.revision !== revision)
          throw new Error('API 预览版本不匹配。');

        setAnalysis(result.analysis);
        setStale(false);
      } catch (cause) {
        if (ticket !== generation) return;
        const message = cause instanceof Error ? cause.message : String(cause);
        setAnalysis(null);
        setError(message);
      } finally {
        if (ticket === generation) setLoading(false);
      }
    };
    const refresh = (notice: string | null = null) => {
      const ticket = ++generation;
      const revision = session.revision();

      setStale(true);
      setLoading(true);
      setError(notice);
      clearTimeout(timer);
      timer = setTimeout(
        () =>
          void run(
            ticket,
            revision,
            api.deliveryLivePreview({
              rootPath,
              revision,
              document: session.getDocument(),
              baseDocument,
            }),
          ),
        150,
      );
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
  }, [api, rootPath, session, baseDocument]);
  useEffect(() => {
    if (previousSettings.current === settingsRevision) return;
    previousSettings.current = settingsRevision;
    refreshPreview.current?.();
  }, [settingsRevision]);
  return {
    loading,
    stale,
    error,
    analysis,
    refresh: () => refreshPreview.current?.(),
    session,
  };
};
