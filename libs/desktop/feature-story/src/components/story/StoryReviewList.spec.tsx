import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { Assumption } from '@evidence/schema';
import { expect, it, vi } from 'vitest';
import type { TriageItem } from '../../model/triageItems';
import { StoryReviewList, type StoryReviewListAnchor } from './StoryReviewList';

const first: TriageItem = {
  id: 'first',
  kind: 'assumption',
  title: '金额口径',
  flowId: 'order',
  flowTitle: '下单',
  sequence: 1,
  stepKey: 'order#submit',
};
const second = { ...first, id: 'second', title: '时限口径' };
const dispute = {
  ...first,
  kind: 'dispute',
  title: '金额争议',
} as const;
const verdict = '以付款凭证为准';
const other = { ...first, flowId: 'other', title: '另一个故事的口径' };

const assumption = ({ id, title }: TriageItem): Assumption => ({
  id,
  type: 'assumption',
  category: 'evidence_sufficiency',
  impact: 'low',
  status: 'ai_assumed',
  summary: title,
  rationale: '由合同约定',
  currentChoice: '按合同',
  alternatives: [
    { id: 'contract', label: '按合同', businessEffect: '采用合同金额' },
  ],
  targetRefs: [{ storyId: 'order', stepId: 'submit' }],
});

function list(
  overrides: Partial<React.ComponentProps<typeof StoryReviewList>> = {},
) {
  return (
    <StoryReviewList
      title="本故事审阅清单"
      flowId="order"
      items={[first, second, dispute, other]}
      assumptions={[assumption(first), assumption(second)]}
      blockedIds={new Set()}
      busy={false}
      onClose={vi.fn()}
      onLocate={vi.fn(() => true)}
      questions={[]}
      onVerifyQuestion={vi.fn()}
      onLocateQuestion={vi.fn(() => true)}
      {...overrides}
    />
  );
}

const rowFor = (title: string) => screen.getByText(title).closest('li')!;

it('scopes rows to the story and requires renewed consent to submit an edited assumption', async () => {
  const onConfirm = vi.fn(async () => undefined);
  const { rerender } = render(list({ onConfirm }));
  expect(screen.queryByText(other.title)).not.toBeInTheDocument();
  expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  expect(within(rowFor(dispute.title)).queryByRole('checkbox')).toBeNull();
  expect(screen.getByRole('button', { name: '确认所选 0 项' })).toBeDisabled();
  fireEvent.click(
    screen.getByRole('checkbox', { name: `勾选 ${first.title}` }),
  );

  const changed = { ...assumption(first), currentChoice: '按回执' };
  rerender(list({ assumptions: [changed, assumption(second)], onConfirm }));
  fireEvent.click(screen.getByRole('button', { name: '确认所选 1 项' }));
  expect(screen.getByRole('alert')).toHaveTextContent('重新勾选');
  expect(onConfirm).not.toHaveBeenCalled();

  const checkbox = screen.getByRole('checkbox', {
    name: `勾选 ${first.title}`,
  });
  fireEvent.click(checkbox);
  fireEvent.click(checkbox);
  fireEvent.click(screen.getByRole('button', { name: '确认所选 1 项' }));
  await waitFor(() =>
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith([changed]),
  );
});

it('restores the same record in its new group or the former group when the target was replaced', async () => {
  const onLocate = vi.fn<
    (item: TriageItem, anchor: StoryReviewListAnchor) => boolean
  >(() => true);
  const onConfirm = vi.fn(async () => undefined);
  const original = render(list({ onLocate, onConfirm }));
  fireEvent.click(
    screen.getByRole('checkbox', { name: `勾选 ${first.title}` }),
  );
  fireEvent.click(
    within(rowFor(dispute.title)).getByRole('button', { name: '定位' }),
  );
  await waitFor(() => expect(onLocate).toHaveBeenCalledOnce());
  const [, restore] = onLocate.mock.calls[0];
  expect(restore).toMatchObject({
    group: 'pending',
    row: {
      kind: 'dispute',
      id: dispute.id,
      flowId: 'order',
      stepKey: dispute.stepKey,
    },
  });
  original.unmount();

  const completed = render(
    list({
      items: [first, second, { ...dispute, processed: true }],
      disputes: [{ id: dispute.id, verdict, status: 'accepted' }],
      onConfirm,
      restore,
    }),
  );
  const history = screen.getByRole('region', { name: '审阅记录' });
  expect(within(history).getByText(verdict)).toBeVisible();
  await waitFor(() =>
    expect(within(history).getByRole('button', { name: '定位' })).toHaveFocus(),
  );
  expect(screen.getByRole('button', { name: '确认所选 0 项' })).toBeDisabled();
  completed.unmount();

  render(
    list({
      items: [first, { ...dispute, stepKey: 'order#replacement' }],
      restore,
    }),
  );
  await waitFor(() =>
    expect(screen.getByRole('heading', { name: '待确认' })).toHaveFocus(),
  );
  expect(screen.getByRole('status')).toHaveTextContent('原审阅事项已变化');
});

it('rechecks the step instance after the list exits and reopens on a failed location', async () => {
  const onLocate = vi.fn(() => true);
  const { rerender } = render(list({ onLocate }));
  fireEvent.click(
    within(rowFor(first.title)).getByRole('button', { name: '定位' }),
  );
  rerender(
    list({
      items: [{ ...first, stepKey: 'order#replacement' }, dispute],
      onLocate,
    }),
  );

  expect(await screen.findByRole('alert')).toHaveTextContent(
    '关联的步骤已变化',
  );
  expect(onLocate).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: '确认所选 0 项' })).toBeNull();
});
