import { describe, expect, it } from 'vitest';
import { guidedIntent } from './guidedIntent';

describe('guided input', () => {
  it.each([
    '为什么要有订阅订单？',
    '如果没有付款会怎么样？',
    '假设客户没有付款。',
    '把付款期限改成 24 小时会怎样？',
    '不要把付款期限改成 24 小时。',
    '对，就按这个约定，但这次先别改。',
    '对，就按这个约定。',
    '确认并更新：\n把天数改为4天\n影响范围：全部',
    '剩下的你帮我起草吧。',
    '请帮我起草一下。',
    '起草这段流程需要什么？',
    '这个我还不确定。',
  ])('keeps %s read-only', (prompt) => {
    expect(guidedIntent(prompt)).toBe('discuss');
  });

  it.each([
    '价格是编辑定的。',
    '如果到期仍未付款，订单就自动作废。',
    '把付款期限改成 24 小时。',
    '到账是 199 元。\n账单应付也是 199 元。',
    '专栏编辑林青给《如何落地业务建模》报价 199 元。',
    '账单引用订单成交价。',
  ])('drafts %s without an approval turn', (prompt) => {
    expect(guidedIntent(prompt)).toBe('write');
  });

  it.each([
    '把原来的支付流程全部换掉。',
    '把全部订单的付款期限改成 24 小时。',
    '将已核实的最低验收量改为 30 件。',
  ])('asks for impact review before %s', (prompt) => {
    expect(guidedIntent(prompt)).toBe('review');
  });

  it('hands off a named scope', () => {
    expect(guidedIntent('请帮我起草客户付款流程。')).toBe('handover');
  });
});
