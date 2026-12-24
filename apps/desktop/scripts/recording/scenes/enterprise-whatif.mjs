import assert from 'node:assert/strict';
import { focusStep, selectStory, waitForStory } from '../actions/story.mjs';

const cues = [
  [
    'w1',
    '全额到账，付完预计剩40万元。',
    'Paid in full: ¥400k left after both payments.',
  ],
  [
    'w2',
    '到期没收足，货款和工资仍须付。',
    'A shortfall does not cancel bills or wages.',
  ],
  ['w3', '到账40万元，手里共60万元。', '¥400k collected brings cash to ¥600k.'],
  [
    'w4',
    '应付80万元，缺20万元，未透支。',
    '¥800k due. ¥200k short, not overdrawn.',
  ],
].map(([id, zh, en]) => ({ id, seconds: 10, zh, en }));

const full = '客户一次足额回款';
const partial = '客户到期仅回款四十万元';
const request = '销售方请款《销售回款请求》';
const receipt = '购买方确认到账《客户回款到账确认》';
const review = '购买方核对《到期回款核对确认》';
const shortfall = '「实收款（分）」不足';
const deadline = '2026年7月8日 10:00 UTC+08:00';
const first = '2026年7月1日 09:00 UTC+08:00';
const button = (scope, name) =>
  scope.getByRole('button', { name, exact: true });
const impact = (d) => d.story.getByRole('region', { name: '后续故事中断' });
const branch = (d) =>
  button(
    d.story.getByRole('region', { name: '已约定的异常处置' }),
    `查看分支「${partial}」`,
  );

async function ready(d) {
  const status = d.story
    .getByRole('status')
    .filter({ hasText: /示例就绪|分析失败/ });
  await status.waitFor({ timeout: 60000 });
  const text = await status.innerText();
  assert.match(text, /示例就绪\s*([1-9]\d*)\/\1\s*步/, text);
  return text;
}

async function sheet(d, name, state, stepRef) {
  const story = stepRef
    ? d.story.locator(`[data-story-step-key="${stepRef}"]`)
    : d.story;
  await focusStep({ story }, name);
  const card = story.getByRole('article', { name: '业务单据' });
  await card.getByText(state, { exact: true }).waitFor();
  return card;
}

// Locate by label, not expected value: a changed amount must report both values.
async function fields(card, expected) {
  const observed = {};
  for (const [label, value] of Object.entries(expected)) {
    const field = card.getByRole('button', {
      name: new RegExp('^' + label + ' '),
    });
    await field.scrollIntoViewIfNeeded();
    const actual = await field.innerText();
    assert.equal(
      actual,
      String(value),
      `${label}: expected ${value}, actual ${actual}`,
    );
    observed[label] = actual;
  }
  return observed;
}

async function credit(d, amount, time, reference, stepRef) {
  const status =
    stepRef === 'partial-payment#credit'
      ? '已确认到账 · 违约处置'
      : '已确认到账';
  await d.check(stepRef, async () => {
    const card = await sheet(d, receipt, status, stepRef);
    const values = await fields(card, {
      发生时间: time,
      银行流水号: reference,
      '实收款（分）': amount,
    });
    await d.hold(2800);
    return values;
  });
}

async function paid(d) {
  await d.check('足额结清 · 付款前的资金核对', async () => {
    const card = await sheet(d, review, '已核对');
    return fields(card, {
      发生时间: deadline,
      '截止实收（分）': 100000000,
      '未收应收（分）': 0,
      截止未足额违约: '否',
      现金可覆盖全部到期应付: '是',
      '到期资金缺口（分）': 0,
      '截止现金（分）': 120000000,
      '到期应付合计（分）': 80000000,
      '预计结余（分）': 40000000,
    });
  });
}

async function simulate(d, trial) {
  const card = await sheet(d, request, '已请款');
  await fields(card, { 截止时间: deadline });
  await d.click(button(d.story, '如果违约或超时'));
  const trigger = button(d.story, shortfall);
  await trigger
    .getByText(new RegExp(`降至 ${trial}，重算后未达约定`))
    .waitFor();
  await d.hold(1800);
  await d.click(trigger);
  const result = impact(d);
  const decision = result
    .getByRole('list', { name: '执行规则判定' })
    .getByRole('listitem');
  await decision.scrollIntoViewIfNeeded();
  assert.match(await decision.innerText(), /^到期足额完成 · 判定未成立/);
  // Both confirmations contribute to the recomputation. There is no payment
  // instruction after the deadline review in this story.
  await result.getByText('本流程后续步骤不受影响', { exact: true }).waitFor();
  assert.equal(await result.getByRole('list', { name: '中断步骤' }).count(), 0);
  assert.ok(await button(d.story, review).isEnabled());
  return {
    trial,
    decision: await decision.innerText(),
    impact: await result.innerText(),
  };
}

