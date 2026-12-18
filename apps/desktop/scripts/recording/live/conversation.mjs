import { button } from './settings.mjs';

export async function finishTurn(page, { signal }) {
  const region = page.getByRole('region', { name: 'AI 指令', exact: true });
  const thread = region.getByRole('region', {
    name: '画布 AI 对话',
    exact: true,
  });
  const busy = thread.getByText('思考中…', { exact: true });
  await thread
    .locator('[data-role="assistant"]')
    .last()
    .waitFor({ timeout: 60000 });
  await busy.waitFor({ state: 'hidden', timeout: 300000 });
  await button(region, '发送').waitFor({ timeout: 300000 });
  signal.throwIfAborted();
  if (await button(region, '展开对话').isVisible())
    await button(region, '展开对话').click();
  await thread.waitFor();
  return thread;
}

export async function ask(page, prompt, { signal }) {
  const region = page.getByRole('region', { name: 'AI 指令', exact: true });
  await region.getByRole('textbox', { name: '业务场景' }).fill(prompt);
  signal.throwIfAborted();
  await button(region, '发送').click();
  return finishTurn(page, { signal });
}
