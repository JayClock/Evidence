import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { Assumption } from '@evidence/schema';
import { AssumptionCard } from './AssumptionCard';

const assumption: Assumption = {
  type: 'assumption',
  id: 'delivery-deadline',
  category: 'deadline_and_breach',
  status: 'ai_assumed',
  impact: 'high',
  summary: '确认交付期限',
  rationale: '历史订单通常约定周五交付。',
  currentChoice: '周五交付',
  alternatives: [
    { id: 'friday', label: '周五交付', businessEffect: '周末前完成收货。' },
    { id: 'monday', label: '下周一交付', businessEffect: '增加两个备货日。' },
  ],
  targetRefs: [{ storyId: 'procurement', stepId: 'step-2' }],
};

it('opens discussion without resolving and confirms only the shown choice', () => {
  const onResolve = vi.fn();
  const onDiscuss = vi.fn();
  render(
    <AssumptionCard
      assumption={assumption}
      onResolve={onResolve}
      onDiscuss={onDiscuss}
    />,
  );
  expect(screen.getByText(/当前口径 · 周五交付/)).toBeVisible();
  expect(screen.getByText('周末前完成收货。')).toBeVisible();
  expect(screen.getByText(assumption.rationale)).toBeVisible();
  expect(screen.queryByRole('button', { name: /下周一交付/ })).toBeNull();
  expect(screen.queryByRole('textbox')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '补充意图' }));
  expect(onDiscuss).toHaveBeenCalledOnce();
  expect(onResolve).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '沿用当前口径' }));
  expect(onResolve).toHaveBeenCalledExactlyOnceWith('confirm');
});

it('shows historical decisions and only offers reopening', () => {
  const onResolve = vi.fn();
  render(
    <AssumptionCard
      assumption={{
        ...assumption,
        status: 'user_overridden',
        currentChoice: '周二交付',
      }}
      onResolve={onResolve}
      onDiscuss={vi.fn()}
    />,
  );
  expect(screen.getByText('已拍板 · 周二交付')).toBeVisible();
  expect(screen.queryByRole('button', { name: '补充意图' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '重新审阅' }));
  expect(onResolve).toHaveBeenCalledExactlyOnceWith('reopen');
});
