import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  queryOptions,
  replaceEqualDeep,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { createDiagnosticIndex, type SensorReport } from '@evidence/model-core';
import type { ArtifactStatus } from '@evidence/desktop-contracts/delivery';
import type { EditorSessionState } from '../../state/useEditorSession';

const statusPolicy = {
  staleTime: Infinity,
  gcTime: 0,
  retry: false,
  retryOnMount: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  networkMode: 'always',
} as const;

async function readStatus<T>(signal: AbortSignal, read: () => Promise<T>) {
  // Let Strict Mode detach its first observer before starting IPC.
  await Promise.resolve();
  signal.throwIfAborted();
  const data = await read();
  signal.throwIfAborted();
  return data;
}

type Receipt<T> = {
  data: T;
  settingsRevision: number;
  sequence: number;
};

type ReportReceipt = Receipt<SensorReport>;
type ComparisonReceipt = ReportReceipt & { revision: number };
type StatusReceipt<T> = Receipt<T> & {
  comparison?: ComparisonReceipt;
  nextComparison?: ComparisonReceipt;
};

class CheckError extends Error {
  constructor(
    error: unknown,
    readonly sequence: number,
  ) {
    super(error instanceof Error ? error.message : String(error));
  }
}

function sameReport(first: SensorReport, second: SensorReport) {
  return (
    first.timestamp === second.timestamp &&
    replaceEqualDeep(first, second) === first
  );
}

function newerReport<T extends ReportReceipt>(
  first: T | null,
  second: T | null,
) {
  if (!first || !second) return first ?? second;
  if (first.data.timestamp !== second.data.timestamp)
    return first.data.timestamp > second.data.timestamp ? first : second;
  // An explicit response and an Agent event can carry the same verdict.
  if (sameReport(first.data, second.data))
    return first.sequence < second.sequence ? first : second;
  return first.sequence > second.sequence ? first : second;
}

function comparisonForRevision(
  receipt: StatusReceipt<unknown> | null | undefined,
  revision: number,
) {
  if (receipt?.comparison?.revision === revision) return receipt.comparison;
  if (receipt?.nextComparison?.revision === revision)
    return receipt.nextComparison;
  return undefined;
}

function retainComparison<T>(
  receipt: Receipt<T>,
  previous: StatusReceipt<T> | null | undefined,
  liveRevision: number,
  report: SensorReport | undefined,
  revision = report?.documentRevision,
): StatusReceipt<T> {
  const sameSettings = previous?.settingsRevision === receipt.settingsRevision;
  let comparison = sameSettings
    ? comparisonForRevision(previous, liveRevision)
    : undefined;
  // A notification can arrive before its model revision reaches the editor.
  let nextComparison = sameSettings ? previous?.nextComparison : undefined;
  if (nextComparison && nextComparison.revision <= liveRevision)
    nextComparison = undefined;
  if (
    report?.apiSummary?.hasBaseline &&
    !report.unavailableSensors.includes('audit_api') &&
    revision !== undefined &&
    revision >= liveRevision
  ) {
    const next = {
      data: report,
      revision,
      settingsRevision: receipt.settingsRevision,
      sequence: receipt.sequence,
    };
    // A comparison with zero findings also supersedes earlier findings.
    if (revision === liveRevision)
      comparison = newerReport(comparison ?? null, next) ?? undefined;
    else if (nextComparison?.revision === revision)
      nextComparison = newerReport(nextComparison, next) ?? undefined;
    else if (nextComparison === undefined || revision > nextComparison.revision)
      nextComparison = next;
  }
  return comparison || nextComparison
    ? { ...receipt, comparison, nextComparison }
    : receipt;
}

function artifactReport(status: ArtifactStatus) {
  if (status.sensors.kind !== 'checked') return undefined;
  const { report } = status.sensors;
  return (report.documentRevision ?? status.revision) === status.revision
    ? report
    : undefined;
}

