import { StrictMode, type PropsWithChildren } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import type { ArtifactStatus } from '@evidence/desktop-contracts/delivery';
import type { SensorReport } from '@evidence/model-core';
import {
  healthyReport,
  installDesktopApi,
} from '@evidence/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { deferred } from '../../../../tests/editorScreenFixture';
import { useEditorDiagnostics } from './useEditorDiagnostics';

function setup() {
  const api = installDesktopApi();
  const client = new QueryClient();
  const state: Parameters<typeof useEditorDiagnostics>[0] = {
    document: createDesktopFixture(),
    rootPath: '/models/procurement',
    persistence: { kind: 'persisted' },
    persistenceId: 'first',
    persistenceRevision: 4,
    runtimeConnected: true,
  };
  const wrapper = ({ children }: PropsWithChildren) => (
    <StrictMode>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </StrictMode>
  );
  return { api, client, state, wrapper };
}

function artifact(
  persistenceId: string,
  revision: number,
  sensors: ArtifactStatus['sensors'],
): ArtifactStatus {
  return {
    persistenceId,
    revision,
    sourceDigest: 'source',
    delivery: { kind: 'synced', directory: '/output', issues: [] },
    acceptance: { kind: 'empty' },
    sensors,
  };
}

it('keeps one subscription per stream and rejects late snapshots, older revisions, and foreign handles', async () => {
  const { api, state, wrapper } = setup();
  const disk = deferred<ArtifactStatus | null>();
  const latest = deferred<SensorReport | null>();
  const readDisk = vi
    .spyOn(api.projects, 'readArtifactStatus')
    .mockReturnValue(disk.promise);
  const readReport = vi
    .spyOn(api.agent, 'latestReport')
    .mockReturnValue(latest.promise);
  const subscribeDisk = vi.spyOn(api.projects, 'onArtifactStatus');
  const subscribeReport = vi.spyOn(api.agent, 'onReport');
  const { result, rerender } = renderHook(
    ({ revision }) =>
      useEditorDiagnostics(
        { ...state, persistenceRevision: revision },
        revision,
        0,
      ),
    { wrapper, initialProps: { revision: 4 } },
  );
  await waitFor(() =>
    expect(readReport).toHaveBeenCalledExactlyOnceWith({
      rootPath: state.rootPath,
      persistenceId: 'first',
    }),
  );
  expect(readDisk).toHaveBeenCalledExactlyOnceWith('first');
  expect(subscribeDisk).toHaveBeenCalledTimes(1);
  expect(subscribeReport).toHaveBeenCalledTimes(1);
  expect(result.current.diagnosticsNotice).toBe('正在计算诊断…');
  const publish = subscribeReport.mock.calls[0]![0];
  const sendReport = (id: string, revision: number, incomplete = false) =>
    publish({
      rootPath: state.rootPath,
      persistenceId: id,
      report: healthyReport({
        documentRevision: revision,
        unavailableSensors: incomplete ? ['check_fm'] : [],
      }),
    });
  rerender({ revision: 5 });
  await act(async () => {
    sendReport('other', 5);
    sendReport('first', 4);
    publish({
      rootPath: '/other',
      persistenceId: 'first',
      report: healthyReport({ documentRevision: 5 }),
    });
    api.emitArtifactStatus(artifact('first', 4, { kind: 'running' }));
  });
  expect(result.current.diagnosticsNotice).toBe('当前版本尚无诊断结果。');
  const current = artifact('first', 5, { kind: 'running' });
  await act(async () => {
    sendReport('first', 5, true);
    api.emitArtifactStatus(current);
    api.emitArtifactStatus(
      artifact('first', 4, { kind: 'failed', error: 'old event' }),
    );
    latest.resolve(healthyReport({ documentRevision: 5 }));
    disk.resolve(
      artifact('first', 5, { kind: 'failed', error: 'old snapshot' }),
    );
  });
  await waitFor(() =>
    expect(result.current.diagnosticsNotice).toMatch('部分检查未能完成'),
  );
  expect(result.current.artifacts).toEqual(current);
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
    focusManager.setFocused(undefined);
  });
  expect(readDisk).toHaveBeenCalledTimes(1);
  expect(readReport).toHaveBeenCalledTimes(1);
  expect(api.calls.triggerSensors).toEqual([]);
});

