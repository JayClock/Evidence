import assert from 'node:assert/strict';
import { checkHandoffs } from '../actions/handoffs.mjs';
import { assertInterrupted } from '../actions/story.mjs';
import {
  checkDeadlineExport,
  documentStep,
  selectJourney,
} from '../actions/subscription.mjs';

const thirdParty = 'journey-subscribe-third-party';
const prepaid = 'journey-subscribe-prepaid';
const royalty = 'journey-monthly-royalty';
const refund = 'journey-discontinued-refund';
const paymentSlot = 'subscribe-core/@payment-proof-slot/';
const transfer = {
  [paymentSlot + 'third-party-pay#mandate']: ['subscribe-core#bill-1'],
  'subscribe-core#paid-1': [
    'subscribe-core#bill-1',
    paymentSlot + 'third-party-pay#transfer',
  ],
};
const deduction = {
  [paymentSlot + 'prepaid-deduct#deduct-1']: [
    'subscribe-core#bill-1',
    paymentSlot + 'fund-prepaid-account#open-account',
    paymentSlot + 'fund-prepaid-account#confirm-funding',
  ],
  'subscribe-core#paid-1': [
    'subscribe-core#bill-1',
    paymentSlot + 'prepaid-deduct#deducted-1',
  ],
};
const bill = [
  '内容提供方发出《订阅款申请》',
  '已发出',
  {
    应付订阅款: '¥39.00',
    发起时间: '2026年8月10日 09:00 UTC',
    截止时间: '2026年8月11日 09:00 UTC',
  },
];
const paid = '订阅方登记《订阅款到账确认》';
const confirmation = '2026年8月10日 10:15 UTC';
const paidFields = { 到账金额: '¥39.00', 确认时间: confirmation };
const grant = [
  '内容提供方出具《阅读权限开通回执》',
  '已出具',
  {
    确认时间: '2026年8月10日 12:00 UTC',
    开通的专栏编号: 'column-system-design',
  },
];

async function replay(d, id, title, channel, proof) {
  await selectJourney(d, id, title, {
    ...(id === thirdParty ? transfer : deduction),
    'subscribe-core#open': ['subscribe-core#paid-1'],
    'subscribe-core#grant': ['subscribe-core#open'],
  });
  const steps = [
    [
      '订阅方签署《专栏订阅合同》',
      '已签署',
      { 订阅标价: '¥39.00', 订阅专栏编号: 'column-system-design' },
    ],
    bill,
    ...channel,
    [paid, '已登记', { ...paidFields, 原代付回执编号: proof }],
    [
      '订阅方提交《专栏开通申请》',
      '已提交',
      { 发起时间: '2026年8月10日 12:00 UTC' },
    ],
    grant,
  ];
  await d.shot(id, async () => {
    for (const [index, [name, state, fields]] of steps.entries()) {
      const heading = name.endsWith(proof) ? '扮演《订阅到账依据》' : undefined;
      await documentStep(d, name, state, fields, {
        heading,
        position: index + 1 + '/' + steps.length,
      });
    }
  });
}

async function subscriptionProof(d) {
  await replay(
    d,
    thirdParty,
    '第三方代付订阅',
    [
      [
        '付款委托方签署《代付委托书》',
        '已签署',
        { 委托支付金额: '¥39.00', 委托支付的订阅款申请编号: '《订阅款申请》' },
      ],
      ['代付服务方提交《扣款授权申请》', '已提交'],
      ['付款委托方签发《扣款授权回执》', '已签发'],
      ['付款委托方发出《代付指令》', '已发出'],
      [
        '代付服务方出具《代付支付凭证》',
        '已出具',
        {
          实际划付金额: '¥39.00',
          对应订阅款申请编号: '《订阅款申请》',
          确认时间: '2026年8月10日 10:00 UTC',
        },
      ],
    ],
    '《代付支付凭证》',
  );
  await replay(
    d,
    prepaid,
    '预付账户订阅',
    [
      ['预付账户持有人签署《预付费账户协议书》', '已签署'],
      ['预付账户发行方发出《预付账户缴存申请》', '已发出'],
      ['预付账户持有人签发《预付账户缴存确认》', '已签发'],
      [
        '预付账户持有人提交《预付费扣款申请》',
        '已提交',
        { 申请扣款金额: '¥39.00', 对应订阅款申请编号: '《订阅款申请》' },
      ],
      [
        '预付账户发行方出具《预付费扣款凭证》',
        '已出具',
        {
          实际扣款金额: '¥39.00',
          对应订阅款申请编号: '《订阅款申请》',
          确认时间: '2026年8月10日 09:30 UTC',
        },
      ],
    ],
    '《预付费扣款凭证》',
  );
}

