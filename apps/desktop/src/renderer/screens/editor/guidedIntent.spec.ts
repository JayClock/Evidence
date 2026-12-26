import { describe, expect, it } from 'vitest';
import { guidedIntent } from './guidedIntent';

const suggestion = {
  messageId: 'latest',
  changes: ['按两天计算付款期限'],
  impact: '只变更读者的订阅账单',
};

describe('guided input', () => {
  it.each([
    '价格是编辑定的。',
    '为什么要有订阅订单？',
    '如果没有付款会怎么样？',
    '把原来的支付流程全部换掉。',
    '把全部订单的付款期限改成 24 小时。',
    '把付款期限改成 24 小时会怎样？',
    '不要把付款期限改成 24 小时。',
    '对，就按这个约定，但这次先别改。',
    '确认并更新：\n把天数改为4天\n影响范围：全部',
    '剩下的你帮我起草吧。',
    '请帮我起草一下。',
    '起草这段流程需要什么？',
  ])('does not authorize a write for %s', (prompt) => {
    expect(guidedIntent(prompt, suggestion).phase).toBe('discuss');
  });

  it('does not reuse an expired suggestion', () => {
    expect(guidedIntent('对，就按这个约定。').phase).toBe('discuss');
  });

  it('distinguishes direct changes from delegation', () => {
    expect(guidedIntent('把付款期限改成 24 小时。').phase).toBe('write');
    expect(guidedIntent('请帮我起草客户付款流程。').phase).toBe('handover');
  });
});