it('cleans subscriptions and queries on disconnect and close, and isolates a same-path same-revision reopen', async () => {
  const { api, client, state, wrapper } = setup();
  const oldDisk = deferred<ArtifactStatus | null>();
  const oldReport = deferred<SensorReport | null>();
  const oldCheck = deferred<SensorReport>();
  vi.spyOn(api.projects, 'readArtifactStatus')
    .mockReturnValueOnce(oldDisk.promise)
    .mockResolvedValueOnce(null);
  vi.spyOn(api.agent, 'latestReport')
    .mockReturnValueOnce(oldReport.promise)
    .mockResolvedValueOnce(null);
  const trigger = vi
    .spyOn(api.agent, 'triggerSensors')
    .mockReturnValueOnce(oldCheck.promise);
  const stopReport = vi.fn();
  const stopDisk = vi.fn();
  const reports = vi.spyOn(api.agent, 'onReport').mockReturnValue(stopReport);
  const artifacts = vi
    .spyOn(api.projects, 'onArtifactStatus')
    .mockReturnValue(stopDisk);
  const { result, rerender, unmount } = renderHook(
    ({ session, settings }) => useEditorDiagnostics(session, 4, settings),
    { wrapper, initialProps: { session: state, settings: 0 } },
  );
  await waitFor(() => expect(reports).toHaveBeenCalledTimes(1));
  act(() => {
    void result.current.sensors.refresh();
  });
  expect(trigger).toHaveBeenCalledExactlyOnceWith({
    rootPath: state.rootPath,
    persistenceId: 'first',
    revision: 4,
  });
  rerender({ session: { ...state, runtimeConnected: false }, settings: 1 });
  expect(stopReport).toHaveBeenCalledTimes(1);
  expect(stopDisk).toHaveBeenCalledTimes(1);
  await waitFor(() =>
    expect(
      client.getQueriesData({ queryKey: ['editor-status', 'first'] }),
    ).toEqual([]),
  );
  rerender({ session: { ...state, persistenceId: 'reopen' }, settings: 1 });
  await waitFor(() =>
    expect(result.current.diagnosticsNotice).toBe('当前版本尚无诊断结果。'),
  );
  expect(reports).toHaveBeenCalledTimes(2);
  expect(artifacts).toHaveBeenCalledTimes(2);
  const report = healthyReport({ documentRevision: 4 });
  await act(async () => {
    reports.mock.calls[0]![0]({
      rootPath: state.rootPath,
      persistenceId: 'first',
      report,
    });
    reports.mock.calls[1]![0]({
      rootPath: state.rootPath,
      persistenceId: 'first',
      report,
    });
    artifacts.mock.calls[0]![0](
      artifact('first', 4, { kind: 'checked', report }),
    );
    oldDisk.resolve(artifact('first', 4, { kind: 'checked', report }));
    oldReport.resolve(report);
    oldCheck.resolve(report);
  });
  expect(result.current.artifacts).toBeNull();
  expect(result.current.diagnosticsComplete).toBe(false);
  await act(async () =>
    reports.mock.calls[1]![0]({
      rootPath: state.rootPath,
      persistenceId: 'reopen',
      report,
    }),
  );
  await waitFor(() => expect(result.current.diagnosticsNotice).toBeNull());
  unmount();
  expect(stopReport).toHaveBeenCalledTimes(2);
  expect(stopDisk).toHaveBeenCalledTimes(2);
  await waitFor(() =>
    expect(
      client.getQueriesData({ queryKey: ['editor-status', 'reopen'] }),
    ).toEqual([]),
  );
});

