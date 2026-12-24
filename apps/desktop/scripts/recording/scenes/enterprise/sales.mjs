import {
  cuesFor,
  expand,
  fields,
  openFlow,
  sheet,
  sourceFor,
} from '../../actions/enterprise.mjs';

const flow = 'capital-to-delivery';
const ids = ['s1', 's2', 's3'];
const cues = cuesFor(...ids);
const accept = 'equipment-sales.accepted-delivery#accept';
const profit = (card) =>
  card.getByRole('button', { name: '销售利润（分） 20000000', exact: true });

export default {
  id: 'enterprise-sales',
  demo: 'enterprise-sales',
  cues,
  async run(d) {
    sourceFor(d, flow, ids, '桌面实录');
    await openFlow(d, flow, '从筹资到整批设备销售验收');

    await d.take(cues[0], () =>
      d.check('6 月 18 日定价、6 月 20 日整批交付', async () => {
        const agreement = await sheet(
          d,
          'equipment-sales.accepted-delivery#sign',
        );
        const price = await fields(agreement, {
          发生时间: '2026年6月18日 09:00 UTC+08:00',
          '合同总价（分）': 100000000,
        });
        await d.hold(3000);
        const delivery = await sheet(
          d,
          'equipment-sales.accepted-delivery#deliver',
        );
        await expand(delivery);
        const inventory = await fields(delivery, {
          发生时间: '2026年6月20日 09:00 UTC+08:00',
          交付批数: 1,
          本批完工入库批数: 1,
          '交付后成品余量（批）': 0,
        });
        await d.click(
          delivery.getByRole('button', {
            name: '本批完工入库批数 1',
            exact: true,
          }),
        );
        const source = await delivery
          .getByText('本批完工入库批数 · 来源：引自《完工入库确认》', {
            exact: true,
          })
          .innerText();
        return { price, inventory, source };
      }),
    );

    await d.take(cues[1], () =>
      d.check(
        '客户合格验收：收入 100 万 − 结转成本 80 万 = 利润 20 万',
        async () => {
          const acceptance = await sheet(d, accept);
          const amounts = await fields(acceptance, {
            发生时间: '2026年6月20日 10:00 UTC+08:00',
            客户验收合格: '是',
            '确认收入（分）': 100000000,
            '结转成本（分）': 80000000,
            '销售利润（分）': 20000000,
          });
          await d.click(profit(acceptance));
          const rule = await acceptance
            .getByText(
              '销售利润（分） · 来源：按「验收确认销售利润」自动核算',
              { exact: true },
            )
            .innerText();
          await d.mark(profit(acceptance), '验收确认销售利润 20 万元');
          await d.hold(2500);
          return { amounts, rule };
        },
      ),
    );

    await d.take(cues[2], () =>
      d.check(
        '核验利润的验收价和完工成本来源，对照设备付款后现金',
        async () => {
          const acceptance = await sheet(d, accept);
          await expand(acceptance);
          const amounts = await fields(acceptance, {
            '本笔合同价（分）': 100000000,
            '本批完工成本（分）': 80000000,
          });
          const sources = {};
          for (const [label, name] of [
            ['本笔合同价（分）', '整批设备销售协议'],
            ['本批完工成本（分）', '完工入库确认'],
          ]) {
            const trigger = acceptance.getByRole('button', {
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
            await d.hold(950);
            await d.page.keyboard.press('Escape');
            await provenance.waitFor({ state: 'hidden' });
          }
          const completion = await sheet(d, 'production#finish');
          const cost = await fields(completion, { '完工成本（分）': 80000000 });
          await d.hold(1500);
          const payment = await sheet(d, 'production/materials/device#pay');
          const cash = await fields(payment, {
            实际付款时刻: '2026年6月5日 10:05 UTC+08:00',
            '本次核对的付款后现金（分）': 20000000,
          });
          await d.mark(
            payment.getByRole('button', {
              name: '本次核对的付款后现金（分） 20000000',
              exact: true,
            }),
            '设备付款后现金 20 万元，非销售利润',
          );
          return { amounts, sources, cost, cash };
        },
      ),
    );
  },
};
