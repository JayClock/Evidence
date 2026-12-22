import assert from 'node:assert/strict';
import { assertInterrupted, focusStep } from '../actions/story.mjs';
import {
  checkDeadlineExport,
  selectJourney,
} from '../actions/subscription.mjs';
import { verifyExport } from '../runtime/acceptance.mjs';
import { openEditor } from '../runtime/desktop.mjs';
import { copyDemoWorkspace, treeDigest } from '../runtime/workspace.mjs';
import { button } from './settings.mjs';
import path from 'node:path';

export async function subscription({
  dashboard,
  temp,
  manifest,
  evidence,
  input,
  signal,
}) {
  const workspace = await copyDemoWorkspace(temp, input);
  await verifyExport({ workspace, signal });
  manifest.before = await treeDigest(path.join(workspace, '.evidence/model'));
  const page = await openEditor(dashboard, workspace);
  return focusSubscription({
    page,
    workspace,
    manifest,
    evidence,
    late: manifest.scene === 'late-confirmation',
  });
}

export async function focusSubscription({
  page,
  workspace,
  manifest,
  evidence,
  late,
}) {
  const story = page.getByRole('region', { name: '业务故事', exact: true });
  const d = {
    page,
    story,
    workspace,
    click: (locator) => locator.click(),
    async check(name, fn) {
      const actual = await fn();
      manifest.assertions.push({ name, actual });
    },
  };
  await selectJourney(d, 'journey-subscribe-third-party', '第三方代付订阅', {
    'subscribe-core#paid-1': [
      'subscribe-core#bill-1',
      'subscribe-core/@payment-proof-slot/third-party-pay#transfer',
    ],
  });
  // With AI configured the field review button displays the value, while
  // the provenance button is a separate action.
  async function verifyDocument(title, state, fields) {
    await d.check(title, async () => {
      await focusStep(d, title);
      const sheet = story
        .locator('[aria-current="step"]')
        .getByRole('article', { name: '业务单据' });
      await sheet.getByText(state, { exact: true }).waitFor();
      const expand = button(sheet, '展开核对');
      if (await expand.isVisible()) await expand.click();
      for (const [label, value] of Object.entries(fields))
        assert.equal(
          await button(sheet, label + ' ' + value).innerText(),
          value,
        );
      return { state, fields };
    });
  }
  await verifyDocument('内容提供方发出《订阅款申请》', '已发出', {
    应付订阅款: '¥39.00',
    发起时间: '2026年8月10日 09:00 UTC',
    截止时间: '2026年8月11日 09:00 UTC',
  });
  if (late) {
    await checkDeadlineExport(d);
    await button(story, '如果违约或超时').click();
    const trigger = button(story, '超时后才支付专栏订阅款');
    await trigger
      .getByText('订阅方在 2026年8月11日 09:00 之后才提交《订阅款到账确认》', {
        exact: true,
      })
      .waitFor();
    await trigger.click();
    await d.check('subscribe-core#bill-1 · late_confirmation', () =>
      assertInterrupted(d, [
        '第 3 步 · 代付委托书',
        '第 8 步 · 订阅款到账确认',
        '第 9 步 · 专栏开通申请',
        '第 10 步 · 阅读权限开通回执',
      ]),
    );
  }
  await page.screenshot({
    path: path.join(evidence, late ? 'late-focus.png' : 'focus.png'),
  });
  async function restore() {
    if (!late) return;
    if (await button(page, '收起对话').isVisible())
      await button(page, '收起对话').click();
    await button(story, '恢复正常流').click();
    await story
      .getByRole('region', { name: '后续故事中断' })
      .waitFor({ state: 'detached' });
    await verifyDocument('订阅方登记《订阅款到账确认》', '已登记', {
      到账金额: '¥39.00',
      确认时间: '2026年8月10日 10:15 UTC',
    });
    await page.screenshot({ path: path.join(evidence, 'restored.png') });
  }
  return { page, workspace, restore };
}
