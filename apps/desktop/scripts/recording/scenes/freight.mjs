import { focusStep, selectStory, waitForStory } from '../actions/story.mjs';
import { checkHandoffs } from '../actions/handoffs.mjs';
import { freightCheck } from '../runtime/acceptance.mjs';

const baseline = 'on-time-settlement';
const late = 'late-settlement';
const journey = 'journey-late-delivery-settlement';
const cues = [
  {
    id: baseline,
    seconds: 18,
    zh: [
      '同一张运单，晚到会少付多少运费？',
      '先看按期送达的结算单。',
      '货主已签收，扣款为零，应付 850 元。',
    ],
    en: [
      'How much would a late delivery cost?',
      'Start with the on-time settlement.',
      'The shipper signed for the goods.\nThe full ¥850 is due.',
    ],
  },
  {
    id: 'late-arrival',
    seconds: 18,
    zh: [
      '切到已有的延迟送达分支。',
      '卸货送达回执显示，这票货晚了 26 小时。',
      '每满或不足 24 小时算一天，共计两天。',
    ],
    en: [
      'Switch to the modeled late delivery.',
      'The unloading receipt shows\na delay of 26 hours.',
      'Each started 24-hour period counts\nas one day. That makes two days.',
    ],
  },
  {
    id: 'shipper-signoff',
    seconds: 12,
    zh: ['货主核对封签 seal-381 后签收。', '这笔结算需要货主的签收回执。'],
    en: [
      'The shipper checks seal-381\nand signs for the goods.',
      'Settlement requires the shipper’s\nsignoff for this load.',
    ],
  },
  {
    id: late,
    seconds: 18,
    zh: [
      '支付方核对签收和送达两张回执。',
      '每天扣 25 元，两天共扣 50 元。',
      '从 850 元中扣掉 50 元，应付 800 元。',
    ],
    en: [
      'The payer checks the signoff\nand the unloading receipt.',
      'Two days at ¥25 per day\nmean a ¥50 deduction.',
      'That brings the amount due\nfrom ¥850 to ¥800.',
    ],
  },
  {
    id: 'freight-paid',
    seconds: 12,
    zh: ['再核对这笔运费是否已经结清。', '支付回执上记录的实付金额是 800 元。'],
    en: [
      'Was the amount due actually paid?',
      'The payment receipt confirms\na payment of ¥800.',
    ],
  },
  {
    id: 'freight-invoice',
    seconds: 12,
    zh: [
      '发票 INV-882 按实付金额开具，票面 800 元。',
      '另用 CLI 验证本地结算服务。\n运单和撮合由替身提供。',
    ],
    en: [
      'Invoice INV-882 matches\nthe ¥800 payment.',
      'A separate CLI check tests local settlement\nwith waybill and matching stubs.',
    ],
  },
];

async function document(d, step, id) {
  await focusStep(d, step);
  const receipt = d.story.getByRole('article', { name: '业务单据' });
  const heading = receipt.getByRole('heading', {
    name: step.slice(step.indexOf('《')) + ' · ' + id,
    exact: true,
  });
  await heading.scrollIntoViewIfNeeded();
  await d.hold(2300);
  const expand = receipt.getByRole('button', { name: '展开核对' });
  if (await expand.isVisible()) await d.click(expand);
  return receipt;
}

async function field(d, receipt, name, value, explain = false) {
  const button = receipt.getByRole('button', {
    name: name + ' ' + value,
    exact: true,
  });
  await button.getByText(value, { exact: true }).scrollIntoViewIfNeeded();
  if (!explain) return;
  await d.click(button);
  await d.click(
    receipt.getByRole('button', {
      name: '查看' + name + '的数值来源',
      exact: true,
    }),
  );
  const source = d.page.getByText(name + ' · 按业务约定核算', { exact: true });
  await source.waitFor();
  await d.hold(3300);
  await d.page.keyboard.press('Escape');
  await source.waitFor({ state: 'hidden' });
}