it('only verifies explicitly and ignores an old check after revision and settings change', async () => {
  const { api, state, wrapper } = setup();
  const old = deferred<SensorReport>();
  const trigger = vi
    .spyOn(api.agent, 'triggerSensors')
    .mockReturnValueOnce(old.promise)
    .mockRejectedValueOnce(new Error('检查器中断'))
    .mockResolvedValueOnce(healthyReport({ documentRevision: 5 }));
  const { result, rerender } = renderHook(
    ({ revision, settings }) => useEditorDiagnostics(state, revision, settings),
    { wrapper, initialProps: { revision: 4, settings: 0 } },
  );
  await waitFor(() =>
    expect(result.current.diagnosticsNotice).toBe('当前版本尚无诊断结果。'),
  );
  expect(trigger).not.toHaveBeenCalled();
  act(() => {
    void result.current.sensors.refresh();
    void result.current.sensors.refresh();
  });
  expect(trigger).toHaveBeenCalledTimes(1);
  await waitFor(() =>
    expect(result.current.diagnosticsNotice).toBe('正在计算诊断…'),
  );
  rerender({ revision: 5, settings: 1 });
  expect(trigger).toHaveBeenCalledTimes(1);
  await act(async () => result.current.sensors.refresh());
  await waitFor(() =>
    expect(result.current.diagnosticsNotice).toBe('诊断失败：检查器中断'),
  );
  await act(async () => result.current.sensors.refresh());
  await waitFor(() => expect(result.current.diagnosticsNotice).toBeNull());
  await act(async () =>
    old.resolve(
      healthyReport({ documentRevision: 4, unavailableSensors: ['check_fm'] }),
    ),
  );
  expect(result.current.diagnosticsComplete).toBe(true);
  expect(result.current.sensors.report?.issues).toEqual([]);
  expect(trigger.mock.calls.map(([input]) => input.revision)).toEqual([
    4, 5, 5,
  ]);
});

it('accepts reports for the next revision after checking updated settings and rejects old settings receipts', async () => {
  const { api, client, state, wrapper } = setup();
  const opening = deferred<SensorReport | null>();
  const readReport = vi
    .spyOn(api.agent, 'latestReport')
    .mockReturnValue(opening.promise);
  const readArtifacts = vi.spyOn(api.projects, 'readArtifactStatus');
  const subscribeReport = vi.spyOn(api.agent, 'onReport');
  const subscribeArtifacts = vi.spyOn(api.projects, 'onArtifactStatus');
  const confirmed = healthyReport({ documentRevision: 4 });
  const trigger = vi
    .spyOn(api.agent, 'triggerSensors')
    .mockResolvedValue(confirmed);
  const { result, rerender } = renderHook(
    ({ revision, settings }) =>
      useEditorDiagnostics(
        { ...state, persistenceRevision: revision },
        revision,
        settings,
      ),
    { wrapper, initialProps: { revision: 4, settings: 0 } },
  );
  await waitFor(() => expect(readReport).toHaveBeenCalledTimes(1));
  const oldRefresh = result.current.sensors.refresh;
  rerender({ revision: 4, settings: 1 });
  expect(result.current.sensors.loading).toBe(false);
  await act(async () => oldRefresh());
  expect(trigger).not.toHaveBeenCalled();
  await act(async () => result.current.sensors.refresh());
  await waitFor(() => expect(result.current.sensors.report).toEqual(confirmed));

  rerender({ revision: 5, settings: 1 });
  await act(async () =>
    opening.resolve(
      healthyReport({
        documentRevision: 5,
        timestamp: '2026-11-11T07:58:00.000Z',
      }),
    ),
  );
  const reportKey = ['editor-status', 'first', state.rootPath, 'latest-report'];
  await waitFor(() =>
    expect(client.getQueryState(reportKey)?.status).toBe('success'),
  );
  expect(result.current.diagnosticsNotice).toBe('当前版本尚无诊断结果。');
  const oldSettingsReport = healthyReport({
    documentRevision: 5,
    timestamp: '2026-11-11T07:59:00.000Z',
  });
  await act(async () =>
    subscribeReport.mock.calls[0]![0]({
      rootPath: state.rootPath,
      persistenceId: 'first',
      report: oldSettingsReport,
    }),
  );
  expect(client.getQueryData(reportKey)).toMatchObject({
    data: oldSettingsReport,
  });
  rerender({ revision: 5, settings: 1 });
  expect(result.current.sensors.report).toBeNull();
  expect(result.current.diagnosticsComplete).toBe(false);
  await act(async () =>
    api.emitArtifactStatus(
      artifact('first', 5, {
        kind: 'checked',
        report: healthyReport({ timestamp: '2026-11-11T07:59:00.000Z' }),
      }),
    ),
  );
  expect(result.current.sensors.report).toBeNull();
  const next = healthyReport();
  await act(async () =>
    api.emitArtifactStatus(
      artifact('first', 5, {
        kind: 'checked',
        report: next,
      }),
    ),
  );
  await waitFor(() => expect(result.current.sensors.report).toEqual(next));
  expect(result.current.diagnosticsComplete).toBe(true);
  expect(readReport).toHaveBeenCalledTimes(1);
  expect(readArtifacts).toHaveBeenCalledTimes(1);
  expect(subscribeReport).toHaveBeenCalledTimes(1);
  expect(subscribeArtifacts).toHaveBeenCalledTimes(1);
  expect(trigger).toHaveBeenCalledExactlyOnceWith({
    rootPath: state.rootPath,
    persistenceId: 'first',
    revision: 4,
  });
});

