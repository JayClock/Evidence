import assert from 'node:assert/strict';
import {
  paymentProfiles,
  withPaymentServer,
} from '../../../../../libs/evidence-acceptance/tests/support/paymentServer.mjs';
import { focusStep, selectStory } from '../actions/story.mjs';
import {
  configurePayment,
  observedConfirmation,
  paymentChecks,
} from '../runtime/acceptance.mjs';

const cues = [
  {
    id: 'contract',
    seconds: 18,
    zh: [
      '付款确认金额如何得出？',
      '工程视角标明总额的规则来源。',
      '调用方只能读取计算结果。',
    ],
    en: [
      'How is the confirmed amount calculated?',
      'The engineering view shows its rule.',
      'The caller can read the calculated total.',
    ],
  },
  {
    id: 'stub',
    seconds: 18,
    zh: [
      '先用内置 Stub 运行到付款确认。',
      '数量 10，单价 50，总额应为 500。',
      'Stub 返回 201，OpenAPI 与金额断言均通过。',
    ],
    en: [
      'Run through confirmation in the built-in stub.',
      'Ten units at 50 each total 500.',
      'The stub returns 201 and passes both checks.',
    ],
  },
  {
    id: 'confirm',
    seconds: 18,
    zh: [
      '切换到本地付款服务。',
      '通过 HTTP 签约、请求付款并确认。',
      '服务返回 201，确认总额为 500。',
    ],
    en: [
      'Switch to the local payment service.',
      'Sign, request payment and confirm over HTTP.',
      'The service returns 201 with a total of 500.',
    ],
  },
  {
    id: 'reject-total',
    seconds: 18,
    zh: [
      '尝试提交只读总额。',
      '服务返回 422，拒绝写入。',
      '错误指针定位到 /total_amount。',
    ],
    en: [
      'Try submitting the read-only amount.',
      'The service rejects it with status 422.',
      'The error points to /total_amount.',
    ],
  },
  {
    id: 'delivery',
    seconds: 18,
    zh: [
      '打开交付中心的 Bruno 黑盒验收。',
      '查看付款确认接口的自动派生校验。',
      'CLI 也独立验证了确认和拒绝。',
    ],
    en: [
      'Open the Bruno tests in the delivery panel.',
      'Find the generated check for confirmation.',
      'The CLI independently checked both outcomes.',
    ],
  },
];

const totalCase = '提交只读字段「total_amount」';
const confirmationStep = /出具《货款支付确认》/;

async function inspectConfirmation(d, chain, target) {
  await chain
    .getByRole('button', { name: '配置联调环境：' + target, exact: true })
    .waitFor();
  const panel = chain.getByRole('tabpanel', { name: '正向联调' });
  await panel
    .getByLabel('请求 URL', { exact: true })
    .filter({ hasText: /\/confirmation$/ })
    .waitFor();
  await d.click(panel.getByTitle('运行当前步骤', { exact: true }));
  await panel.getByText(/^201 · /).waitFor({ timeout: 30000 });
  await panel.getByText('OpenAPI 3.1 · 通过', { exact: true }).waitFor();
  const passed = await panel
    .getByRole('tab', { name: /断言与漂移/ })
    .innerText();
  assert.match(passed, /(?:^|\s)([1-9]\d*)\/\1$/);
  const response = JSON.parse(
    await panel.getByLabel('响应体 JSON', { exact: true }).innerText(),
  );
  assert.equal(response.total_amount, 500);
  await d.hold(4200);
  await d.click(panel.getByRole('tab', { name: /断言与漂移/ }));
  await panel
    .getByRole('list', { name: '断言结果' })
    .getByText(/total_amount.*预期 500，实际 500/)
    .scrollIntoViewIfNeeded();
  return { status: 201, total: response.total_amount, assertions: passed };
}

