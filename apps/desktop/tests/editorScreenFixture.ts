import { synthesizeReadStories } from '@evidence/api/delivery';
import { fireEvent, screen, within } from '@testing-library/react';
import {
  installDesktopApi,
  projectSummary,
} from '@evidence/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { createDesktopStoryFixture } from '@evidence/desktop-testing/story';
export { commandPatch } from '@evidence/desktop-testing/desktopApi';

export const readyProject = (document = createDesktopFixture()) =>
  installDesktopApi({
    openResult: {
      success: true,
      project: projectSummary({ name: '桌面端夹具（Desktop Fixture）' }),
      document,
      issues: [],
    },
  });

export const createReadyChainStoryFixture = () => {
  const document = createDesktopStoryFixture();
  const story = document.stories[0]!;
  const [contract, request] = story.steps;
  request!.values.expired_at = '2026-11-12T08:00:00Z';
  request!.pathParameters = {
    contractId: { stepRef: `${story.id}#${contract!.id}`, jsonpath: '$.id' },
  };
  document.readStories = synthesizeReadStories(document);
  return document;
};

export const readyCanvas = () =>
  screen.findByRole('group', { name: '画布工具' });

export const selectWorkbenchTab = (
  name:
    | '契约 & CEL'
    | '链式联调'
    | '健康 & 台账'
    | 'OpenAPI 3.1 契约'
    | 'Bruno 黑盒验收',
) => {
  if (!screen.queryByRole('tab', { name })) {
    if (name === '链式联调')
      fireEvent.click(screen.getByRole('button', { name }));
    else if (name === '健康 & 台账' || name === '契约 & CEL')
      fireEvent.click(screen.getByRole('button', { name: '工程检查' }));
  }
  fireEvent.mouseDown(screen.getByRole('tab', { name }), { button: 0 });
};

export const closeWorkbenchDialog = (
  name: '交付' | '实体总台账' | '模型检查',
) =>
  fireEvent.click(
    within(screen.getByRole('dialog', { name })).getByRole('button', {
      name: '关闭',
    }),
  );

export const selectCanvasFlow = async (name = /采购履约流/) => {
  if (!screen.queryByRole('complementary', { name: '业务流' }))
    fireEvent.click(screen.getByRole('button', { name: '展开流程导航' }));
  const drawer = within(screen.getByRole('complementary', { name: '业务流' }));
  const row = await drawer.findByRole('treeitem', { name });
  if (row.getAttribute('aria-selected') !== 'true') fireEvent.click(row);
  const summary = drawer.queryByText('流程步骤');
  if (summary && !summary.closest('details')?.open) {
    const details = summary.closest('details');
    if (details) details.open = true;
  }
  return drawer;
};
export const startCanvasSimulation = async () => {
  fireEvent.click(screen.getByRole('button', { name: '打开快速命令' }));
  fireEvent.click(await screen.findByRole('option', { name: /打开主流程/ }));
};