it.each([
  { order: 'explicit first', comparisonSource: 'Agent' },
  { order: 'disk first', comparisonSource: 'Agent' },
  { order: 'explicit first', comparisonSource: 'disk' },
] as const)(
  'retains the latest comparison with $order and a clean $comparisonSource comparison',
  async ({ order, comparisonSource }) => {
    const { api, state, wrapper } = setup();
    const target = state.document.entities.find(
      ({ category }) => category === 'evidence',
    )!.id;
    const breakingChange: SensorReport['issues'][number] = {
      issueId: 'audit_api:API_BREAKING_CHANGE:removed:0',
      code: 'API_BREAKING_CHANGE',
      source: 'audit_api',
      severity: 'warn',
      message:
        'GET /payment-confirmations/{paymentConfirmationId}: operation removed',
      targetNodeId: target,
      apiOperation: {
        method: 'GET',
        path: '/payment-confirmations/{paymentConfirmationId}',
      },
    };
    const coverage = {
      totalRoutes: 1,
      coverageRatio: 1,
      uncoveredEntities: [],
      breakingChangeCount: 0,
      hasBaseline: false,
      modelDigest: 'current',
    };
    const checked = healthyReport({
      documentRevision: 4,
      apiSummary: { ...coverage, breakingChangeCount: 1, hasBaseline: true },
      warnCount: 1,
      issues: [breakingChange],
    });
    const disk = healthyReport({
      timestamp: '2026-11-11T08:01:00.000Z',
      apiSummary: coverage,
    });
    const trigger = vi
      .spyOn(api.agent, 'triggerSensors')
      .mockResolvedValue(checked);
    const reports = vi.spyOn(api.agent, 'onReport');
    const { result, rerender } = renderHook(
      ({ persistence }: Pick<typeof state, 'persistence'>) =>
        useEditorDiagnostics({ ...state, persistence }, 4, 0),
      { wrapper, initialProps: { persistence: state.persistence } },
    );
    await waitFor(() => expect(reports).toHaveBeenCalledTimes(1));
    const onReport = reports.mock.calls[0]![0];
    const publishDisk = (report: SensorReport) =>
      api.emitArtifactStatus(artifact('first', 4, { kind: 'checked', report }));
    if (order === 'disk first') {
      await act(async () => publishDisk(disk));
      await waitFor(() => expect(result.current.sensors.report).toEqual(disk));
      await act(async () => result.current.sensors.refresh());
    } else {
      await act(async () => result.current.sensors.refresh());
      await waitFor(() =>
        expect(result.current.sensors.report).toEqual(checked),
      );
      await act(async () => publishDisk(disk));
    }
    await waitFor(() =>
      expect(result.current.artifacts?.sensors).toEqual({
        kind: 'checked',
        report: disk,
      }),
    );
    expect(result.current.sensors.report).toEqual(disk);
    expect(result.current.diagnostics.get(target)?.issues).toEqual([
      breakingChange,
    ]);
    expect(result.current.diagnosticsComplete).toBe(true);

    const blocker: SensorReport['issues'][number] = {
      issueId: 'check_fm:FM_INCONSISTENT:1',
      code: 'FM_INCONSISTENT',
      source: 'check_fm',
      severity: 'block',
      message: '付款凭证缺少确认端',
      targetNodeId: target,
    };
    await act(async () =>
      publishDisk(
        healthyReport({
          timestamp: '2026-11-11T08:02:00.000Z',
          unavailableSensors: ['audit_api'],
          issues: [blocker],
          passed: false,
          blockCount: 1,
        }),
      ),
    );
    await waitFor(() =>
      expect(result.current.diagnosticsNotice).toBe(
        '部分检查未能完成，请重新检查。',
      ),
    );
    expect(result.current.diagnostics.get(target)?.issues).toEqual([
      blocker,
      breakingChange,
    ]);
    expect(result.current.diagnostics.get(target)?.severity).toBe('block');
    expect(result.current.diagnosticsComplete).toBe(false);

    const recovered = { ...disk, timestamp: '2026-11-11T08:03:00.000Z' };
    await act(async () => publishDisk(recovered));
    await waitFor(() =>
      expect(result.current.sensors.report).toEqual(recovered),
    );
    expect(result.current.diagnostics.get(target)?.issues).toEqual([
      breakingChange,
    ]);
    expect(result.current.diagnosticsComplete).toBe(true);

    const resolved = healthyReport({
      documentRevision: 4,
      timestamp: '2026-11-11T08:04:00.000Z',
      apiSummary: { ...coverage, hasBaseline: true },
    });
    await act(async () => {
      if (comparisonSource === 'Agent')
        onReport({
          rootPath: state.rootPath,
          persistenceId: 'first',
          report: resolved,
        });
      else publishDisk(resolved);
    });
    await waitFor(() =>
      expect(result.current.sensors.report).toEqual(resolved),
    );
    expect(result.current.diagnostics.has(target)).toBe(false);
    expect(result.current.diagnosticsComplete).toBe(true);

    const partial = healthyReport({
      documentRevision: 4,
      timestamp: '2026-11-11T08:05:00.000Z',
      unavailableSensors: ['audit_api'],
      passed: false,
    });
    await act(async () =>
      onReport({
        rootPath: state.rootPath,
        persistenceId: 'first',
        report: partial,
      }),
    );
    await waitFor(() => expect(result.current.sensors.report).toEqual(partial));
    expect(result.current.sensors.issues).toEqual([]);
    expect(result.current.diagnostics.has(target)).toBe(false);
    expect(result.current.diagnosticsComplete).toBe(false);
    expect(result.current.diagnosticsNotice).toBe(
      '部分检查未能完成，请重新检查。',
    );

    rerender({ persistence: { kind: 'writing' } });
    expect(result.current.sensors.report).toEqual(partial);
    expect(result.current.diagnostics.has(target)).toBe(false);
    expect(trigger).toHaveBeenCalledTimes(1);
  },
);

