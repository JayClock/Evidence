import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { SensorIssue } from '@evidence-poc/evidence-agent-sensors/browser';

import { ProblemsPanel } from './ProblemsPanel';
import { healthyReport } from '@evidence-poc/desktop-testing/desktopApi';

const issue = (
  overrides: Partial<SensorIssue> & Pick<SensorIssue, 'issueId'>,
): SensorIssue => ({
  severity: 'warn',
  source: 'check_fm',
  code: 'FM_SCOPE_GAP',
  message: '采购协议缺少确认端',
  ...overrides,
});

const report = () =>
  healthyReport({
    passed: false,
    blockCount: 1,
    warnCount: 1,
    infoCount: 1,
    issues: [
      issue({
        issueId: 'block-1',
        severity: 'block',
        message: '采购协议缺少确认端',
        targetNodeId: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a#signed_at',
        suggestion: '补齐履约配对。',
      }),
      issue({ issueId: 'warn-1', severity: 'warn', message: '派生规则重复' }),
      issue({
        issueId: 'info-1',
        severity: 'info',
        message: '建议补充业务时间',
      }),
    ],
  });

const setup = (
  overrides: {
    report?: ReturnType<typeof healthyReport> | null;
    stale?: boolean;
    loading?: boolean;
    error?: string;
    activeIssueId?: string | null;
  } = {},
) => {
  const handlers = {
    onFocusIssue: vi.fn(),
    onRerun: vi.fn(),
    onClose: vi.fn(),
  };

  render(
    <ProblemsPanel
      {...handlers}
      report={overrides.report === undefined ? report() : overrides.report}
      reportStale={overrides.stale ?? false}
      reportLoading={overrides.loading ?? false}
      reportError={overrides.error ?? null}
      canFocusIssue={(issue) => issue.targetNodeId !== undefined}
      activeIssueId={overrides.activeIssueId ?? null}
    />,
  );

  return handlers;
};

describe('ProblemsPanel', () => {
  it('lists every finding with its severity and code', () => {
    setup();

    expect(screen.getByRole('region', { name: '模型检查结果' })).toBeVisible();
    expect(screen.getByText('采购协议缺少确认端')).toBeInTheDocument();
    expect(screen.getAllByText(/FM_SCOPE_GAP/).length).toBeGreaterThan(0);
    expect(screen.getByText('全部 3')).toBeInTheDocument();
  });

  it('filters to one severity at a time', () => {
    setup();

    const warning = screen.getByRole('radio', { name: '警告 1' });
    fireEvent.click(warning);
    expect(warning).toHaveAttribute('aria-checked', 'true');

    expect(screen.getByText('派生规则重复')).toBeInTheDocument();
    expect(screen.queryByText('采购协议缺少确认端')).toBeNull();
    expect(screen.queryByText('建议补充业务时间')).toBeNull();
  });

  it('says so when a severity has nothing to show', () => {
    setup({ report: healthyReport({ issues: [] }) });

    expect(
      screen.getByText('本轮没有发现项。机器检查不等于业务批准。'),
    ).toBeInTheDocument();
  });

  it('locates the object a finding names', () => {
    const handlers = setup();

    fireEvent.click(
      screen.getByRole('button', { name: '定位到 采购协议缺少确认端' }),
    );

    expect(
      screen.queryByRole('button', { name: '定位到 派生规则重复' }),
    ).toBeNull();
    expect(handlers.onFocusIssue).toHaveBeenCalledWith(
      expect.objectContaining({ issueId: 'block-1' }),
    );
  });

  it('marks the finding the modeler was sent to', () => {
    setup({ activeIssueId: 'warn-1' });

    expect(document.querySelector('[data-issue-id="warn-1"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    expect(document.querySelector('[data-issue-id="block-1"]')).toHaveAttribute(
      'data-active',
      'false',
    );
  });

  it('opens a folded group for a new navigation target and lets the modeler fold it again', () => {
    const props = {
      report: report(),
      reportStale: false,
      reportLoading: false,
      reportError: null,
      canFocusIssue: () => true,
      onFocusIssue: vi.fn(),
      onRerun: vi.fn(),
      onClose: vi.fn(),
    };
    const { rerender } = render(
      <ProblemsPanel {...props} activeIssueId={null} />,
    );
    const group = () => screen.getByRole('button', { name: '警告（1）' });
    fireEvent.click(group());
    expect(screen.queryByText('派生规则重复')).toBeNull();
    rerender(<ProblemsPanel {...props} activeIssueId="warn-1" />);
    expect(screen.getByText('派生规则重复')).toBeVisible();
    fireEvent.click(group());
    expect(group()).toHaveAttribute('aria-expanded', 'false');
  });

  it('says when the verdict no longer describes the model on screen', () => {
    setup({ stale: true });

    expect(screen.getByText('结果已过期')).toBeInTheDocument();
  });

  it('reports a missing run instead of pretending it passed', () => {
    const handlers = setup({ report: null, stale: true });
    expect(screen.getByRole('status')).toHaveTextContent('尚未检查');
    fireEvent.click(screen.getByRole('button', { name: '重新扫描' }));
    expect(handlers.onRerun).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: '收合问题面板' })).toBeVisible();
  });

  it('does not treat a stale empty scan as a clean current scan', () => {
    setup({ report: healthyReport({ issues: [] }), stale: true });
    expect(screen.getByRole('status')).toHaveTextContent('结果已过期');
    expect(screen.queryByText(/本轮没有发现项/)).toBeNull();
  });

  it('shows loading and prevents a duplicate scan', () => {
    setup({ report: null, loading: true });
    expect(screen.getByRole('status')).toHaveTextContent('正在检查');
    expect(screen.getByRole('button', { name: '重新扫描' })).toBeDisabled();
  });

  it('reports a failed scan without issuing a clean verdict', () => {
    setup({ report: healthyReport({ issues: [] }), error: '扫描失败' });
    expect(screen.getByRole('alert')).toHaveTextContent('扫描失败');
    expect(screen.queryByText(/本轮没有发现项/)).toBeNull();
  });
});
