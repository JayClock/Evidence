import assert from 'node:assert/strict';

async function checkSettings(page, workspace, width, height) {
  await page.getByRole('button', { name: '打开设置' }).click();
  const dialog = page.getByRole('dialog', { name: '设置' });
  const tabs = dialog.getByRole('tablist', { name: '设置分类' });
  await tabs
    .getByRole('tab', {
      name: workspace ? '交付与契约' : 'AI 模型服务',
      selected: true,
    })
    .waitFor();
  assert.equal(await tabs.getByRole('tab').count(), workspace ? 5 : 3);
  const rect = await dialog.boundingBox();
  assert.equal(rect.width, Math.min(960, width - 32));
  assert.equal(rect.height, Math.min(680, height - 32));
  if (workspace) await tabs.getByRole('tab', { name: 'AI 模型服务' }).click();
  await dialog.getByRole('button', { name: '刷新配置' }).waitFor();
  await dialog
    .getByRole('button', { name: '预览 config.json' })
    .waitFor({ state: workspace ? 'visible' : 'detached' });
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
}

export async function checkDraft(dashboard, context) {
  await dashboard.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [
    [900, 600],
    [1024, 680],
  ]) {
    await dashboard.setViewportSize({ width, height });
    await checkSettings(dashboard, false, width, height);
  }
  // Keep the isolated dashboard alive for the template smoke below.
  const preference = { name: '打开工作台后关闭首页' };
  await dashboard.getByRole('button', { ...preference, pressed: true }).click();
  const keepOpen = dashboard.getByRole('button', {
    ...preference,
    pressed: false,
  });
  await keepOpen.waitFor();
  const open = dashboard.getByRole('button', { name: '打开草稿' });
  await open.waitFor();
  assert(await open.isDisabled());
  await dashboard.getByRole('button', { name: '软件采购开通' }).click();
  const original = await dashboard
    .getByRole('textbox', { name: '业务原文' })
    .inputValue();
  assert(original.length > 0);
  const [draft] = await Promise.all([
    context.waitForEvent('page'),
    open.click(),
  ]);
  await draft.getByRole('button', { name: '保存到本地项目…' }).waitFor();
  await draft.getByText('暂无业务流', { exact: true }).waitFor();
  await draft.waitForFunction(
    (text) => document.querySelector('[data-canvas-composer]')?.value === text,
    original,
  );
  await draft.close();
  await keepOpen.click();
  await dashboard
    .getByRole('button', { ...preference, pressed: true })
    .waitFor();
}

export async function checkBreakpoints(editor) {
  await editor.emulateMedia({ reducedMotion: 'reduce' });
  const panes = ['#flow-navigator', '#workbench-story', '#workbench-canvas'];
  const bounds = () =>
    Promise.all(panes.map((id) => editor.locator(id).boundingBox()));
  const sheet = editor.locator('[data-workbench-delivery]');
  for (const [width, height] of [
    [1440, 900],
    [1180, 760],
    [1279, 760],
    [1280, 760],
  ]) {
    await editor.setViewportSize({ width, height });
    const before = await bounds();
    assert.deepEqual(
      before.map((r) => r.width),
      [264, width - 724, 460],
    );
    for (const checked of [true, false]) {
      await editor.keyboard.press('Shift+D');
      await editor.getByRole('radio', { name: '工程视角', checked }).waitFor();
      assert.deepEqual(await bounds(), before);
    }
    await editor.keyboard.press('ControlOrMeta+E');
    await sheet.waitFor();
    const box = await sheet.boundingBox();
    assert.equal(box.y, 44);
    assert(
      Math.abs(
        box.width - Math.min(width * (width < 1280 ? 0.94 : 0.84), 1180),
      ) < 0.1,
      JSON.stringify(box),
    );
    await editor.keyboard.press('Escape');
    await sheet.waitFor({ state: 'detached' });
    await editor.waitForFunction(
      () =>
        document.activeElement?.closest('[data-region="canvas-stage"]') != null,
    );
    if (width === 1180 || width === 1440) {
      const ledger = editor.locator('[data-workbench-ledger]');
      await editor.keyboard.press('ControlOrMeta+1');
      await ledger.waitFor();
      const rect = await ledger.boundingBox();
      assert(Math.abs(rect.width - Math.min(width * 0.94, 1120)) < 0.1);
      assert.equal(rect.height, Math.min(height * 0.8, 720));
      await editor.keyboard.press('Escape');
      await ledger.waitFor({ state: 'detached' });
      await checkSettings(editor, true, width, height);
    }
  }
  await editor.keyboard.press('Shift+D');
  const chain = editor.locator('[data-workbench-chain-debug]');
  for (const width of [1360, 1359]) {
    await editor.setViewportSize({ width, height: 760 });
    await editor.getByRole('button', { name: '链式联调', exact: true }).click();
    await chain.waitFor();
    const rect = await chain.boundingBox();
    assert.equal(rect.y, 44);
    assert.equal(rect.width, 760);
    const expectedRail = width === 1359 ? 0 : 264;
    await editor.waitForFunction(
      (w) =>
        document.querySelector('#flow-navigator').getBoundingClientRect()
          .width === w,
      expectedRail,
    );
    await editor.keyboard.press('Escape');
    await chain.waitFor({ state: 'detached' });
    assert.equal((await bounds())[0].width, expectedRail);
  }
  await editor.getByRole('button', { name: '展开流程导航' }).click();
  await editor.getByRole('button', { name: '收起流程导航' }).waitFor();
}