it.each(['agent report', 'persisted report'] as const)(
  'keeps a pending check and its newer failure visible through a repeated %s',
  async (source) => {
    const { api, state, wrapper } = setup();
    const report = healthyReport({ documentRevision: 4 });
    const reports = vi.spyOn(api.agent, 'onReport');
    const check = deferred<void>();
    const trigger = vi
      .spyOn(api.agent, 'triggerSensors')
      .mockImplementation(async () => {
        await check.promise;
        throw new Error('TURN_BUSY');
      });
    const { result, rerender } = renderHook(
      () => useEditorDiagnostics(state, 4, 0),
      { wrapper },
    );
    await waitFor(() => expect(reports).toHaveBeenCalledTimes(1));
    const send = (
      value: SensorReport,
      delivery?: ArtifactStatus['delivery'],
    ) => {
      if (source === 'agent report')
        reports.mock.calls[0]![0]({
          rootPath: state.rootPath,
          persistenceId: 'first',
          report: value,
        });
      else {
        const status = artifact('first', 4, { kind: 'checked', report: value });
        api.emitArtifactStatus(delivery ? { ...status, delivery } : status);
      }
    };
    await act(async () => send(report));
    await waitFor(() => expect(result.current.diagnosticsComplete).toBe(true));
    act(() => {
      void result.current.sensors.refresh();
    });
    await waitFor(() => expect(result.current.sensors.loading).toBe(true));
    const whilePending = { ...report, timestamp: '2026-11-11T08:01:00.000Z' };
    await act(async () => send(whilePending));
    await waitFor(() =>
      expect(result.current.sensors.report).toEqual(whilePending),
    );
    expect(result.current.diagnosticsComplete).toBe(false);
    await act(async () => check.resolve());
    await waitFor(() =>
      expect(result.current.diagnosticsNotice).toBe('诊断失败：TURN_BUSY'),
    );
    await act(async () =>
      send(structuredClone(whilePending), { kind: 'running' }),
    );
    if (source === 'persisted report')
      await waitFor(() =>
        expect(result.current.artifacts?.delivery.kind).toBe('running'),
      );
    else rerender();
    expect(result.current.sensors.error).toBe('TURN_BUSY');
    expect(result.current.diagnosticsComplete).toBe(false);

    const next = { ...report, timestamp: '2026-11-11T08:02:00.000Z' };
    await act(async () => send(next));
    await waitFor(() => expect(result.current.sensors.report).toEqual(next));
    expect(result.current.sensors.error).toBeNull();
    expect(result.current.diagnosticsComplete).toBe(true);
    expect(trigger).toHaveBeenCalledTimes(1);
  },
);

