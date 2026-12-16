import assert from 'node:assert/strict';
import { focusStep, selectStory } from '../actions/story.mjs';
import {
  desktopSigner,
  purchaseChecks,
  desktopOrder,
  verifyExport,
} from '../runtime/acceptance.mjs';

async function runOrder(d, chain, target) {
  await chain
    .getByRole('button', { name: '配置联调环境：' + target, exact: true })
    .waitFor();
  const panel = chain.getByRole('tabpanel', { name: '正向联调' });
  await panel.getByText('POST', { exact: true }).waitFor();
  await panel.getByText('/commodity-orders', { exact: true }).waitFor();
  const body = panel.getByRole('tabpanel', { name: 'Body' });
  assert.deepEqual(JSON.parse(await body.innerText()), {
    sku: 'cotton-01',
    quantity: 3,
    unit_price_minor: 1500,
  });
  await d.click(panel.getByTitle('运行当前步骤', { exact: false }));
  await panel.getByText(/^201 · /).waitFor({ timeout: 30000 });
  await panel.getByText('OpenAPI 3.1 · 通过', { exact: true }).waitFor();
  const passed = await panel
    .getByRole('tab', { name: /断言与漂移/ })
    .innerText();
  assert.match(passed, /(?:^|\s)([1-9]\d*)\/\1$/);
  const response = JSON.parse(
    await panel.getByRole('tabpanel', { name: '响应体' }).innerText(),
  );
  assert.equal(response.total_amount_minor, 4500);
  await d.hold(2000);
  return {
    target: [target === '内置 Stub' ? 'Stub' : '真实服务'],
    status: 201,
    total: response.total_amount_minor,
    assertions: passed,
  };
}

async function setTarget(d, chain, old, target) {
  await d.click(
    chain.getByRole('button', { name: '配置联调环境：' + old, exact: true }),
  );
  const dialog = d.page.getByRole('dialog', { name: '联调环境配置' });
  await d.click(dialog.getByRole('radio', { name: '真实后端' }));
  await dialog.getByLabel('基础 URL').fill(target);
  await d.click(dialog.getByRole('button', { name: '保存环境配置' }));
  await chain
    .getByRole('button', { name: '配置联调环境：' + target, exact: true })
    .waitFor();
}

export default {
  id: 'http-acceptance',
  example: 'commodity-rfp',
  desktopSigner,
  async run(d) {
    d.manifest.source = {
      task: 'R2',
      evidence: ['E10', 'E11'],
      snapshot: 'A1',
      story: 'direct-order',
      step: 'sign',
      target: ['Stub', '真实服务'],
      scope: '内置 Stub 与本地采购参考服务',
    };
    await d.check('导出同步', () => verifyExport(d));
    await purchaseChecks(d);
    await selectStory(d, 'direct-order', '直接签约');
    await focusStep(d, '采购方签署《商品订单合同》');
    await d.shot('contract', async () => {
      await d.page.keyboard.press('Shift+D');
      await d.page
        .getByRole('radio', { name: '工程视角', checked: true })
        .waitFor();
      const fields = d.story
        .locator('[data-story-step="1"]')
        .getByRole('region', { name: '工程契约 X 光' });
      await d.check('签约输入与服务端核定', async () => {
        for (const key of [
          'sku',
          'quantity',
          'unit_price_minor',
          'total_amount_minor',
        ]) {
          const group = fields
            .getByRole('group')
            .filter({ has: d.page.getByText(key, { exact: true }) });
          if (key === 'total_amount_minor') {
            await group.getByText('服务端派生', { exact: true }).waitFor();
            await group.getByText('只读', { exact: true }).waitFor();
          } else await group.getByText('调用方入参', { exact: true }).waitFor();
        }
      });
      await fields.scrollIntoViewIfNeeded();
      await d.hold(2000);
    });
    const chain = d.page.getByRole('dialog', { name: '链式联调' });
    await d.shot('stub', async () => {
      await d.click(d.story.getByRole('button', { name: '链式联调' }));
      await d.check('桌面签约 · 内置 Stub', () =>
        runOrder(d, chain, '内置 Stub'),
      );
    });
    let previous;
    await d.shot('sign', async () => {
      await d.check('桌面签约 · 本地参考服务', () =>
        desktopOrder(201, async (target) => {
          await setTarget(d, chain, '内置 Stub', target);
          previous = target;
          return runOrder(d, chain, target);
        }),
      );
    });
    await d.shot('reject-total', async () => {
      await d.check('桌面拒绝提交只读总价 · 本地参考服务', () =>
        desktopOrder(422, async (target) => {
          await setTarget(d, chain, previous, target);
          await d.click(chain.getByRole('tab', { name: /负向用例/ }));
          await d.click(
            chain.getByRole('button', {
              name: '运行：提交只读字段「total_amount_minor」',
            }),
          );
          await chain
            .getByRole('button', {
              name: /提交只读字段「total_amount_minor」 自动派生 通过/,
            })
            .waitFor({ timeout: 30000 });
          await d.hold(2000);
          return { field: 'total_amount_minor' };
        }),
      );
    });
    await d.click(chain.getByRole('button', { name: '关闭', exact: true }));
    await d.shot('delivery', async () => {
      await d.click(
        d.page
          .getByRole('banner', { name: '工作台顶栏' })
          .getByRole('button', { name: /^交付就绪/ }),
      );
      const sheet = d.page.getByRole('dialog', { name: '交付', exact: true });
      await d.click(sheet.getByRole('tab', { name: 'Bruno 黑盒验收' }));
      await d.click(sheet.getByRole('tab', { name: /^异常校验/ }));
      await sheet
        .getByRole('region', { name: '自动派生校验清单' })
        .scrollIntoViewIfNeeded();
      await d.hold(2000);
    });
  },
};
