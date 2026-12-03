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
  it('reports a pending save, model check and generated acceptance scenarios', () => {
    renderBar({
      persistence: { kind: 'queued' },
      report: null,
      sensorLoading: true,
      acceptanceSync: { kind: 'synced', flows: 3 },
    });
    expect(screen.getByRole('status')).toHaveTextContent('正在保存…');
    expect(screen.getByText('正在检查…')).toBeVisible();
    expect(screen.getByTitle('模型合规检查通过')).toHaveTextContent(
      '基础检查通过',
    );
    expect(screen.getByText('验收场景：3 个')).toBeVisible();
  });

  it('counts a confirmed request and an open request once each', () => {
    const doc = createDesktopFixture();
    const request = doc.entities.find(
      (e) => e.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!;
    doc.entities.push({
      ...request,
      id: '40bdc987-1022-5641-a23e-c8c95c5a61b9',
    });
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
      screen.getByRole('button', { name: '接口草稿：2 已更新 · 1 待完善' }),
    );
    expect(open).toHaveBeenCalledOnce();
  });
  it('never presents an old revision as ready for release', () => {
    renderBar({
      reportStale: true,
      report: healthyReport({ isStageGateReady: true }),
    });
    expect(screen.getByText('检查结果已过期')).toBeInTheDocument();
    expect(screen.queryByText('可交付')).toBeNull();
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
    expect(screen.getByText('待审核接口')).toBeInTheDocument();
    expect(screen.queryByText(/路由 · 覆盖/)).toBeNull();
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

    expect(screen.getByText('待确认要素')).toBeInTheDocument();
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

    expect(screen.getByText('检查暂不可用')).toBeInTheDocument();
    expect(screen.getByText('需处理 2')).toBeInTheDocument();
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

    expect(screen.getByText('检查暂不可用')).toBeInTheDocument();
    expect(screen.getByText('重试')).toBeInTheDocument();
  });

  it('reports that the checker has not run yet', () => {
    const { onToggleDiagnostics } = renderBar({ report: null });
    expect(screen.getByText('验收场景待更新')).toBeVisible();
    expect(screen.getByText('尚未检查')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '基础检查通过' }));
    expect(onToggleDiagnostics).toHaveBeenCalledOnce();
  });
});