export const useEditorDiagnostics = (
  state: Pick<
    EditorSessionState,
    | 'document'
    | 'persistence'
    | 'persistenceId'
    | 'persistenceRevision'
    | 'rootPath'
    | 'runtimeConnected'
  >,
  liveRevision: number,
  settingsRevision: number,
) => {
  const { rootPath, persistenceRevision } = state;
  const persistenceId = state.runtimeConnected
    ? state.persistenceId
    : undefined;
  const client = useQueryClient();
  const { agent, projects } = window.evidenceAPI;
  const revisions = useRef({
    liveRevision,
    persistenceRevision,
    settingsRevision,
  });
  const sequence = useRef(0);
  useLayoutEffect(() => {
    revisions.current = { liveRevision, persistenceRevision, settingsRevision };
  }, [liveRevision, persistenceRevision, settingsRevision]);
  const scope = useMemo(() => {
    const prefix = ['editor-status', persistenceId, rootPath] as const;
    // Both reads return the latest workspace snapshot. Keep one entry per
    // stream and only expose data tagged with the editor's current revision.
    return {
      prefix,
      artifactKey: [...prefix, 'artifacts'] as const,
      sensorKey: [...prefix, 'latest-report'] as const,
    };
  }, [persistenceId, rootPath]);
  const [opening, setOpening] = useState({
    scope,
    liveRevision,
    persistenceRevision,
    settingsRevision,
  });
  if (opening.scope !== scope)
    setOpening({ scope, liveRevision, persistenceRevision, settingsRevision });
  const [confirmedSettings, setConfirmedSettings] = useState<{
    scope: typeof scope;
    settingsRevision: number;
    timestamp: string;
    sequence: number;
  }>();
  const confirmed =
    confirmedSettings?.scope === scope &&
    confirmedSettings.settingsRevision === settingsRevision
      ? confirmedSettings
      : undefined;
  const passiveSettingsCurrent =
    opening.settingsRevision === settingsRevision || confirmed !== undefined;
  const activeScope = useRef<typeof scope>(undefined);
  useLayoutEffect(() => {
    if (persistenceId === undefined) return;
    activeScope.current = scope;
    let active = true;
    let stopArtifacts: (() => void) | undefined;
    let stopReports: (() => void) | undefined;
    queueMicrotask(() => {
      if (!active) return;
      stopArtifacts = projects.onArtifactStatus((event) => {
        if (
          !active ||
          event.persistenceId !== persistenceId ||
          event.revision < revisions.current.persistenceRevision
        )
          return;
        const prior = client.getQueryData<StatusReceipt<ArtifactStatus> | null>(
          scope.artifactKey,
        );
        if (prior && prior.data.revision > event.revision) return;
        // Delivery and acceptance events can repeat a previously checked sensor report.
        // Keep its original receipt so the repeat cannot clear a newer check failure.
        const priorSensors = prior?.data.sensors;
        const sensors = event.sensors;
        const repeatsReport =
          prior?.data.revision === event.revision &&
          priorSensors?.kind === 'checked' &&
          sensors.kind === 'checked' &&
          priorSensors.report.documentRevision ===
            sensors.report.documentRevision &&
          (priorSensors.report.timestamp > sensors.report.timestamp ||
            sameReport(priorSensors.report, sensors.report));
        // A pushed update supersedes a snapshot read already in flight.
        void client.cancelQueries({ queryKey: scope.artifactKey, exact: true });
        client.setQueryData(
          scope.artifactKey,
          repeatsReport
            ? { ...prior, data: { ...event, sensors: priorSensors } }
            : retainComparison(
                {
                  data: event,
                  settingsRevision: revisions.current.settingsRevision,
                  sequence: ++sequence.current,
                },
                prior,
                revisions.current.liveRevision,
                artifactReport(event),
                event.revision,
              ),
        );
      });
      stopReports = agent.onReport((event) => {
        const { report } = event;
        if (
          !active ||
          event.persistenceId !== persistenceId ||
          event.rootPath !== rootPath ||
          report.documentRevision === undefined ||
          report.documentRevision < revisions.current.liveRevision
        )
          return;
        const prior = client.getQueryData<StatusReceipt<SensorReport> | null>(
          scope.sensorKey,
        );
        const previousReport = prior?.data;
        if (
          (previousReport?.documentRevision ?? -1) > report.documentRevision ||
          (previousReport?.documentRevision === report.documentRevision &&
            (previousReport.timestamp > report.timestamp ||
              sameReport(previousReport, report)))
        )
          return;
        void client.cancelQueries({ queryKey: scope.sensorKey, exact: true });
        client.setQueryData(
          scope.sensorKey,
          retainComparison(
            {
              data: report,
              settingsRevision: revisions.current.settingsRevision,
              sequence: ++sequence.current,
            },
            prior,
            revisions.current.liveRevision,
            report,
          ),
        );
      });
    });
    return () => {
      active = false;
      stopArtifacts?.();
      stopReports?.();
      activeScope.current = undefined;
      queueMicrotask(() => {
        if (activeScope.current !== scope)
          client.removeQueries({ queryKey: scope.prefix });
      });
    };
  }, [agent, client, persistenceId, projects, rootPath, scope]);

  const artifactQuery = useQuery({
    ...statusPolicy,
    queryKey: scope.artifactKey,
    enabled: persistenceId !== undefined,
    queryFn: ({ signal }) =>
      readStatus(signal, async () => {
        const receipt = ++sequence.current;
        const snapshot = await projects.readArtifactStatus(persistenceId!);
        return snapshot && snapshot.persistenceId === persistenceId
          ? retainComparison(
              {
                data: snapshot,
                settingsRevision: opening.settingsRevision,
                sequence: receipt,
              },
              undefined,
              revisions.current.liveRevision,
              artifactReport(snapshot),
              snapshot.revision,
            )
          : null;
      }),
  });
  const reportQuery = useQuery({
    ...statusPolicy,
    queryKey: scope.sensorKey,
    enabled: persistenceId !== undefined,
    queryFn: ({ signal }) =>
      readStatus(signal, async () => {
        const receipt = ++sequence.current;
        const report = await agent.latestReport({
          rootPath,
          persistenceId: persistenceId!,
        });
        return report
          ? retainComparison(
              {
                data: report,
                settingsRevision: opening.settingsRevision,
                sequence: receipt,
              },
              undefined,
              revisions.current.liveRevision,
              report,
            )
          : null;
      }),
  });
  const checkKey = [...scope.prefix, 'check', liveRevision, settingsRevision];
  const checkOptions = queryOptions({
    ...statusPolicy,
    staleTime: 0,
    queryKey: checkKey,
    queryFn: async ({ signal }) => {
      let report: SensorReport;
      try {
        report = await agent.triggerSensors({
          rootPath,
          persistenceId: persistenceId!,
          revision: liveRevision,
        });
      } catch (error) {
        throw new CheckError(error, sequence.current);
      }
      signal.throwIfAborted();
      if (
        activeScope.current !== scope ||
        revisions.current.liveRevision !== liveRevision ||
        revisions.current.settingsRevision !== settingsRevision ||
        report.documentRevision !== liveRevision
      )
        return null;
      const receipt = ++sequence.current;
      if (!passiveSettingsCurrent) {
        setConfirmedSettings({
          scope,
          settingsRevision,
          timestamp: report.timestamp,
          sequence: receipt,
        });
      }
      return retainComparison(
        { data: report, settingsRevision, sequence: receipt },
        client.getQueryData<StatusReceipt<SensorReport> | null>(checkKey),
        liveRevision,
        report,
      );
    },
  });
  const check = useQuery({ ...checkOptions, enabled: false });
  const refresh = async () => {
    if (
      persistenceId === undefined ||
      activeScope.current !== scope ||
      revisions.current.liveRevision !== liveRevision ||
      revisions.current.settingsRevision !== settingsRevision
    )
      return;
    // The query owns deduplication and exposes failure to the editor.
    await client.fetchQuery(checkOptions).catch(() => undefined);
  };

  const artifactReceipt = artifactQuery.data;
  const artifacts =
    state.persistence.kind === 'persisted' &&
    artifactReceipt &&
    artifactReceipt.data.revision === persistenceRevision
      ? artifactReceipt.data
      : null;
  const persistedSensors =
    passiveSettingsCurrent &&
    artifactReceipt?.settingsRevision === settingsRevision &&
    persistenceRevision === liveRevision
      ? artifacts?.sensors
      : undefined;
  const agentReceipt = reportQuery.data;
  // Notifications carry a model revision and production timestamp, but no settings revision.
  // After a settings change, wait for an explicit result and discard earlier notifications.
  const agentReport =
    passiveSettingsCurrent &&
    agentReceipt?.settingsRevision === settingsRevision &&
    agentReceipt.data.documentRevision === liveRevision &&
    (!confirmed ||
      (agentReceipt.sequence > confirmed.sequence &&
        agentReceipt.data.timestamp >= confirmed.timestamp))
      ? agentReceipt
      : null;
  const persistedReport =
    artifactReceipt &&
    persistedSensors?.kind === 'checked' &&
    (persistedSensors.report.documentRevision ?? persistenceRevision) ===
      liveRevision &&
    (!confirmed ||
      (artifactReceipt.sequence > confirmed.sequence &&
        persistedSensors.report.timestamp >= confirmed.timestamp))
      ? { ...artifactReceipt, data: persistedSensors.report }
      : null;
  const currentComparison = (
    receipt: StatusReceipt<unknown> | null | undefined,
  ) => {
    const comparison = comparisonForRevision(receipt, liveRevision);
    return passiveSettingsCurrent &&
      comparison?.settingsRevision === settingsRevision &&
      (!confirmed ||
        (comparison.sequence > confirmed.sequence &&
          comparison.data.timestamp >= confirmed.timestamp))
      ? comparison
      : null;
  };
  const explicitReport = check.data ?? null;
  const latest = newerReport(
    newerReport(explicitReport, agentReport),
    persistedReport,
  );
  const report = latest?.data ?? null;
  // The latest verdict and the latest comparison can come from different receipts.
  // A persistence status change cannot replace a comparison for this model revision.
  const latestComparison = newerReport(
    newerReport(
      explicitReport?.comparison ?? null,
      currentComparison(agentReceipt),
    ),
    currentComparison(artifactReceipt),
  );
  const comparison =
    latestComparison?.sequence === latest?.sequence
      ? undefined
      : latestComparison?.data;
  const issues = useMemo(() => {
    if (!report || !comparison) return report?.issues;
    const isComparisonIssue = ({
      source,
      code,
    }: SensorReport['issues'][number]) =>
      source === 'audit_api' &&
      (code === 'API_BREAKING_CHANGE' || code === 'API_BASELINE_INVALID');
    const comparisonIssues = comparison.issues.filter(isComparisonIssue);
    if (report.apiSummary?.hasBaseline)
      return [
        ...report.issues.filter((issue) => !isComparisonIssue(issue)),
        ...comparisonIssues,
      ];
    return comparisonIssues.length
      ? [...report.issues, ...comparisonIssues]
      : report.issues;
  }, [report, comparison]);
  const incomplete = !!report?.unavailableSensors.length;
  const openingCurrent =
    opening.liveRevision === liveRevision &&
    opening.settingsRevision === settingsRevision;
  const openingArtifactCurrent =
    openingCurrent && opening.persistenceRevision === persistenceRevision;
  const loading =
    check.isFetching ||
    (!latest &&
      ((openingCurrent && reportQuery.isFetching) ||
        (openingArtifactCurrent && artifactQuery.isFetching) ||
        persistedSensors?.kind === 'running'));
  const checkError =
    check.error instanceof CheckError &&
    (latest?.sequence ?? -1) <= check.error.sequence
      ? check.error.message
      : null;
  const error =
    checkError ??
    (!latest && persistenceId !== undefined && !loading
      ? persistedSensors?.kind === 'failed'
        ? persistedSensors.error
        : ((openingCurrent ? reportQuery.error?.message : undefined) ??
          (openingArtifactCurrent ? artifactQuery.error?.message : undefined) ??
          null)
      : null);
  const diagnosticsComplete =
    !loading && error === null && report !== null && !incomplete;
  const diagnosticsNotice = loading
    ? '正在计算诊断…'
    : error !== null
      ? `诊断失败：${error}`
      : incomplete
        ? '部分检查未能完成，请重新检查。'
        : report === null
          ? '当前版本尚无诊断结果。'
          : null;
  const diagnostics = useMemo(
    () =>
      createDiagnosticIndex(
        report && issues !== undefined && issues !== report.issues
          ? { ...report, issues }
          : report,
        state.document,
      ),
    [report, issues, state.document],
  );
  return {
    sensors: { report, issues, refresh, loading, error },
    diagnostics,
    diagnosticsNotice,
    diagnosticsComplete,
    syncStatus: artifacts?.delivery ?? null,
    artifacts,
  };
};
