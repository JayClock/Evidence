import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { createDesktopFixture } from '@evidence/desktop-testing';
import {
  createModelSession,
  prepareCommittedTransaction,
} from '@evidence/model-session';
import { InlinePatchCard } from './InlinePatchCard';

function renameRelationship() {
  const document = createDesktopFixture();
  const session = createModelSession({ document });
  const { transaction } = prepareCommittedTransaction(
    document,
    {
      baseline: document,
      operator: 'upsert_relationships',
      rationale: '修订关系名称',
      command: {
        operator: 'upsert_relationships',
        input: {
          relationships: [
            { relationshipId: document.relationships[0].id, label: '新名称' },
          ],
        },
      },
    },
    'agent',
  );
  if (!transaction) throw new Error('Expected a transaction');
  session.applyCommittedTurn([transaction], { turnId: 'first' });
  const checkpoint = session.getCheckpoints()[0];
  return { checkpoint, document, session };
}

it('shows applied changes and exposes rollback without an approval action', () => {
  const { checkpoint, document, session } = renameRelationship();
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
  expect(screen.getByText('新名称')).toBeVisible();
  const disclosure = screen.getByText('查看变更');
  expect(disclosure.closest('details')).not.toHaveAttribute('open');
  fireEvent.click(disclosure);
  const changes = screen.getByRole('list', { name: '本轮变更的模型对象' });
  expect(changes).toBeVisible();
  expect(changes.textContent).toBe(
    `修改 · ${document.relationships[0].label} → 新名称`,
  );
  expect(screen.getByRole('button', { name: '历史 Checkpoint' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: '撤回本轮' }));
  expect(onRevert).toHaveBeenCalledOnce();
  expect(session.getDocument()).toBe(document);
});

it('shows save, static check, and business review separately in the compact card', () => {
  const { checkpoint } = renameRelationship();
  const open = vi.fn();
  const locate = vi.fn();
  const props = {
    checkpoint,
    history: [checkpoint],
    compact: true,
    canRevert: true,
    onRevert: vi.fn(),
    onRestore: vi.fn(),
  };
  const { rerender } = render(
    <InlinePatchCard
      {...props}
      receipt={{
        save: '未保存',
        check: '待检查',
        pending: 1,
        review: { label: '单批不足 40 件时，如何处理？', open },
        locate,
      }}
    />,
  );
  expect(screen.getByText('未保存')).toBeVisible();
  expect(screen.getByText('静态检查 · 待检查')).toBeVisible();
  expect(screen.getByText('业务审核 · 1 项待核实')).toBeVisible();
  expect(
    screen.getByText('待核实 · 单批不足 40 件时，如何处理？'),
  ).toBeVisible();
  expect(screen.getByText('查看变更')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '去审阅' }));
  fireEvent.click(screen.getByRole('button', { name: '查看凭证' }));
  expect(open).toHaveBeenCalledOnce();
  expect(locate).toHaveBeenCalledOnce();

  rerender(
    <InlinePatchCard
      {...props}
      receipt={{ save: '已保存', check: '未发现阻塞', pending: 0 }}
    />,
  );
  expect(screen.getByText('已保存')).toBeVisible();
  expect(screen.getByText('静态检查 · 未发现阻塞')).toBeVisible();
  expect(screen.getByText('业务审核 · 0 项待核实')).toBeVisible();
  expect(screen.queryByRole('button', { name: '去审阅' })).toBeNull();
  expect(screen.queryByRole('button', { name: '查看凭证' })).toBeNull();
});
