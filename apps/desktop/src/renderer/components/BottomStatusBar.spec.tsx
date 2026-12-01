import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { ValidationResult } from '@evidence-poc/evidence-schema';
import { computeFulfillmentLayout } from '@evidence-poc/evidence-canvas-interaction';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';

import { BottomStatusBar } from './BottomStatusBar';
import { healthyReport } from '@evidence-poc/desktop-testing/desktopApi';

const layout = {
  nodes: [],
  contextGroups: [],
};

const valid: ValidationResult = { valid: true, issues: [] };

const renderBar = (
  props: Partial<Parameters<typeof BottomStatusBar>[0]> = {},
) => {
  const onToggleDiagnostics = vi.fn();
  const onRerunSensors = vi.fn();

  render(
    <BottomStatusBar
      layout={layout}
      validation={valid}
      report={healthyReport()}
      sensorLoading={false}
      sensorError={null}
      diagnosticsOpen={false}
      onToggleDiagnostics={onToggleDiagnostics}
      onRerunSensors={onRerunSensors}
      deliverySync={null}
      acceptanceSync={null}
      onOpenDelivery={() => undefined}
      persistence={{ kind: 'persisted' }}
      reloadError={null}
      onReload={() => undefined}
      onRetryPersistence={() => undefined}
      {...props}
    />,
  );

  return { onToggleDiagnostics, onRerunSensors };
};

describe('BottomStatusBar sensor summary', () => {
  it('counts a confirmed request and an open request once each', () => {
    const doc = createDesktopFixture();
    const request = doc.entities.find((e) => e.id === 'evidence.request')!;
    doc.entities.push({ ...request, id: 'request.open' });
    renderBar({ layout: computeFulfillmentLayout(createDomainGraph(doc)) });
    expect(screen.getByText('权责履约 2')).toBeInTheDocument();
  });

  it('shows automatic draft sync without implying release readiness', () => {
    const open = vi.fn();
    renderBar({
      onOpenDelivery: open,
      deliverySync: {
        kind: 'synced',
        directory: '/delivery',
        synced: 2,
        blocked: 1,
        contexts: [],
      },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'API 草稿：2 已同步 · 1 阻塞' }),
    );
    expect(open).toHaveBeenCalledOnce();
  });
  it('never presents an old revision as ready for release', () => {
    renderBar({
      reportStale: true,
      report: healthyReport({ isStageGateReady: true }),
    });
    expect(screen.getByText('检查结果已过期')).toBeInTheDocument();
    expect(screen.queryByText('门禁：可交下游')).toBeNull();
  });

  it('distinguishes API review gaps from ledger decisions', () => {
    renderBar({
      report: healthyReport({
        apiSummary: {
          totalRoutes: 4,
          coverageRatio: 0.5,
          uncoveredEntities: ['evidence.pending'],
          breakingChangeCount: 1,
          hasBaseline: true,
          modelDigest: 'digest',
        },
      }),
    });
    expect(screen.getByText('门禁：等待 API 契约审查')).toBeInTheDocument();
    expect(screen.getByText('API 4 路由 · 覆盖 50%')).toBeInTheDocument();
  });
  it('keeps the gate closed while key data still owes a decision', () => {
    renderBar({
      report: healthyReport({
        warnCount: 2,
        keyDataSummary: {
          totalItems: 3,
          resolvedCount: 1,
          decisionOwedCount: 2,
          unresolvedItems: [],
        },
      }),
    });

    expect(screen.getByText('门禁：等待台账决议')).toBeInTheDocument();
    expect(screen.getByText('警告 2')).toBeInTheDocument();
  });

  it('says the checker is unavailable instead of reporting success', () => {
    renderBar({
      report: healthyReport({
        passed: false,
        blockCount: 2,
        unavailableSensors: ['check_fm', 'audit_key_data'],
      }),
    });

    expect(screen.getByText('检查器不可用')).toBeInTheDocument();
    expect(screen.getByText('阻塞 2')).toBeInTheDocument();
  });

  it('opens the diagnostics drawer from the summary', () => {
    const { onToggleDiagnostics } = renderBar();

    fireEvent.click(screen.getByTitle('展开检查结果'));

    expect(onToggleDiagnostics).toHaveBeenCalledTimes(1);
  });

  it('reruns the sensors on demand', () => {
    const { onRerunSensors } = renderBar();

    fireEvent.click(screen.getByText('重新检查'));

    expect(onRerunSensors).toHaveBeenCalledTimes(1);
  });

  it('shows a run failure with a retry instead of a stale verdict', () => {
    renderBar({ report: null, sensorError: '传感器引擎未能读取模型目录' });

    expect(screen.getByText('传感器引擎未能读取模型目录')).toBeInTheDocument();
    expect(screen.getByText('重试')).toBeInTheDocument();
  });

  it('reports that the checker has not run yet', () => {
    renderBar({ report: null });

    expect(screen.getByText('尚未运行检查器')).toBeInTheDocument();
  });
});
