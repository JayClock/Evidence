import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { createDesktopFixture } from '@evidence/desktop-testing';
import {
  createModelSession,
  prepareCommittedTransaction,
} from '@evidence/model-session';
import { InlinePatchCard } from './InlinePatchCard';

it('shows applied changes and exposes rollback without an approval action', () => {
  const document = createDesktopFixture();
  const session = createModelSession({ document });
  const { transaction } = prepareCommittedTransaction(
    document,
    {
      baseline: document,
      operator: 'upsert_entities',
      rationale: '修订名称',
      command: {
        operator: 'upsert_entities',
        input: {
          entities: [{ ref: document.entities[0].id, label: '新名称' }],
        },
      },
    },
    'agent',
  );
  if (!transaction) throw new Error('Expected a transaction');
  session.applyCommittedTurn([transaction], { turnId: 'first' });
  const checkpoint = session.getCheckpoints()[0];
  const onRevert = vi.fn(() => session.restoreCheckpoint(checkpoint.turnId));
  render(
    <InlinePatchCard
      checkpoint={checkpoint}
      history={[checkpoint]}
      canRevert
      onRevert={onRevert}
      onRestore={vi.fn()}
    />,
  );
  expect(screen.getByRole('region', { name: '本轮模型修改' })).toBeVisible();
  expect(
    screen.getByText('技术变更明细').closest('details'),
  ).not.toHaveAttribute('open');
  expect(screen.getByRole('button', { name: '历史 Checkpoint' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: '撤回本轮' }));
  expect(onRevert).toHaveBeenCalledOnce();
  expect(session.getDocument()).toBe(document);
});
