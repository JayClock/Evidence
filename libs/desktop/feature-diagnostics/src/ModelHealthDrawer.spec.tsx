import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ModelHealthDrawer } from './ModelHealthDrawer';

it('opens with blockers and advisories visible and dispatches their direct actions', () => {
  const onAction = vi.fn();
  const finding = {
    id: 'clock',
    label: '第 2 步缺少演练时间。',
    blocking: true,
    repair: 'example',
    story: { flowId: 'test', sequence: 2, stepId: 'pay' },
  } as const;
  render(
    <ModelHealthDrawer
      open
      onOpenChange={vi.fn()}
      findings={[
        finding,
        { id: 'notice', label: '建议核对经办人。', blocking: false },
      ]}
      busy={false}
      checking={false}
      onOpenLedger={vi.fn()}
      onCheck={vi.fn()}
      onAction={onAction}
      canLocate={({ story }) => !!story}
      canRestore={false}
      onCloseAutoFocus={vi.fn()}
    />,
  );
  const dialog = within(screen.getByRole('dialog', { name: '模型检查' }));
  const blockers = within(dialog.getByRole('region', { name: '阻断交付' }));
  expect(blockers.getByText(finding.label)).toBeInTheDocument();
  expect(dialog.getByRole('region', { name: '建议完善' })).toHaveTextContent(
    '建议核对经办人。',
  );
  fireEvent.click(blockers.getByRole('button', { name: '定位第 2 步' }));
  fireEvent.click(blockers.getByRole('button', { name: '让 AI 补全示例单据' }));
  expect(onAction.mock.calls).toEqual([
    ['locate', finding],
    ['repair', finding],
  ]);
});
