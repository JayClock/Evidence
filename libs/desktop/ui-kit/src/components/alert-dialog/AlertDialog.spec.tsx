import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogAction,
} from './AlertDialog';

it('focuses the safe choice and returns focus on Escape without confirming', async () => {
  const confirm = vi.fn();
  render(
    <AlertDialog>
      <AlertDialogTrigger>重载</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>放弃编辑？</AlertDialogTitle>
        <AlertDialogDescription>读取磁盘模型</AlertDialogDescription>
        <AlertDialogCancel>取消</AlertDialogCancel>
        <AlertDialogAction onClick={confirm}>确认</AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>,
  );
  const trigger = screen.getByRole('button', { name: '重载' });
  fireEvent.click(trigger);
  expect(
    screen.getByRole('alertdialog', { name: '放弃编辑？' }),
  ).toHaveAccessibleDescription('读取磁盘模型');
  const cancel = screen.getByRole('button', { name: '取消' });
  expect(cancel).toHaveFocus();
  fireEvent.keyDown(cancel, { key: 'Escape' });
  await vi.waitFor(() => expect(trigger).toHaveFocus());
  expect(confirm).not.toHaveBeenCalled();
});
