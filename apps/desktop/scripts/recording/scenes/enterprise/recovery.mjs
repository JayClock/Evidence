import {
  cuesFor,
  expand,
  fields,
  openFlow,
  sheet,
  sourceFor,
} from '../../actions/enterprise.mjs';

const flow = 'bridge-financing';
const ids = ['w5', 'w6'];
const cues = cuesFor(...ids);
const title = '销售逾期后的临时融资与清偿';

export default {
  id: 'enterprise-recovery',
  demo: 'enterprise-recovery',
  cues,
  async run(d) {
    sourceFor(d, flow, ids, '桌面实录');
    await d.check('原银行放款 50 万，与临时放款凭证分开', async () => {
      await openFlow(d, 'bank-borrowing.receipt', '银行放款到账');
      const original = await sheet(d, 'bank-borrowing.receipt#credit');
      return fields(original, {
        贷款实际到账时刻: '2026年6月2日 10:00 UTC+08:00',
        入账流水号: 'SIM-LOAN-001',
        '贷款实收（分）': 50000000,
      });
    });
    await openFlow(d, 'bridge-financing.draw', '同一银行临时放款');

    await d.take(cues[0], () =>
      d.check('临时放款、原料付款、工资实付依次入账', async () => {
        const draw = await sheet(d, 'bridge-financing.draw#credit');
        const drawReceipt = await fields(draw, {
          发生时间: '2026年7月8日 10:10 UTC+08:00',
          入账流水号: 'SIM-BRIDGE-CREDIT',
          '实收本金（分）': 20000000,
          '放款后现金（分）': 80000000,
        });
        await d.hold(1800);
        await openFlow(d, 'bridge-financing.materials', '以临时放款清偿原料款');
        const materials = await sheet(d, 'bridge-financing.materials#pay');
        const materialsReceipt = await fields(materials, {
          实际付款时刻: '2026年7月8日 10:20 UTC+08:00',
          银行付款回执号: 'SIM-BRIDGE-MATERIALS',
          '实际支付原料款（分）': 60000000,
          '原料实付后现金（分）': 20000000,
        });
        await d.hold(1800);
        await openFlow(d, 'bridge-financing.payroll', '原料结清后支付工资');
        const payroll = await sheet(d, 'bridge-financing.payroll#pay');
        const payrollReceipt = await fields(payroll, {
          发生时间: '2026年7月8日 10:30 UTC+08:00',
          实付凭证编号: 'SIM-BRIDGE-PAYROLL',
          '工资实付（分）': 20000000,
          '工资实付后现金（分）': 0,
        });
        await d.mark(
          payroll.getByRole('button', {
            name: '工资实付后现金（分） 0',
            exact: true,
          }),
          '原料与工资结清后现金为零',
        );
        return { drawReceipt, materialsReceipt, payrollReceipt };
      }),
    );

    await d.take(cues[1], () =>
      d.check('7 月 23 日补收欠款、仅归还临时本金', async () => {
        await openFlow(d, 'bridge-financing.arrears', '客户清偿销售欠款');
        const arrears = await sheet(d, 'bridge-financing.arrears#credit');
        const arrearsReceipt = await fields(arrears, {
          发生时间: '2026年7月23日 10:00 UTC+08:00',
          入账流水号: 'SIM-BRIDGE-ARREARS',
          '实收（分）': 60000000,
          '收回欠款后现金（分）': 60000000,
        });
        await d.hold(2200);
        await openFlow(d, flow, title);
        const request = await sheet(d, 'bridge-financing#repay-request');
        await expand(request);
        const principal = await fields(request, { '待还本金（分）': 20000000 });
        await d.click(
          request.getByRole('button', {
            name: '待还本金（分） 20000000',
            exact: true,
          }),
        );
        const source = await request
          .getByText('待还本金（分） · 来源：引自《临时借款协议》', {
            exact: true,
          })
          .innerText();
        await d.hold(1000);
        const repayment = await sheet(d, 'bridge-financing#repay');
        const paid = await fields(repayment, {
          发生时间: '2026年7月23日 10:10 UTC+08:00',
          扣账流水号: 'SIM-BRIDGE-REPAY',
          '实还本金（分）': 20000000,
          '还本后现金（分）': 40000000,
        });
        await d.mark(
          repayment.getByRole('button', {
            name: '还本后现金（分） 40000000',
            exact: true,
          }),
          '只还临时本金后现金 40 万元',
        );
        return { arrearsReceipt, principal, source, paid };
      }),
    );

    await d.check('临时还本故事的前置到账链接指向同一补款凭证', async () => {
      const prerequisite = d.story.getByText('此前已完成的步骤', {
        exact: true,
      });
      await d.click(prerequisite);
      await d.click(
        d.story.getByRole('button', {
          name: '逾期欠款到账确认 ↗',
          exact: true,
        }),
      );
      const arrears = await sheet(d, 'bridge-financing.arrears#credit');
      return fields(arrears, {
        入账流水号: 'SIM-BRIDGE-ARREARS',
        '实收（分）': 60000000,
      });
    });
  },
};
