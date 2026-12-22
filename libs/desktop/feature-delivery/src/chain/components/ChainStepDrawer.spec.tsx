import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { flowReviewPreview } from '@evidence/desktop-testing/liveDelivery';
import { Sheet } from '@evidence/desktop-ui-kit';
import { ChainStepDrawer, type ChainConceptState } from './ChainStepDrawer';
import type { ChainSession } from '../state/useChainSession';

it('looks up the exact chain sample field without executing, and restores the original focus and scroll', () => {
  const analysis = flowReviewPreview();
  const invoke = vi.fn();
  const runTo = vi.fn();
  const reset = vi.fn();
  const chain = {
    target: { mode: 'stub' },
    busy: false,
    resetVersion: 0,
    invoke,
    runTo,
    reset,
  } as unknown as ChainSession;
  const onViewConcept = vi.fn();
  const onCaptureConceptState = vi.fn<(state: ChainConceptState) => void>();
  const props = {
    analysis,
    chain,
    flowId: 'late',
    target: { ref: 'late#3', sequence: 4, entityId: 'refund' },
    chooseFlow: vi.fn(),
    selectStep: vi.fn(),
    stale: false,
    entityLabel: () => '退款请求',
    onJumpToStep: vi.fn(),
    mode: 'sample' as const,
    onModeChange: vi.fn(),
    revision: analysis.revision,
    canRetryAcrossRevisions: false,
    onViewConcept,
    onCaptureConceptState,
    hasConceptAttribute: (_: string, name: string) => name === 'days',
  };
  const drawer = (
    overrides?: Partial<React.ComponentProps<typeof ChainStepDrawer>>,
  ) => (
    <Sheet open>
      <ChainStepDrawer {...props} {...overrides} />
    </Sheet>
  );
  const { rerender } = render(drawer());
  const button = screen.getByRole('button', { name: '词典：days' });
  const scroll = button.closest<HTMLElement>('[data-concept-scroll]')!;
  scroll.scrollTop = 83;
  scroll.scrollLeft = 15;
  fireEvent.click(button);
  expect(onViewConcept).toHaveBeenCalledExactlyOnceWith('refund', 'days', {
    flowId: 'late',
    stepKey: 'late#3',
  });
  const state = onCaptureConceptState.mock.calls[0]![0];
  expect(state.sequence).toBe(4);
  rerender(<div />);
  rerender(drawer({ restoreConceptState: { requestId: 1, state } }));
  const restored = screen.getByRole('button', { name: '词典：days' });
  expect(restored).toHaveFocus();
  expect(restored.closest('[data-concept-scroll]')).toHaveProperty(
    'scrollTop',
    83,
  );
  expect(restored.closest('[data-concept-scroll]')).toHaveProperty(
    'scrollLeft',
    15,
  );
  rerender(drawer({ stale: true }));
  expect(screen.queryByRole('button', { name: '词典：退款请求' })).toBeNull();
  rerender(drawer({ revision: analysis.revision + 1 }));
  expect(screen.queryByRole('button', { name: '词典：days' })).toBeNull();
  expect(invoke).not.toHaveBeenCalled();
  expect(runTo).not.toHaveBeenCalled();
  expect(reset).not.toHaveBeenCalled();
});

it('previews another flow without making the existing backend session actionable', () => {
  const base = flowReviewPreview();
  const analysis = {
    ...base,
    reviewRoutes: base.reviewRoutes.map((route) => {
      if (route.id !== 'refund') return route;
      const repeated = route.examples.find(
        (item) => item.occurrenceId === 'late#3',
      )!;
      return {
        ...route,
        examples: [
          { ...repeated, flowId: 'other', requestBody: { days: 9 } },
          { ...repeated, label: 'late/late#3' },
        ],
      };
    }),
  };
  const onModeChange = vi.fn();
  const runTo = vi.fn();
  const reset = vi.fn();
  const preview = {
    flowId: 'late',
    target: { ref: 'late#3', sequence: 4, entityId: 'refund' },
    routeId: 'refund',
    revision: analysis.revision,
  };
  const props = {
    analysis,
    chain: {
      target: { mode: 'backend', baseUrl: 'http://backend.example' },
      runTo,
      reset,
    } as unknown as ChainSession,
    flowId: 'purchase',
    target: { ref: 'purchase#sign', sequence: 1, entityId: 'agreement' },
    chooseFlow: vi.fn(),
    selectStep: vi.fn(),
    stale: false,
    entityLabel: (id: string) => id,
    onJumpToStep: vi.fn(),
    mode: 'positive' as const,
    onModeChange,
    revision: analysis.revision,
    canRetryAcrossRevisions: false,
  };
  const { rerender } = render(
    <Sheet open>
      <ChainStepDrawer {...props} glossaryPreview={preview} />
    </Sheet>,
  );
  const drawer = screen.getByRole('region', { name: '链式联调' });
  expect(screen.getByText('示例 · 未执行')).toBeVisible();
  expect(screen.getByLabelText('请求体 JSON')).toHaveTextContent('"days": 3');
  expect(screen.queryByRole('button', { name: '正向联调' })).toBeNull();
  expect(screen.queryByRole('button', { name: '重置会话' })).toBeNull();
  fireEvent.keyDown(drawer, { key: 'Enter', ctrlKey: true });
  expect(runTo).not.toHaveBeenCalled();
  expect(reset).not.toHaveBeenCalled();
  expect(onModeChange).not.toHaveBeenCalled();
  rerender(
    <Sheet open>
      <ChainStepDrawer
        {...props}
        glossaryPreview={{
          ...preview,
          target: { ...preview.target, sequence: 3 },
        }}
      />
    </Sheet>,
  );
  expect(screen.getByRole('status')).toHaveTextContent('此联调来源已失效');
  expect(screen.queryByText('示例 · 未执行')).toBeNull();
});
