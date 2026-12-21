import { synthesizeReadStories } from '@evidence/api/delivery';
import { fireEvent, screen, within } from '@testing-library/react';
import {
  installDesktopApi,
  projectSummary,
} from '@evidence/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { createDesktopStoryFixture } from '@evidence/desktop-testing/story';
export { commandPatch } from '@evidence/desktop-testing/desktopApi';

export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((next) => {
    resolve = next;
  });
  return { promise, resolve };
}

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
  name: 'OpenAPI 3.1 契约' | 'Bruno 黑盒验收',
) => {
  fireEvent.mouseDown(screen.getByRole('tab', { name }), { button: 0 });
};

export async function selectStoryTool(name: string) {
  const trigger = await screen.findByRole('button', { name: '故事工具' });
  fireEvent.keyDown(trigger, { key: 'Enter' });
  const menu = await screen.findByRole('menu');
  fireEvent.click(within(menu).getByRole('menuitem', { name }));
}

export const openChainWorkbench = async () => {
  if (!screen.queryByRole('dialog', { name: '链式联调' })) {
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    const commands = await screen.findByRole('dialog', { name: '快速命令' });
    fireEvent.click(
      within(commands).getByRole('option', { name: /打开链式联调/ }),
    );
  }
  return within(await screen.findByRole('dialog', { name: '链式联调' }));
};

export const findGlossary = () =>
  screen.findByRole('dialog', { name: '业务概念词典' });

export const openGlossaryList = async () => {
  const glossary = within(await findGlossary());
  fireEvent.click(glossary.getByRole('radio', { name: '列表' }));
  await glossary.findByRole('table', { name: '业务对象列表' });
  return glossary;
};

export const closeWorkbenchDialog = (name: '交付中心' | '业务概念词典') =>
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
  return drawer;
};
