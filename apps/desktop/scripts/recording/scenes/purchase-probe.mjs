import assert from 'node:assert/strict';
import {
  assertInterrupted,
  focusStep,
  selectStory,
} from '../actions/story.mjs';

async function deliveredQuantity(d) {
  await selectStory(d, 'direct-order', '直接签约');
  await focusStep(d, '供货方出具《商品交付回执》');
  await d.story
    .getByRole('heading', { name: '《商品交付回执》 · direct-order-deliver' })
    .waitFor();
  const quantity = await d.story
    .getByRole('button', { name: '查看实际交付件数的数值来源' })
    .getByText('3', { exact: true })
    .innerText();
  assert.equal(quantity, '3');
  return quantity;
}

export default {
  id: 'purchase-probe',
  example: 'commodity-rfp',
  async run(d) {
    d.manifest.source = {
      task: 'R0/R1',
      snapshot: 'A1',
      story: 'direct-order',
      step: 'ship',
      target: ['本地推演'],
    };
    await d.check('交付回执原始件数', () => deliveredQuantity(d));
    await focusStep(d, '采购方提交《商品交付申请》');
    await d.story
      .getByRole('heading', { name: '《商品交付申请》 · direct-order-ship' })
      .waitFor();
    await d.click(
      d.story.getByRole('button', { name: '如果这一步出现违约或超时？' }),
    );
    const name = '「实际交付件数」不足';
    const card = d.story.getByRole('button', { name, exact: true });
    await d.check('少交假设', async () => {
      await card.scrollIntoViewIfNeeded();
      const description = await card.evaluate(
        (el) =>
          document.getElementById(el.getAttribute('aria-describedby'))
            ?.innerText,
      );
      assert.match(description, /只有 2，少于约定的 3/);
      return description;
    });
    await card.evaluate((el) =>
      el.scrollIntoView({ block: 'center', behavior: 'instant' }),
    );
    await d.story.getByRole('heading', { level: 1, name: '直接签约' }).hover();
    await d.hold(800);
    await d.shot(
      'short-delivery',
      async () => {
        await d.hold(3000);
        await d.click(card);
        await d.check('中断的后续步骤', async () => {
          await d.story.getByRole('button', { name, pressed: true }).waitFor();
          return assertInterrupted(d, [
            '第 5 步 · 商品交付回执',
            '第 6 步 · 发票开具申请',
            '第 7 步 · 发票开具确认',
          ]);
        });
        await d.story
          .getByRole('heading', { level: 1, name: '直接签约' })
          .hover();
        await d.hold(2800);
      },
      10000,
    );
    await d.check('恢复正常流', async () => {
      await d.click(d.story.getByRole('button', { name: '恢复正常流' }));
      await d.story
        .getByRole('region', { name: '后续故事中断' })
        .waitFor({ state: 'detached' });
      await d.story.getByRole('button', { name, pressed: false }).waitFor();
    });
    await d.reopen();
    await d.check('重开后的交付件数', () => deliveredQuantity(d));
  },
};
