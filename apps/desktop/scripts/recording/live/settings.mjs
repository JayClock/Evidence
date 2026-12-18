export const model = 'auto/gpt-6.2-sol';
export const endpoint = 'http://127.0.0.1:3425/v1';
export const button = (page, name) =>
  page.getByRole('button', { name, exact: true });

// Only called with a fresh withDesktop profile. The built-in loopback provider
// requires no user credentials. Do not run a billed connection test.
export async function configure(dashboard) {
  await button(dashboard, '立即配置').click();
  const dialog = dashboard.getByRole('dialog', { name: '设置', exact: true });
  await button(dialog, '添加自定义端点').click();
  await dialog.getByLabel('提供商 ID').fill('magpie');
  await dialog.getByRole('textbox', { name: '显示名称' }).fill('Magpie');
  await dialog.getByLabel('API 端点 URL').fill(endpoint);
  await dialog.getByLabel('API 格式').click();
  await dashboard
    .getByRole('option', { name: 'openai-responses', exact: true })
    .click();
  await dialog.getByLabel('模型 ID（逗号分隔）').fill(model);
  await button(dialog, '保存端点').click();
  await dialog.getByRole('option', { name: model }).click();
  await button(dialog, '保存并应用').click();
  await dialog.getByText('已应用默认模型。', { exact: true }).waitFor();
  await dialog.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
}