async function restore(d) {
  await d.click(button(d.story, '恢复正常流'));
  await impact(d).waitFor({ state: 'detached' });
  await d.story
    .getByRole('button', { name: shortfall, pressed: false })
    .waitFor();
}

async function bill(d, card, label, value, source) {
  const amount = await fields(card, { [label]: value });
  const info = button(card, `查看${label}的数值来源`);
  await info.scrollIntoViewIfNeeded();
  await info.press('Enter');
  const dialog = d.page.getByRole('dialog').filter({ hasText: label });
  const origin = await dialog
    .getByText(`引自《${source}》`, { exact: true })
    .innerText();
  await d.hold(2000);
  await d.page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  return { amount, origin };
}

async function normal(d) {
  await selectStory(d, 'full-payment', full);
  await d.check(full, () => ready(d));
  assert.equal(await impact(d).count(), 0);
}

export default {
  id: 'enterprise-whatif',
  demo: 'enterprise-whatif',
  cues,
  async run(d) {
    d.manifest.source = {
      task: 'R2',
      evidence: ['W1', 'W2', 'W3', 'W4'],
      story: 'full-payment',
      step: 'request',
      branch: 'partial-payment',
      target: ['本地推演'],
    };
    await normal(d);
    // Initial publication shares the host with What-If. Keep that work outside W1–W4.
    await d.check('交付中心已同步', async () => {
      await d.click(button(d.page, '交付'));
      const status = d.page.getByRole('button', { name: /^交付状态，/ });
      await status.filter({ hasText: '已同步' }).waitFor({ timeout: 120000 });
      const text = await status.innerText();
      await d.page.keyboard.press('Escape');
      await status.waitFor({ state: 'hidden' });
      return text;
    });
    await d.take(cues[0], async () => {
      await credit(
        d,
        100000000,
        deadline,
        'SIM-FULL-001',
        'full-payment#credit',
      );
      await paid(d);
    });
    await d.take(cues[1], async () => {
      await d.check('少收一分 · 到期不能结清，核对仍可办理', async () => {
        const result = await simulate(d, 99999999);
        await branch(d).scrollIntoViewIfNeeded();
        assert.ok(await branch(d).isEnabled());
        return result;
      });
    });
    await d.take(cues[2], async () => {
      await d.check('从原请款查看已建分支', async () => {
        await d.click(branch(d));
        await waitForStory(d, 'partial-payment', partial);
        await d.story
          .getByRole('note', { name: '违约处置分支说明' })
          .getByText(/由第 1 步《销售回款请求》触发/)
          .waitFor();
        return ready(d);
      });
      await credit(
        d,
        40000000,
        first,
        'SIM-PARTIAL-001',
        'partial-payment#credit',
      );
      await d.check('到期实收、应收与现金', async () => {
        const card = await sheet(d, review, '已核对 · 违约处置');
        return fields(card, {
          发生时间: deadline,
          '截止实收（分）': 40000000,
          '未收应收（分）': 60000000,
          '截止现金（分）': 60000000,
          截止未足额违约: '是',
        });
      });
    });
    await d.take(cues[3], async () => {
      await d.check('货款与工资的来源、支付能力及资金缺口', async () => {
        const card = d.story.getByRole('article', { name: '业务单据' });
        const expand = button(card, '展开核对');
        if (await expand.isVisible()) await d.click(expand);
        const materials = await bill(
          d,
          card,
          '原料应付（分）',
          60000000,
          '原料应付请求',
        );
        const wages = await bill(
          d,
          card,
          '工资应付（分）',
          20000000,
          '直接工资应付请求',
        );
        const amounts = await fields(card, {
          '设备付款后现金（分）': 20000000,
          '验收应收（分）': 100000000,
          现金可覆盖全部到期应付: '否',
          '预计结余（分）': 0,
          '到期应付合计（分）': 80000000,
          '到期资金缺口（分）': 20000000,
        });
        return { materials, wages, amounts };
      });
    });
    await selectStory(d, 'split-payment', '客户到期前分两笔付清');
    await d.check('分次到账的累计条件', async () => {
      const result = await simulate(d, 59999999);
      await restore(d);
      return result;
    });
    await credit(
      d,
      40000000,
      first,
      'SIM-SPLIT-001',
      'split-payment#credit-one',
    );
    await credit(
      d,
      60000000,
      '2026年7月7日 09:00 UTC+08:00',
      'SIM-SPLIT-002',
      'split-payment#credit-two',
    );
    await paid(d);
    await normal(d);
    await d.check('恢复原请款的正常流', async () => {
      await simulate(d, 99999999);
      await restore(d);
    });
    await paid(d);
    await d.reopen();
    await normal(d);
    await credit(d, 100000000, deadline, 'SIM-FULL-001', 'full-payment#credit');
    await paid(d);
  },
};