async function whatIf(d) {
  await checkDeadlineExport(d);
  await selectJourney(d, thirdParty, '第三方代付订阅', transfer);
  await d.shot('late-confirmation', async () => {
    await documentStep(d, ...bill, {
      heading: 'author-onboarding-and-royalty-bill-1',
    });
    await d.click(
      d.story.getByRole('button', { name: '如果这一步出现违约或超时？' }),
    );
    const name = '超时后才支付专栏订阅款';
    const trigger = d.story.getByRole('button', { name, exact: true });
    await d.check('subscribe-core#bill-1 · late_confirmation', async () => {
      const summary =
        '订阅方在 2026年8月11日 09:00 之后才提交《订阅款到账确认》';
      await trigger.getByText(summary, { exact: true }).waitFor();
      await d.click(trigger);
      await d.story.getByRole('button', { name, pressed: true }).waitFor();
      return assertInterrupted(d, [
        '第 3 步 · 代付委托书',
        '第 8 步 · 订阅款到账确认',
        '第 9 步 · 专栏开通申请',
        '第 10 步 · 阅读权限开通回执',
      ]);
    });
    await d.hold(2800);
    await d.check('恢复正常流', async () => {
      await d.click(d.story.getByRole('button', { name: '恢复正常流' }));
      await d.story
        .getByRole('region', { name: '后续故事中断' })
        .waitFor({ state: 'detached' });
      await d.story.getByRole('button', { name, pressed: false }).waitFor();
    });
    await documentStep(d, paid, '已登记', paidFields);
    await documentStep(d, ...grant);
  });
}

async function monthlyRoyalty(d) {
  await selectJourney(d, royalty, '订阅收入与月度稿酬结算', {
    'monthly-author-royalty#request-royalty': [
      'author-contract-onboarding#sign-author',
      'author-contract-onboarding#pay-advance',
      'sub1#paid-1',
      'sub2#paid-1',
    ],
    'monthly-author-royalty#settle-royalty': [
      'monthly-author-royalty#request-royalty',
    ],
  });
  await d.shot('royalty-receipts', async () => {
    const first = await documentStep(d, paid, '已登记', paidFields, {
      time: confirmation,
    });
    const secondTime = '2026年8月12日 10:15 UTC';
    const second = await documentStep(
      d,
      paid,
      '已登记',
      { 到账金额: '¥39.00', 确认时间: secondTime },
      { time: secondTime },
    );
    await d.check('两笔不同到账', async () => {
      assert.notEqual(first, second);
      return [first, second];
    });
    await documentStep(d, '立项策划编辑签署《作者创作协议书》', '已签署', {
      分成比例基点: '3000',
    });
    await documentStep(d, '平台签约方出具《预付稿费支付凭证》', '已出具', {
      实付预付稿费: '¥15.00',
    });
  });
  await d.shot('royalty-settlement', async () => {
    await documentStep(d, '签约作者提交《专栏分成结算申请》', '已提交', {
      周期订阅实收总额: '¥78.00',
      税前毛分成金额: '¥23.40',
      预付款抵扣金额: '¥15.00',
      盈余实付分成金额: '¥8.40',
    });
    await documentStep(d, '平台签约方出具《专栏分成结算回执》', '已出具', {
      实付分成金额: '¥8.40',
      确认时间: '2026年9月2日 10:00 UTC',
    });
  });
}

async function discontinuedRefund(d) {
  await selectJourney(d, refund, '作者违约与读者退款', {
    'author-breach-penalty#breach-penalty': [
      'author-contract-onboarding#sign-author',
      'author-contract-onboarding#request-ch1',
    ],
    'author-breach-penalty#breach-penalty-paid': [
      'author-breach-penalty#breach-penalty',
    ],
    'reader-discontinued-refund#request-refund': [
      'subscribe-core#subscribe-1',
      'subscribe-core#paid-1',
      'author-breach-penalty#breach-penalty-paid',
    ],
    'reader-discontinued-refund#refunded': [
      'reader-discontinued-refund#request-refund',
    ],
  });
  await d.shot('author-penalty', async () => {
    await documentStep(d, '平台签约方发出《章节交稿申请》', '已发出', {
      交稿截止时间: '2026年8月14日 09:00 UTC',
    });
    await documentStep(d, '平台签约方发起《作者断更违约金申请》', '已发起', {
      违约交稿申请编号: '《章节交稿申请》',
      应付违约金: '¥100.00',
      发起时间: '2026年8月20日 09:00 UTC',
    });
    await documentStep(d, '签约作者出具《作者断更违约金回执》', '已出具', {
      实付违约金: '¥100.00',
      确认时间: '2026年8月21日 09:00 UTC',
    });
  });
  await d.shot('reader-refund', async () => {
    await documentStep(d, paid, '已登记', paidFields);
    await documentStep(d, '订阅方提交《专栏断更退款申请》', '已提交', {
      原订阅款到账确认编号: '《订阅款到账确认》',
      应退订阅款金额: '¥39.00',
      发起时间: '2026年8月29日 10:00 UTC',
    });
    await documentStep(d, '内容提供方出具《断更退款及免付回执》', '已出具', {
      原订阅款到账确认编号: '《订阅款到账确认》',
      实退金额: '¥39.00',
      再次上架免费阅读资格: '是',
      确认时间: '2026年8月29日 12:00 UTC',
    });
  });
}

function scene(id, evidence, journeys, run) {
  return {
    id,
    example: 'column-subscription',
    async run(d) {
      d.manifest.source = {
        task: 'R2',
        snapshot: 'S0',
        evidence: [evidence],
        journeys,
        target: ['本地推演', '仅清单'],
      };
      await checkHandoffs(d);
      await run(d);
    },
  };
}

export const scenes = [
  scene('subscription-proof', 'E03', [thirdParty, prepaid], subscriptionProof),
  scene('story-whatif', 'E04', [thirdParty], whatIf),
  scene('royalty', 'E07', [royalty], monthlyRoyalty),
  scene('discontinued-refund', 'E07', [refund], discontinuedRefund),
];
