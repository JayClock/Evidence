import type { EvidenceDesktopApi } from '@evidence/desktop-contracts/ipc';
import {
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import type { EditorClient } from '@evidence/model-session/view';
import {
  digestOf,
  diffDomainModels,
  type ModelDiff,
} from '@evidence/model-core';
import type { DomainModelDocument } from '@evidence/schema';
import type { ImplementationQuery } from '@evidence/delivery-contracts';
import type { ImplementationContextView } from '@evidence/acceptance-compiler/implementation';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';

export interface DeliveryHubController {
  loading: boolean;
  stale: boolean;
  error: string | null;
  analysis: LiveDeliveryPreview | null;
  modelDiff?: ModelDiff;
  contractBaseline?: 'session' | 'published';
  refresh?: () => void;
  session?: EditorClient;
  implementationContext?: {
    scope: readonly unknown[];
    read(query: ImplementationQuery): Promise<ImplementationContextView>;
  };
}

const observersByClient = new WeakMap<QueryClient, Map<string, number>>();

const baselineIds = new WeakMap<DomainModelDocument, number>();
let nextBaselineId = 0;

function baselineId(document: DomainModelDocument) {
  const existing = baselineIds.get(document);
  if (existing !== undefined) return existing;
  const id = ++nextBaselineId;
  baselineIds.set(document, id);
  return id;
}

export const useDeliveryHub = (
  api: Pick<
    EvidenceDesktopApi['projects'],
    'deliveryLivePreview' | 'deliveryImplementationContext'
  >,
  rootPath: string,
  handle: string | undefined,
  session: EditorClient,
  baseDocument: DomainModelDocument,
  settingsRevision: number,
): DeliveryHubController => {
  const queryClient = useQueryClient();
  const subscribe = useCallback(
    (notify: () => void) =>
      session.subscribe((event) => {
        if (event.type === 'document-changed') notify();
      }),
    [session],
  );
  const revision = useSyncExternalStore(subscribe, session.revision);
  const key = useMemo(
    () =>
      [
        'delivery.preview',
        handle,
        rootPath,
        revision,
        settingsRevision,
        baselineId(baseDocument),
      ] as const,
    [handle, rootPath, revision, settingsRevision, baseDocument],
  );
  const [settledKey, setSettledKey] = useState<typeof key>();
  const ready = handle !== undefined && settledKey === key;

  useEffect(() => {
    if (handle === undefined) return;
    const timer = setTimeout(() => setSettledKey(key), 150);
    return () => clearTimeout(timer);
  }, [handle, key]);
  useEffect(() => {
    if (handle === undefined) return;
    let observers = observersByClient.get(queryClient);
    if (!observers) {
      observers = new Map();
      observersByClient.set(queryClient, observers);
    }
    observers.set(handle, (observers.get(handle) ?? 0) + 1);
    return () => {
      const remaining = observers.get(handle)! - 1;
      if (remaining > 0) {
        observers.set(handle, remaining);
        return;
      }
      observers.delete(handle);
      queryClient.removeQueries({ queryKey: ['delivery.preview', handle] });
    };
  }, [queryClient, handle]);

  const query = useQuery({
    queryKey: key,
    enabled: ready,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    retryOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    networkMode: 'always',
    queryFn: async ({ signal }) => {
      const result = await api.deliveryLivePreview({ rootPath, revision });
      // IPC has no cancellation. Consume the signal only to discard local results.
      signal.throwIfAborted();
      if (!result.success) throw new Error(result.error);
      if (
        result.analysis.revision !== revision ||
        session.revision() !== revision
      )
        throw new Error('API 预览版本不匹配。');
      return result.analysis;
    },
  });
  const loading =
    handle !== undefined && (!ready || query.isPending || query.isFetching);
  const analysis = ready && !query.isError ? (query.data ?? null) : null;
  const document = session.getDocument();
  const modelDiff = useMemo(
    () => (analysis ? diffDomainModels(baseDocument, document) : undefined),
    [analysis, baseDocument, document],
  );
  const baselineDigest = useMemo(() => digestOf(baseDocument), [baseDocument]);
  const contractBaseline = analysis?.baseModelDigest
    ? analysis.baseModelDigest === baselineDigest
      ? 'session'
      : 'published'
    : undefined;
  const refresh = useCallback(() => {
    if (ready)
      void queryClient.invalidateQueries(
        { queryKey: key, exact: true },
        { cancelRefetch: false },
      );
  }, [ready, key, queryClient]);

  const readImplementationContext = api.deliveryImplementationContext;
  return {
    loading,
    implementationContext:
      ready && readImplementationContext
        ? {
            scope: [
              'delivery.context',
              handle,
              rootPath,
              revision,
              settingsRevision,
            ],
            read: (query) =>
              readImplementationContext({ rootPath, revision, ...query }),
          }
        : undefined,
    stale: loading || !analysis,
    error: ready && query.isError ? query.error.message : null,
    analysis,
    modelDiff,
    contractBaseline,
    refresh,
    session,
  };
};
