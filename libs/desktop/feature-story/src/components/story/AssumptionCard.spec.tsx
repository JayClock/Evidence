import { fireEvent, render, screen, within } from '@testing-library/react';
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

it('shows the recommendation and alternatives with their effects and applies an option in one click', () => {
  const onResolve = vi.fn();
  render(
    <AssumptionCard assumption={assumption} canRewrite onResolve={onResolve} />,
  );
  const choices = within(screen.getByRole('group', { name: '选择业务口径' }));
  const recommended = choices.getByRole('button', {
    name: /确认当前口径.*周五交付/,
  });
  const alternative = choices.getByRole('button', {
    name: /下周一交付.*增加两个备货日/,
  });
  expect(recommended).toHaveTextContent('周末前完成收货。');
  expect(alternative).toBeVisible();
  expect(screen.getByText(assumption.rationale)).not.toBeVisible();
  fireEvent.click(alternative);
  fireEvent.click(recommended);
  expect(onResolve.mock.calls).toEqual([
    [
      {
        id: assumption.id,
        action: 'select_alternative',
        alternativeId: 'monday',
      },
    ],
    [{ id: assumption.id, action: 'confirm' }],
  ]);
});

it('accepts a custom choice from its own disclosure', () => {
  const onResolve = vi.fn();
  render(
    <AssumptionCard assumption={assumption} canRewrite onResolve={onResolve} />,
  );
  fireEvent.click(screen.getByText('填写其他口径'));
  const submit = screen.getByRole('button', { name: '按新口径修订' });
  expect(submit).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox', { name: '其他业务口径' }), {
    target: { value: ' 周二交付 ' },
  });
  fireEvent.click(submit);
  expect(onResolve).toHaveBeenCalledExactlyOnceWith({
    id: assumption.id,
    action: 'override',
    choice: '周二交付',
  });
});
