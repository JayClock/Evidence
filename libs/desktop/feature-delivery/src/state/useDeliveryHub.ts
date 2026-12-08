import type { EvidenceDesktopApi } from '@evidence-poc/desktop-contracts/ipc';
import { useEffect, useRef, useState } from 'react';
import type { ModelSession } from '@evidence-poc/evidence-model-session';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import type {
  LiveDeliveryPreview,
  LiveDeliveryResult,
} from '@evidence-poc/desktop-contracts/delivery';

export interface DeliveryHubController {
  loading: boolean;
  stale: boolean;
  error: string | null;
  analysis: LiveDeliveryPreview | null;
  updateSelection: (ids: readonly string[]) => void;
}

export const useDeliveryHub = (
  api: Pick<
    EvidenceDesktopApi['projects'],
    'deliveryLivePreview' | 'updateDeliverySelection'
  >,
  rootPath: string,
  session: ModelSession,
  baseDocument: DomainModelDocument,
  settingsRevision?: number,
): DeliveryHubController => {
  const [loading, setLoading] = useState(false);
  const [stale, setStale] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<LiveDeliveryPreview | null>(null);
  const refreshPreview = useRef<(() => void) | null>(null);
  const previousSettings = useRef(settingsRevision);
  const save = useRef<DeliveryHubController['updateSelection'] | null>(null);

  useEffect(() => {
    setAnalysis(null);
    let generation = 0;
    let latest: LiveDeliveryPreview | null = null;
    let baseline: LiveDeliveryPreview['selection'] | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let saving = false;
    let active = true;
    const run = async (
      revision: number,
      request: Promise<LiveDeliveryResult>,
      mutation = false,
    ) => {
      let refreshScheduled = false;
      try {
        const result = await request;
        if (revision !== generation) return;
        if (!result.success) throw new Error(result.error);
        if (result.analysis.revision !== revision)
          throw new Error('API 预览版本不匹配。');
        latest = result.analysis;
        baseline ??= latest.selection;
        setAnalysis(latest);
        setStale(false);
      } catch (cause) {
        if (revision !== generation) return;
        const message = cause instanceof Error ? cause.message : String(cause);
        if (mutation) {
          refreshScheduled = true;
          refresh(message);
        } else {
          setAnalysis(null);
          setError(message);
        }
      } finally {
        if (mutation) {
          saving = false;
          // A newer model preview may have read the selection before this write finished.
          if (active && revision !== generation && !refreshScheduled) refresh();
        }
        if (revision === generation) setLoading(false);
      }
    };
    const refresh = (notice: string | null = null) => {
      const revision = ++generation;
      latest = null;
      setStale(true);
      setLoading(true);
      setError(notice);
      clearTimeout(timer);
      timer = setTimeout(
        () =>
          void run(
            revision,
            api.deliveryLivePreview({
              rootPath,
              revision,
              document:
                session.getPendingReview()?.before ?? session.getDocument(),
              baseDocument,
              ...(baseline && { baseSelection: baseline }),
            }),
          ),
        150,
      );
    };
    save.current = (selectedOptionalRouteIds) => {
      if (!latest || saving) return;
      saving = true;
      setLoading(true);
      setError(null);
      const revision = ++generation;
      void run(
        revision,
        api.updateDeliverySelection({
          rootPath,
          revision,
          selectedOptionalRouteIds,
          expectedModelDigest: latest.modelDigest,
          expectedSelection: latest.selection,
          baseDocument,
          baseSelection: baseline,
        }),
        true,
      );
    };
    const unsubscribe = session.subscribe((event) => {
      if (
        event.type === 'document-changed' &&
        event.action !== 'stage' &&
        event.action !== 'revert-review'
      )
        refresh();
    });
    refreshPreview.current = refresh;
    refresh();
    return () => {
      active = false;
      generation++;
      save.current = null;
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
    updateSelection: (ids) => save.current?.(ids),
  };
};