async function inspectRejection(d, chain) {
  await d.click(chain.getByRole('tab', { name: /负向用例/ }));
  const row = chain.getByRole('listitem').filter({
    has: d.page.getByTitle(totalCase, { exact: true }),
  });
  await d.click(
    row.getByRole('button', { name: '运行：' + totalCase, exact: true }),
  );
  const passed = row.getByRole('button', {
    name: /提交只读字段「total_amount」 自动派生 通过/,
  });
  await passed.waitFor({ timeout: 30000 });
  await d.click(passed);
  await row.getByText(/^422 · /).waitFor();
  const body = row.getByLabel('响应体 JSON', { exact: true });
  await body.scrollIntoViewIfNeeded();
  const { code, errors, status } = JSON.parse(await body.innerText());
  assert.equal(status, 422);
  assert.equal(code, 'input.forbiddenField');
  assert.equal(errors[0].pointer, '/total_amount');
  await d.hold(4600);
  await d.click(row.getByRole('tab', { name: /断言与漂移/ }));
  await row
    .getByRole('list', { name: '断言结果' })
    .getByText(/预期 \/total_amount，实际 \/total_amount/)
    .scrollIntoViewIfNeeded();
  return { status, code, pointer: errors[0].pointer };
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

async function runBackend(d, chain, cue, previous, expectedStatus, inspect) {
  const responses = [];
  return withPaymentServer(
    'none',
    async (endpoint) => {
      await setTarget(d, chain, previous, endpoint);
      let result;
      await d.take(cue, async () => {
        result = await inspect(endpoint);
      });
      observedConfirmation(responses, expectedStatus);
      return { ...result, target: ['真实服务'], endpoint };
    },
    {
      strictAuth: true,
      change(call, status) {
        responses.push({ ...call, status });
      },
    },
  );
}

export default {
  id: 'http-acceptance',
  fixture: 'procurement',
  configure: configurePayment,
  desktopSigner: paymentProfiles,
  cues,
  async run(d) {
    d.manifest.source = {
      task: 'R2',
      evidence: ['E10', 'E11'],
      fixture: 'procurement',
      story: 'payment',
      step: 'confirmed',
      target: ['Stub', '真实服务'],
    };
    await paymentChecks(d);
    await selectStory(d, 'payment', 'payment');
    await focusStep(d, confirmationStep);
    await d.take(cues[0], async () => {
      await d.click(d.page.getByRole('radio', { name: '工程视角' }));
      const fields = d.story
        .locator('[aria-current="step"]')
        .getByRole('region', { name: '工程契约 X 光' });
      await d.check('付款总额来源', async () => {
        const row = fields
          .getByRole('row')
          .filter({ has: d.page.getByText('total_amount', { exact: true }) });
        await row.scrollIntoViewIfNeeded();
        await row.getByText('规则计算', { exact: true }).waitFor();
        await d.click(
          row.getByRole('button', { name: 'total_amount', exact: true }),
        );
        await fields.getByText('只读', { exact: true }).waitFor();
      });
    });
    const chain = d.page.getByRole('dialog', { name: '链式联调' });
    await d.take(cues[1], async () => {
      await d.click(d.story.getByRole('button', { name: '联调此步' }));
      await d.check('桌面付款确认 · 内置 Stub', () =>
        inspectConfirmation(d, chain, '内置 Stub'),
      );
    });
    await d.click(chain.getByRole('tab', { name: '响应体', exact: true }));
    let previous;
    await d.check('桌面付款确认 · 本地服务', () =>
      runBackend(d, chain, cues[2], '内置 Stub', 201, (target) => {
        previous = target;
        return inspectConfirmation(d, chain, target);
      }),
    );
    await d.check('桌面拒绝写入总额 · 本地服务', () =>
      runBackend(d, chain, cues[3], previous, 422, () =>
        inspectRejection(d, chain),
      ),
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
      await d.click(sheet.getByText('流程与接口详情', { exact: true }));
      await d.click(sheet.getByRole('tab', { name: /^异常校验/ }));
      const operations = sheet.getByRole('navigation', {
        name: '含自动派生校验的接口',
      });
      const operation = operations.getByRole('button').filter({
        hasText: /POST \/payment-requests\/\{[^}]+\}\/confirmation/,
      });
      await d.click(operation);
      const checks = sheet.getByRole('region', { name: '自动派生校验清单' });
      const selected = checks.getByRole('button', {
        name: new RegExp(totalCase),
      });
      await d.click(selected);
      await checks
        .getByRole('button', { name: new RegExp(totalCase), pressed: true })
        .waitFor();
    });
  },
};
