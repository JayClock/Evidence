import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { diffDomainModels } from '@evidence/model-core';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import {
  flowReviewPreview,
  liveDeliveryPreview,
  reviewRoute,
} from '@evidence/desktop-testing/liveDelivery';
import { IncrementalDiffPanel } from './IncrementalDiffPanel';

const analysis = () => {
  const value = liveDeliveryPreview();
  if (!value.diff) throw new Error('Expected a test diff');
  value.diff.hasBreakingChanges = true;
  value.diff.changes = [
    {
      id: 'request-property-removed',
      text: '不再接受金额输入',
      level: 3,
      operation: 'POST',
      path: '/contract',
    },
  ];
  value.reviewRoutes = [
    reviewRoute('route.contract', 'sign', {
      entityRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
      path: '/contract',
    }),
  ];
  return value;
};
afterEach(() => vi.unstubAllGlobals());

it('shows native contract findings and model navigation', () => {
  const onFocusEntity = vi.fn();
  render(
    <IncrementalDiffPanel
      analysis={analysis()}
      contractBaseline="published"
      stale={false}
      onFocusEntity={onFocusEntity}
    />,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('可能影响现有调用方');
  expect(screen.getByText('已发布的 OpenAPI', { exact: false })).toBeVisible();
  expect(screen.getByText(/不再接受金额输入/)).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', {
      name: '定位模型：35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    }),
  );
  expect(onFocusEntity).toHaveBeenCalledWith(
    '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
  );
});

it('locates the changed step without marking a reordered JSON object as an edit', () => {
  const base = createProcurementModel();
  const story = createPaymentStory();
  story.steps[0]!.values = { quantity: 2, reference: 'A' };
  base.stories.push(story);
  const target = structuredClone(base);
  const targetStory = target.stories[0]!;
  targetStory.steps[0]!.values = { reference: 'A', quantity: 2 };
  targetStory.steps[1]!.activity = '重开';

  const value = analysis();
  const projected = flowReviewPreview().storyFlows[0]!;
  value.storyFlows = [
    {
      ...projected,
      storyId: story.id,
      title: story.title,
      steps: story.steps.slice(0, 2).map((step, index) => ({
        ...projected.steps[index]!,
        storyId: story.id,
        stepId: step.id,
        ref: `${story.id}#${step.id}`,
        workObjectLabel: step.activity,
      })),
    },
  ];
  const onLocateStory = vi.fn();
  render(
    <IncrementalDiffPanel
      analysis={value}
      modelDiff={diffDomainModels(base, target)}
      stale={false}
      onLocateStory={onLocateStory}
    />,
  );
  expect(screen.getByText('模型变化 1')).toBeVisible();
  expect(screen.getByText('契约变化 1')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /正常付款/ }));
  expect(screen.queryByRole('button', { name: /定位到第 1 步/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /定位到第 2 步/ }));
  expect(onLocateStory).toHaveBeenCalledWith(
    'payment',
    'payment#request',
    undefined,
  );
});

it('copies the exact change log and disables stale actions', async () => {
  const writeText = vi.fn(async () => undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  const value = analysis();
  const { rerender } = render(
    <IncrementalDiffPanel analysis={value} stale={false} />,
  );
  fireEvent.click(
    screen.getByRole('button', { name: '复制 Markdown 变更日志' }),
  );
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('已复制变更日志'),
  );
  expect(writeText).toHaveBeenCalledWith(value.changeLog);
  rerender(<IncrementalDiffPanel analysis={value} stale={true} />);
  expect(
    screen.getByRole('button', { name: '复制 Markdown 变更日志' }),
  ).toBeDisabled();
});

it('keeps diagnostics visible when the contracts cannot be compared', () => {
  const value = analysis();
  value.diff = null;
  value.issues = [
    {
      issueId: 'model-block',
      source: 'audit_api',
      severity: 'block',
      code: 'FM_INVALID',
      message: '无法解析凭证关系',
    },
  ];
  render(<IncrementalDiffPanel analysis={value} stale={false} />);
  expect(screen.getByText('暂无法比较', { exact: false })).toBeVisible();
  expect(screen.getByText(/无法解析凭证关系/)).toBeVisible();
  expect(
    screen.getByRole('button', { name: '复制 Markdown 变更日志' }),
  ).toBeDisabled();
});

