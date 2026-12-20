import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { History } from 'lucide-react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { StoryToolsMenu, type StoryToolGroup } from './StoryToolsMenu';

const run = vi.fn();
const unavailable = vi.fn();
const groups: StoryToolGroup[] = [
  {
    id: 'review',
    label: '核对',
    actions: [
      {
        id: 'history',
        icon: History,
        label: '审阅记录',
        hint: '2 项待确认',
        run,
      },
      {
        id: 'field',
        icon: History,
        label: '字段审阅',
        hint: '金额',
        unavailable: '当前投影正在同步。',
        run: unavailable,
      },
    ],
  },
  {
    id: 'search',
    label: '查找',
    actions: [{ id: 'commands', icon: History, label: '快速命令', run }],
  },
];

function Harness({
  menuGroups = groups,
  ownerKey,
}: {
  menuGroups?: StoryToolGroup[];
  ownerKey?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <StoryToolsMenu
      flowTitle="下单"
      stepLabel="第 1 步"
      evidence="订单"
      groups={menuGroups}
      ownerKey={ownerKey}
      open={open}
      disabled={false}
      onOpenChange={setOpen}
      restoreFocus={vi.fn()}
    />
  );
}

it('exposes group names, hints and reasons and keeps keyboard navigation across groups', async () => {
  render(<Harness />);

  const trigger = screen.getByRole('button', { name: '故事工具' });
  trigger.focus();
  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  const menu = await screen.findByRole('menu');
  expect(menu).toHaveTextContent('第 1 步 · 《订单》');
  const review = within(menu).getByRole('group', { name: '核对' });
  const history = within(review).getByRole('menuitem', { name: '审阅记录' });
  expect(history).toHaveAccessibleDescription('2 项待确认');
  await waitFor(() => expect(history).toHaveFocus());

  fireEvent.keyDown(history, { key: 'ArrowDown' });
  const field = within(review).getByRole('menuitem', { name: '字段审阅' });
  await waitFor(() => expect(field).toHaveFocus());
  expect(field).toHaveAccessibleDescription('金额 当前投影正在同步。');
  expect(field).toHaveAttribute('aria-disabled', 'true');
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(unavailable).not.toHaveBeenCalled();

  fireEvent.keyDown(field, { key: 'End' });
  const commands = within(menu).getByRole('menuitem', { name: '快速命令' });
  await waitFor(() => expect(commands).toHaveFocus());
  fireEvent.keyDown(commands, { key: 'Home' });
  await waitFor(() => expect(history).toHaveFocus());
  fireEvent.keyDown(history, { key: 'Escape' });
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(run).not.toHaveBeenCalled();

  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  const reopened = await screen.findByRole('menuitem', { name: '审阅记录' });
  fireEvent.keyDown(reopened, { key: 'Enter' });
  await waitFor(() => expect(run).toHaveBeenCalledOnce());
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
});

it.each(['new-step', 'disabled', 'updated'] as const)(
  'checks the latest action and owner after the menu closes (%s)',
  async (change) => {
    const original = vi.fn();
    const latest = vi.fn();
    const update = (
      run: () => void,
      unavailable?: string,
    ): StoryToolGroup[] => [
      {
        ...groups[0],
        actions: [{ ...groups[0].actions[0], run, unavailable }],
      },
    ];
    const { rerender } = render(
      <Harness menuGroups={update(original)} ownerKey="order#first" />,
    );
    fireEvent.keyDown(screen.getByRole('button', { name: '故事工具' }), {
      key: 'ArrowDown',
    });
    fireEvent.click(await screen.findByRole('menuitem', { name: '审阅记录' }));
    rerender(
      <Harness
        menuGroups={update(
          latest,
          change === 'disabled' ? '同步中。' : undefined,
        )}
        ownerKey={change === 'new-step' ? 'order#second' : 'order#first'}
      />,
    );

    await waitFor(() =>
      expect(screen.getByRole('button', { name: '故事工具' })).toHaveFocus(),
    );
    expect(original).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledTimes(change === 'updated' ? 1 : 0);
  },
);
