import assert from 'node:assert/strict';
import { focusStep, selectStory } from '../actions/story.mjs';
import {
  desktopSigner,
  purchaseChecks,
  desktopOrder,
  verifyExport,
} from '../runtime/acceptance.mjs';

const cues = [
  {
    id: 'contract',
    seconds: 18,
    zh: [
      '采购方能自己填写订单总价吗？',
      '切到工程视角，核对商品、数量和单价。',
      '总价由服务端计算，调用方只能读取。',
    ],
    en: [
      'Can a buyer set the order total?',
      'Check the SKU, quantity and unit price\nin the engineering view.',
      'The server calculates the total.\nIt is read-only for the caller.',
    ],
  },
  {
    id: 'stub',
    seconds: 18,
    zh: [
      '先用内置 Stub 试跑签约。',
      '买 3 件，每件 1500 分，总价应为 4500 分。',
      'Stub 返回 201，OpenAPI 校验和断言均通过。',
    ],
    en: [
      'First, try the built-in stub.',
      'Three items at ¥15 each\nshould cost ¥45.',
      'The stub returns 201.\nOpenAPI and the assertions pass.',
    ],
  },
  {
    id: 'sign',
    seconds: 18,
    zh: [
      '切换到本地采购参考服务。',
      '按同一组参数发出真实 HTTP 请求。',
      '服务返回 201，总价与预期一致，都是 4500 分。',
    ],
    en: [
      'Switch to the local reference service.',
      'Send the same order over HTTP.',
      'The service returns 201.\nThe total matches the expected ¥45.',
    ],
  },
  {
    id: 'reject-total',
    seconds: 18,
    zh: [
      '再试一次，这次提交只读总价。',
      '服务返回 422，拒绝写入。',
      '错误指针指向 /total_amount_minor。\n拒绝符合预期，用例通过。',
    ],
    en: [
      'Now submit the read-only total.',
      'The service rejects the request\nwith status 422.',
      'The error points to /total_amount_minor.\nThis is the expected rejection.',
    ],
  },
  {
    id: 'delivery',
    seconds: 18,
    zh: [
      '在交付中心打开 Bruno 黑盒验收。',
      '找到签约接口的自动派生校验。',
      '清单列出只读字段用例。\n另用 CLI 复核了签约和拒收两条流程。',
    ],
    en: [
      'Open the Bruno black-box tests\nin the delivery panel.',
      'Find the generated checks\nfor the signing endpoint.',
      'The list includes the read-only case.\nA separate CLI run checked both flows.',
    ],
  },
];

const totalCase = '提交只读字段「total_amount_minor」';