it('shows the blocked published baseline and disables copying a comparison', () => {
  const value = analysis();
  value.diff = null;
  value.baseModelDigest = null;
  value.issues = [
    {
      issueId: 'audit_api:OPENAPI_BASELINE_BLOCKED',
      source: 'audit_api',
      severity: 'block',
      code: 'OPENAPI_BASELINE_BLOCKED',
      message:
        'OPENAPI_SPLIT_OBSOLETE: Rebuild openapi.json from the published model version.',
    },
  ];
  render(<IncrementalDiffPanel analysis={value} stale={false} />);
  expect(screen.getByRole('alert')).toHaveTextContent('Rebuild openapi.json');
  expect(screen.getByText('契约变化 不可用')).toBeVisible();
  expect(
    screen.getByRole('button', { name: '复制 Markdown 变更日志' }),
  ).toBeDisabled();
});

it('reports clipboard failure instead of claiming success', async () => {
  vi.stubGlobal('navigator', {
    clipboard: {
      writeText: async () => {
        throw new Error('denied');
      },
    },
  });
  render(<IncrementalDiffPanel analysis={analysis()} stale={false} />);
  fireEvent.click(
    screen.getByRole('button', { name: '复制 Markdown 变更日志' }),
  );
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('复制失败：denied'),
  );
});

it('distinguishes a missing baseline from a failed comparison', () => {
  const value = analysis();
  value.diff = null;
  value.baseModelDigest = null;
  value.apiSummary.hasBaseline = false;
  render(<IncrementalDiffPanel analysis={value} stale={false} />);
  expect(screen.getByText('尚无基线')).toBeVisible();
  expect(screen.queryByText('无契约兼容性变更')).toBeNull();
});

it('expands provider decisions independently of contract changes', () => {
  const value = analysis();
  const onExpandedChange = vi.fn();
  const modelDiff = {
    baseModelId: 'before',
    targetModelId: 'after',
    summary: {
      addedCount: 0,
      removedCount: 0,
      modifiedCount: 1,
      keyDataChangedCount: 1,
      hasKeyDataDrift: true,
      decisionOwedBase: 1,
      decisionOwedTarget: 0,
    },
    stories: [],
    entities: [],
    contexts: [],
    relationships: [],
    rules: [
      {
        id: 'total',
        label: '总价规则',
        kind: 'rule',
        changeType: 'modified',
        baseExpression: 'price',
        targetExpression: 'price * quantity',
      },
    ],
    keyData: [
      {
        entityRef: 'order',
        attribute: 'total',
        label: '订单总价',
        changeType: 'modified',
        baseSource: 'needs-decision',
        targetSource: 'derived',
        baseDecisionOwed: true,
        targetDecisionOwed: false,
      },
    ],
  } as const;
  const { rerender } = render(
    <IncrementalDiffPanel
      analysis={value}
      stale={false}
      modelDiff={modelDiff}
      onExpandedChange={onExpandedChange}
    />,
  );
  fireEvent.click(screen.getByText('订单总价'));
  expect(onExpandedChange).toHaveBeenCalledOnce();
  rerender(
    <IncrementalDiffPanel
      analysis={value}
      stale={false}
      modelDiff={modelDiff}
      expanded={onExpandedChange.mock.calls[0]![0]}
    />,
  );
  expect(screen.getByText(/待决（Decision Owed）/)).toBeVisible();
  expect(screen.getByText(/派生规则（Derived）/)).toBeVisible();
  rerender(
    <IncrementalDiffPanel
      analysis={value}
      stale={false}
      modelDiff={modelDiff}
    />,
  );
  fireEvent.click(screen.getByText('总价规则'));
  expect(screen.getByText('price * quantity')).toBeVisible();
});
