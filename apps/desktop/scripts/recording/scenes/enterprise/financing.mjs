import assert from 'node:assert/strict';
import {
  cuesFor,
  expand,
  fields,
  openFlow,
  sheet,
  sourceFor,
} from '../../actions/enterprise.mjs';

const flow = 'capital-to-delivery';
const ids = ['f1', 'f2'];
const cues = cuesFor(...ids);

export default {
  id: 'enterprise-financing',
  demo: 'enterprise-financing',
  cues,
  async run(d) {
    sourceFor(d, flow, ids, '桌面实录');
    await openFlow(d, flow, '从筹资到整批设备销售验收');

    await d.take(cues[0], () =>
      d.check('出资到账 30 万、放款到账 50 万', async () => {
        const equity = await sheet(
          d,
          'production/materials/device/equity#credit',
        );
        const equityReceipt = await fields(equity, {
          出资实际到账时刻: '2026年6月1日 10:00 UTC+08:00',
          入账流水号: 'SIM-EQUITY-001',
          '出资实收（分）': 30000000,
        });
        await d.hold(3000);
        const loan = await sheet(d, 'production/materials/device/loan#credit');
        const loanReceipt = await fields(loan, {
          贷款实际到账时刻: '2026年6月2日 10:00 UTC+08:00',
          入账流水号: 'SIM-LOAN-001',
          '贷款实收（分）': 50000000,
        });
        const totalFen =
          Number(equityReceipt['出资实收（分）']) +
          Number(loanReceipt['贷款实收（分）']);
        assert.equal(totalFen, 80000000, '两笔到账合计（分）');
        return { equityReceipt, loanReceipt, totalFen };
      }),
    );

    await d.take(cues[1], async () => {
      await d.check('设备验收后付款 60 万、剩余现金 20 万', async () => {
        const acceptance = await sheet(d, 'production/materials/device#accept');
        const accepted = await fields(acceptance, {
          设备实际验收时刻: '2026年6月5日 10:00 UTC+08:00',
          采购方验收单号: 'SIM-EQP-ACCEPT-001',
          固定资产编号: 'FA-2026-06-001',
        });
        await d.hold(1800);
        const payment = await sheet(d, 'production/materials/device#pay');
        await expand(payment);
        const paid = await fields(payment, {
          实际付款时刻: '2026年6月5日 10:05 UTC+08:00',
          银行付款回执号: 'SIM-EQP-DEBIT-001',
          '出资实收（分）': 30000000,
          '放款实收（分）': 50000000,
          '实付设备款（分）': 60000000,
          '本次核对的付款后现金（分）': 20000000,
        });
        const sources = {};
        for (const [label, name] of [
          ['出资实收（分）', '出资到账确认'],
          ['放款实收（分）', '放款到账确认'],
        ]) {
          const trigger = payment.getByRole('button', {
            name: `查看${label}的数值来源`,
            exact: true,
          });
          await trigger.scrollIntoViewIfNeeded();
          await trigger.press('Enter');
          const provenance = d.page
            .getByRole('dialog')
            .filter({ hasText: label });
          sources[label] = await provenance
            .getByText(`引自《${name}》`, { exact: true })
            .innerText();
          await d.hold(900);
          await d.page.keyboard.press('Escape');
          await provenance.waitFor({ state: 'hidden' });
        }
        await d.mark(
          payment.getByRole('button', {
            name: '本次核对的付款后现金（分） 20000000',
            exact: true,
          }),
          '设备付款后现金 20 万元',
        );
        return { accepted, paid, sources };
      });
    });
  },
};
