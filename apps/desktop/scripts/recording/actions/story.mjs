import assert from 'node:assert/strict';

export async function waitForStory(d, id, title) {
  assert.match(id, /^[a-z0-9-]+(?:\.[a-z0-9-]+)*$/);
  await d.page.locator('[data-flow-id="' + id + '"]').waitFor();
  // The canvas and title can switch while the CLI is still projecting steps.
  await d.story
    .and(d.page.locator('[aria-busy="false"]'))
    .getByRole('heading', { level: 1, name: title, exact: true })
    .waitFor({ timeout: 60000 });
}

export async function selectStory(d, id, title) {
  const rail = d.page.getByRole('complementary', { name: '业务流' });
  await d.click(rail.getByRole('treeitem', { name: title }));
  await waitForStory(d, id, title);
}

export async function focusStep(d, name) {
  const button = d.story.getByRole('button', { name, exact: true });
  await button.scrollIntoViewIfNeeded();
  // The row contains other controls, so activate its own disclosure by keyboard.
  if ((await button.getAttribute('aria-expanded')) !== 'true')
    await button.press('Enter');
  await d.story
    .getByRole('button', { name, exact: true, expanded: true })
    .waitFor();
}

export async function assertInterrupted(d, expected) {
  const interrupted = d.story.getByRole('region', {
    name: '后续故事中断',
    exact: true,
  });
  await interrupted.scrollIntoViewIfNeeded();
  const items = await interrupted
    .getByRole('list', { name: '中断步骤' })
    .getByRole('listitem')
    .allInnerTexts();
  assert.deepEqual(items, expected);
  return items;
}