async function settlement(d, cue, title, payable, penalty) {
  const flow = cue.id;
  await d.take(cue, async () => {
    await selectStory(d, flow, title);
    await d.check('桌面 · ' + title, async () => {
      const receipt = await document(
        d,
        '运费支付方签发《运费结算单》',
        flow + '-settle',
      );
      await d.hold(2000);
      await field(d, receipt, '实际逾期扣款', '¥' + penalty.toFixed(2), true);
      await d.hold(1700);
      await field(d, receipt, '结算应付运费', '¥' + payable.toFixed(2), true);
      return { flow, payable, penalty };
    });
  });
  await d.check('CLI · ' + flow, () => freightCheck(d, flow, payable * 100));
}

export default {
  id: 'freight',
  demo: 'freight-dispatch',
  cues,
  async run(d) {
    d.manifest.source = {
      task: 'R2',
      evidence: ['E11'],
      snapshot: 'F0',
      flows: [baseline, 'late-waybill-fulfillment', late, journey],
      target: ['本地推演', '混合'],
      scope:
        '验证货主签收后的按期与延迟结算。运单和撮合使用显式指定的上游服务。撮合服务商回传回执与运费支付方签发结算单使用直接入口。',
      exclusions: ['承运方出具平台撮合回执', '结算开票方发起结算', '货主拒收'],
    };
    await checkHandoffs(d, [
      '承运方/confirmConfirmationDispatch',
      '结算开票方/signContractFreightSettlement',
    ]);
    await settlement(d, cues[0], '按期送达后的运费结算与开票', 850, 0);
    await d.take(cues[1], async () => {
      const search = d.page.getByRole('searchbox', { name: '搜索流程或步骤' });
      await search.fill('货物延迟送达与签收');
      await d.click(
        d.page
          .getByLabel('流程搜索结果')
          .getByRole('button', { name: '货物延迟送达与签收', exact: true }),
      );
      await waitForStory(d, 'late-waybill-fulfillment', '货物延迟送达与签收');
      await search.fill('');
      await d.check('桌面 · 卸货送达回执', async () => {
        const receipt = await document(
          d,
          '承运方出具《卸货送达回执》',
          'late-settlement-arrived',
        );
        await d.story
          .getByRole('article', { name: '本幕叙事' })
          .getByText(/晚26小时.*逾期2天/)
          .scrollIntoViewIfNeeded();
        await field(d, receipt, '卸货核验的封签号', 'seal-381');
        await field(d, receipt, '确认时间', '2026年8月4日 11:00 UTC');
        await d.hold(6000);
        await field(d, receipt, '逾期天数', '2', true);
        return { delayHours: 26, lateDays: 2, seal: 'seal-381' };
      });
    });
    await d.take(cues[2], async () => {
      await d.check('桌面 · 货主签收回执', async () => {
        const receipt = await document(
          d,
          '托运方签发《货主签收回执》',
          'late-settlement-signed',
        );
        await field(d, receipt, '货主签收的封签号', 'seal-381');
        await field(d, receipt, '确认时间', '2026年8月4日 12:00 UTC');
        return { signoffId: 'late-settlement-signed', seal: 'seal-381' };
      });
    });
    await settlement(d, cues[3], '延迟送达后的运费结算与开票', 800, 50);
    await d.take(cues[4], async () => {
      await d.check('桌面 · 运费支付回执', async () => {
        const receipt = await document(
          d,
          '运费支付方出具《运费支付回执》',
          'late-settlement-paid',
        );
        await field(d, receipt, '结清运费', '¥800.00', true);
        return { paid: 800 };
      });
    });
    await d.check('CLI · ' + journey, () => freightCheck(d, journey, 80000));
    await d.take(cues[5], async () => {
      await d.check('桌面 · 运费发票', async () => {
        const receipt = await document(
          d,
          '结算开票方开具《运费发票》',
          'late-settlement-issued',
        );
        await field(d, receipt, '发票号码', 'INV-882');
        await field(d, receipt, '票面运费', '¥800.00', true);
        return { invoice: 'INV-882', invoiced: 800 };
      });
    });
  },
};
