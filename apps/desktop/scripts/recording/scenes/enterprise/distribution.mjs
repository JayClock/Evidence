import assert from 'node:assert/strict';
import {
  cuesFor,
  expand,
  fields,
  openFlow,
  sheet,
  sourceFor,
} from '../../actions/enterprise.mjs';

const flow = 'debt-and-dividend';
const ids = ['t2'];
const cues = cuesFor(...ids);
const cases = [
  {
    id: 'debt-and-dividend.debt-due',
    title: '原贷款到期且资金不足，留存全部利润',
    note: '股东确认到期本金有资金缺口并决定留存利润。',
    dueAt: '2026年7月24日 11:00 UTC+08:00',
    principalDue: 50000000,
    debtGap: 10000000,
    availableCash: 0,
  },
  {
    id: 'debt-and-dividend.no-resolution',
    title: '原贷款未到期但无分配决议，留存全部利润',
    note: '股东确认尚无分配决议并保留全部利润。',
    dueAt: '2026年8月24日 11:00 UTC+08:00',
    principalDue: 0,
    debtGap: 0,
    availableCash: 40000000,
  },
];

export default {
  id: 'enterprise-distribution',
  demo: 'enterprise-distribution',
  cues,
  async run(d) {
    sourceFor(d, flow, ids, '桌面实录');
    await openFlow(d, cases[0].id, cases[0].title);

    await d.take(cues[0], async () => {
      for (const [index, scenario] of cases.entries()) {
        if (index) await openFlow(d, scenario.id, scenario.title);
        await d.check(scenario.title, async () => {
          const ref = `${scenario.id}#decision`;
          const decision = await sheet(d, ref);
          await expand(decision);
          const assumptions = await fields(decision, {
            发生时间: '2026年7月24日 11:00 UTC+08:00',
            '核对的期初现金（分）': 40000000,
            '核定可分利润（分）': 20000000,
            '原贷款未偿本金（分）': 50000000,
            原贷款到期时刻: scenario.dueAt,
            '到期本金（分）': scenario.principalDue,
            '到期本金缺口（分）': scenario.debtGap,
            '可用分配现金（分）': scenario.availableCash,
            '批准分配额（分）': 0,
          });
          if (index) {
            assert.equal(
              await decision
                .locator('[data-story-field="resolution_reference"]')
                .count(),
              0,
              '此假设没有有效分配决议编号',
            );
          } else {
            Object.assign(
              assumptions,
              await fields(decision, {
                有效分配决议编号: 'SIM-DIVIDEND-RETAIN-001',
              }),
            );
          }
          const reason = await d.story
            .locator(`[data-story-step-key="${ref}"]`)
            .getByRole('article', { name: '本幕叙事' })
            .getByText(scenario.note, { exact: true })
            .innerText();
          const sourceField = decision.getByRole('button', {
            name: '核对的期初现金（分） 40000000',
            exact: true,
          });
          await d.click(sourceField);
          const cashSource = await decision
            .getByText(
              '核对的期初现金（分） · 来源：引自《利润分配核定请求》',
              { exact: true },
            )
            .innerText();
          const noDividend = decision.getByRole('button', {
            name: '批准分配额（分） 0',
            exact: true,
          });
          await d.mark(noDividend, `${scenario.title}：分配为零`);
          await d.hold(2200);
          return { assumptions, reason, cashSource };
        });
      }
    });
  },
};
