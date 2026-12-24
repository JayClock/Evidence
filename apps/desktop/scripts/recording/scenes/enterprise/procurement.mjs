import {
  cuesFor,
  expand,
  fields,
  openFlow,
  sheet,
  sourceFor,
} from '../../actions/enterprise.mjs';

const flow = 'capital-to-delivery';
const ids = ['p1', 'p2'];
const cues = cuesFor(...ids);

export default {
  id: 'enterprise-procurement',
  demo: 'enterprise-procurement',
  cues,
  async run(d) {
    sourceFor(d, flow, ids, '桌面实录');
    await openFlow(d, flow, '从筹资到整批设备销售验收');

    await d.take(cues[0], () =>
      d.check('原料赊购协议与 6 月 8 日整批入库凭证', async () => {
        const contract = await sheet(d, 'production/materials#sign');
        const price = await fields(contract, {
          '一批原材料价款（分）': 60000000,
        });
        await d.hold(2500);
        const receipt = await sheet(d, 'production/materials#receive');
        const received = await fields(receipt, {
          实际验收入库时刻: '2026年6月8日 10:00 UTC+08:00',
          采购方验收入库单号: 'SIM-MAT-IN-001',
          实际入库批数: 1,
        });
        await d.hold(3000);
        const payable = await sheet(d, 'production/materials#payable');
        await expand(payable);
        const deadline = await fields(payable, {
          截止时间: '2026年7月8日 02:00 UTC',
        });
        await d.click(
          payable.getByRole('button', {
            name: `截止时间 ${deadline.截止时间}`,
            exact: true,
          }),
        );
        const term = await payable
          .getByText('截止时间 · 来源：按「原料验收入库后30天到期」自动核算', {
            exact: true,
          })
          .innerText();
        return { price, received, deadline, term };
      }),
    );

    await d.take(cues[1], () =>
      d.check('原料入库后请款 60 万、对照上一笔设备付款后现金', async () => {
        const payment = await sheet(d, 'production/materials/device#pay');
        const cashBasis = await fields(payment, {
          '本次核对的付款后现金（分）': 20000000,
        });
        await d.hold(2500);
        const payable = await sheet(d, 'production/materials#payable');
        await expand(payable);
        const obligation = await fields(payable, {
          发起时间: '2026年6月8日 10:05 UTC+08:00',
          截止时间: '2026年7月8日 02:00 UTC',
          '原料应付款（分）': 60000000,
        });
        const source = await d.story
          .locator('[data-story-step-key="production/materials#payable"]')
          .getByRole('article', { name: '本幕叙事' })
          .getByText('供应商凭《原料验收入库确认》向远山制造请款。', {
            exact: true,
          })
          .innerText();
        const amount = payable.getByRole('button', {
          name: '原料应付款（分） 60000000',
          exact: true,
        });
        await d.click(amount);
        const priceSource = await payable
          .getByText('原料应付款（分） · 来源：引自《原料赊购协议》', {
            exact: true,
          })
          .innerText();
        await d.mark(amount, '原料应付 60 万元');
        return { cashBasis, obligation, source, priceSource };
      }),
    );
  },
};