it('rejects an Agent echo of an explicit report but accepts changed findings at the same timestamp', async () => {
  const { api, state, wrapper } = setup();
  const report = healthyReport({ documentRevision: 4 });
  const reports = vi.spyOn(api.agent, 'onReport');
  vi.spyOn(api.agent, 'triggerSensors')
    .mockResolvedValueOnce(report)
    .mockRejectedValueOnce(new Error('TURN_BUSY'));
  const { result, rerender } = renderHook(
    () => useEditorDiagnostics(state, 4, 0),
    { wrapper },
  );
  await waitFor(() => expect(reports).toHaveBeenCalledTimes(1));
  await act(async () => result.current.sensors.refresh());
  await waitFor(() => expect(result.current.diagnosticsComplete).toBe(true));
  await act(async () => result.current.sensors.refresh());
  await waitFor(() => expect(result.current.sensors.error).toBe('TURN_BUSY'));
  const publish = reports.mock.calls[0]![0];
  await act(async () =>
    publish({
      rootPath: state.rootPath,
      persistenceId: 'first',
      report: structuredClone(report),
    }),
  );
  rerender();
  expect(result.current.sensors.error).toBe('TURN_BUSY');
  expect(result.current.diagnosticsComplete).toBe(false);

  const changed = {
    ...report,
    unavailableSensors: ['audit_api'],
  } satisfies SensorReport;
  await act(async () =>
    publish({
      rootPath: state.rootPath,
      persistenceId: 'first',
      report: changed,
    }),
  );
  await waitFor(() =>
    expect(result.current.diagnosticsNotice).toBe(
      '部分检查未能完成，请重新检查。',
    ),
  );
  expect(result.current.sensors.error).toBeNull();
  expect(result.current.diagnosticsComplete).toBe(false);
});

it.each(['report', 'artifacts'] as const)(
  'ignores a late opening %s rejection after advancing the revision',
  async (source) => {
    const { api, client, state, wrapper } = setup();
    let rejectOpening!: (error: Error) => void;
    const opening = new Promise<null>((_, reject) => {
      rejectOpening = reject;
    });
    const trigger = vi.spyOn(api.agent, 'triggerSensors');
    const readReport = vi
      .spyOn(api.agent, 'latestReport')
      .mockReturnValue(source === 'report' ? opening : Promise.resolve(null));
    const readArtifacts = vi
      .spyOn(api.projects, 'readArtifactStatus')
      .mockReturnValue(
        source === 'artifacts' ? opening : Promise.resolve(null),
      );
    const { result, rerender } = renderHook(
      ({ revision }) =>
        useEditorDiagnostics(
          { ...state, persistenceRevision: revision },
          revision,
          0,
        ),
      { wrapper, initialProps: { revision: 4 } },
    );
    await waitFor(() => expect(readReport).toHaveBeenCalledTimes(1));
    expect(result.current.sensors.loading).toBe(true);
    rerender({ revision: 5 });
    expect(result.current.sensors.loading).toBe(false);
    expect(result.current.diagnosticsNotice).toBe('当前版本尚无诊断结果。');
    await act(async () => rejectOpening(new Error('STALE_RESPONSE')));
    await waitFor(() =>
      expect(
        client.getQueryState([
          'editor-status',
          'first',
          state.rootPath,
          source === 'report' ? 'latest-report' : 'artifacts',
        ])?.status,
      ).toBe('error'),
    );
    expect(result.current.diagnosticsNotice).toBe('当前版本尚无诊断结果。');
    expect(result.current.sensors.error).toBeNull();
    expect(readReport).toHaveBeenCalledTimes(1);
    expect(readArtifacts).toHaveBeenCalledTimes(1);
    expect(trigger).not.toHaveBeenCalled();
    await act(async () => result.current.sensors.refresh());
    expect(trigger).toHaveBeenCalledExactlyOnceWith({
      rootPath: state.rootPath,
      persistenceId: 'first',
      revision: 5,
    });
  },
);