async function runOrder(d, chain, target) {
  await chain
    .getByRole('button', { name: '配置联调环境：' + target, exact: true })
    .waitFor();
  const panel = chain.getByRole('tabpanel', { name: '正向联调' });
  await panel.getByText('POST', { exact: true }).waitFor();
  await panel.getByText('/commodity-orders', { exact: true }).waitFor();
  const body = panel.getByLabel('请求体 JSON', { exact: true });
  assert.deepEqual(JSON.parse(await body.innerText()), {
    sku: 'cotton-01',
    quantity: 3,
    unit_price_minor: 1500,
  });
  await d.hold(5400);
  await d.click(panel.getByTitle('运行当前步骤', { exact: false }));
  await panel.getByText(/^201 · /).waitFor({ timeout: 30000 });
  await panel.getByText('OpenAPI 3.1 · 通过', { exact: true }).waitFor();
  const passed = await panel
    .getByRole('tab', { name: /断言与漂移/ })
    .innerText();
  assert.match(passed, /(?:^|\s)([1-9]\d*)\/\1$/);
  const response = JSON.parse(
    await panel.getByLabel('响应体 JSON', { exact: true }).innerText(),
  );
  assert.equal(response.total_amount_minor, 4500);
  await d.hold(4800);
  await d.click(panel.getByRole('tab', { name: /断言与漂移/ }));
  await panel
    .getByRole('list', { name: '断言结果' })
    .getByText(/total_amount_minor.*预期 4500，实际 4500/)
    .scrollIntoViewIfNeeded();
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
  cues,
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
    await d.take(cues[0], async () => {
      await d.hold(3800);
      await d.click(d.page.getByRole('radio', { name: '工程视角' }));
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
            .getByRole('row')
            .filter({ has: d.page.getByText(key, { exact: true }) });
          await group.scrollIntoViewIfNeeded();
          if (key === 'total_amount_minor') {
            await group.getByText('规则计算', { exact: true }).waitFor();
            await d.click(
              group.getByRole('button', { name: '订单总价', exact: true }),
            );
            await fields.getByText('只读', { exact: true }).waitFor();
          } else {
            await group.getByText('请求传入', { exact: true }).waitFor();
            await d.hold(2200);
          }
        }
      });
    });
    const chain = d.page.getByRole('dialog', { name: '链式联调' });
    await d.take(cues[1], async () => {
      await d.click(d.story.getByRole('button', { name: '联调此步' }));
      await d.check('桌面签约 · 内置 Stub', () =>
        runOrder(d, chain, '内置 Stub'),
      );
    });
    // Configure each fresh ledger between takes. The URL is not part of the footage.
    await d.click(chain.getByRole('tab', { name: '响应体', exact: true }));
    let previous;
    await d.check('桌面签约 · 本地参考服务', () =>
      desktopOrder(201, async (target) => {
        await setTarget(d, chain, '内置 Stub', target);
        previous = target;
        let order;
        await d.take(cues[2], async () => {
          order = await runOrder(d, chain, target);
        });
        return order;
      }),
    );
    await d.check('桌面拒绝提交只读总价 · 本地参考服务', () =>
      desktopOrder(422, async (target) => {
        await setTarget(d, chain, previous, target);
        let rejection;
        await d.take(cues[3], async () => {
          await d.click(chain.getByRole('tab', { name: /负向用例/ }));
          const row = chain
            .getByRole('listitem')
            .filter({ has: d.page.getByTitle(totalCase, { exact: true }) });
          const run = row.getByRole('button', {
            name: '运行：' + totalCase,
            exact: true,
          });
          await run.scrollIntoViewIfNeeded();
          await d.hold(4000);
          await d.click(run);
          const passed = row.getByRole('button', {
            name: /提交只读字段「total_amount_minor」 自动派生 通过/,
          });
          await passed.waitFor({ timeout: 30000 });
          await d.click(passed);
          await row.getByText(/^422 · /).waitFor();
          const body = row.getByLabel('响应体 JSON', { exact: true });
          await body.scrollIntoViewIfNeeded();
          const { code, errors, status } = JSON.parse(await body.innerText());
          const pointer = errors[0].pointer;
          assert.equal(status, 422);
          assert.equal(code, 'input.forbiddenField');
          assert.equal(pointer, '/total_amount_minor');
          rejection = { field: 'total_amount_minor', code, pointer };
          await d.hold(5200);
          await d.click(row.getByRole('tab', { name: /断言与漂移/ }));
          await row
            .getByRole('list', { name: '断言结果' })
            .getByText(/预期 \/total_amount_minor，实际 \/total_amount_minor/)
            .scrollIntoViewIfNeeded();
        });
        return rejection;
      }),
    );
    await d.click(chain.getByRole('button', { name: '关闭', exact: true }));
    await d.take(cues[4], async () => {
      await d.click(
        d.page
          .getByRole('banner', { name: '工作台顶栏' })
          .getByRole('button', { name: /^交付就绪/ }),
      );
      const sheet = d.page.getByRole('dialog', {
        name: '交付中心',
        exact: true,
      });
      await d.click(sheet.getByRole('tab', { name: 'Bruno 黑盒验收' }));
      await d.hold(3800);
      await d.click(sheet.getByText('流程与接口详情', { exact: true }));
      await d.click(sheet.getByRole('tab', { name: /^异常校验/ }));
      await sheet
        .getByRole('region', { name: '自动派生校验清单' })
        .scrollIntoViewIfNeeded();
      await d.hold(2000);
      await d.click(
        sheet
          .getByRole('navigation', { name: '含自动派生校验的接口' })
          .getByRole('button')
          .filter({
            has: d.page.getByText('POST /commodity-orders', { exact: true }),
          }),
      );
      await d.hold(2400);
      const checks = sheet.getByRole('region', { name: '自动派生校验清单' });
      await d.click(
        checks.getByRole('button', { name: new RegExp(totalCase) }),
      );
      await checks
        .getByRole('button', { name: new RegExp(totalCase), pressed: true })
        .waitFor();
    });
  },
};
