import { fireEvent, screen, within } from '@testing-library/react';
import {
  installDesktopApi,
  projectSummary,
} from '@evidence-poc/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import type {
  ModelPatchRequest,
  OperatorCommand,
} from '@evidence-poc/evidence-model-core';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';

export const commandPatch = (
  document: DomainModelDocument,
  command: OperatorCommand,
  rationale: string = command.operator,
): ModelPatchRequest => ({
  operator: command.operator,
  rationale,
  command,
  patches: [{ op: 'test', path: '', value: document }],
});

export const readyProject = (document = createDesktopFixture()) =>
  installDesktopApi({
    openResult: {
      success: true,
      project: projectSummary({ name: '桌面端夹具（Desktop Fixture）' }),
      document,
      issues: [],
    },
  });

export const readyCanvas = () =>
  screen.findByRole('group', { name: '画布工具' });

export const selectCanvasFlow = async (name = /采购履约流/) => {
  if (!screen.queryByRole('complementary', { name: '业务流' }))
    fireEvent.click(screen.getByRole('button', { name: '业务流' }));
  const drawer = within(screen.getByRole('complementary', { name: '业务流' }));
  const row = await drawer.findByRole('treeitem', { name });
  if (row.getAttribute('aria-selected') !== 'true') fireEvent.click(row);
  return drawer;
};
export const startCanvasSimulation = async () => {
  fireEvent.click(screen.getByRole('button', { name: '打开快速命令' }));
  fireEvent.click(await screen.findByRole('option', { name: /播放业务流/ }));
};
