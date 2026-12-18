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

const subscription = [
  '订阅方签署《专栏订阅合同》',
  '已签署',
  { 订阅标价: '¥39.00', 订阅专栏编号: 'column-system-design' },
];
const debit = [
  '预付账户发行方出具《预付费扣款凭证》',
  '已出具',
  {
    实际扣款金额: '¥39.00',
    对应订阅款申请编号: '《订阅款申请》',
    确认时间: '2026年8月10日 09:30 UTC',
  },
];

function shot(id, seconds, zh, en, action) {
  return { cue: { id, seconds, zh, en }, action };
}

function paymentRoute(id, title, channel, proof, captions) {
  const steps = [
    subscription,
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
  // Keep both routes in the same four beats, with every step verified in order.
  return captions.map(([shotId, seconds, zh, en], group) =>
    shot(shotId, seconds, zh, en, async (d) => {
      if (!group)
        await selectJourney(d, id, title, {
          ...(id === thirdParty ? transfer : deduction),
          'subscribe-core#open': ['subscribe-core#paid-1'],
          'subscribe-core#grant': ['subscribe-core#open'],
        });
      const [start, end] = [
        [0, 2],
        [2, 6],
        [6, 8],
        [8, 10],
      ][group];
      for (let index = start; index < end; index++) {
        const [name, state, fields] = steps[index];
        await documentStep(d, name, state, fields, {
          heading: name.endsWith(proof) ? '扮演《订阅到账依据》' : undefined,
          position: index + 1 + '/' + steps.length,
        });
        if (index === start && group === 2) await d.hold(800);
      }
    }),
  );
}
const subscriptionProof = [
  ...paymentRoute(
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
    [
      [
        'third-party-bill',
        7,
        [
          '离线示例 · 读者付了 39 元，能看专栏了吗？',
          '内容提供方先开出 39 元账单。',
        ],
        [
          'Offline example · Does paying ¥39 unlock access?',
          'The publisher issues a bill for ¥39.',
        ],
      ],
      [
        'third-party-mandate',
        9,
        [
          '读者另签代付委托书，指定这笔账单。',
          '授权后，读者向代付机构发出指令。',
        ],
        [
          'The reader signs a separate mandate for this bill.',
          'After authorization, the reader orders the transfer.',
        ],
      ],
      [
        'third-party-proof',
        8,
        [
          '10:00，代付机构出具实际划款凭证。',
          '10:15，订阅方凭这张凭证登记到账。',
        ],
        [
          'At 10:00 the payment service documents the transfer.',
          'At 10:15 the subscriber records receipt against that proof.',
        ],
      ],
      [
        'third-party-access',
        6,
        ['订阅方再申请开通专栏。', '内容提供方核对本笔到账，出具开通回执。'],
        [
          'The reader then requests access.',
          'The publisher checks this payment and grants access.',
        ],
      ],
    ],
  ),
  ...paymentRoute(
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
      debit,
    ],
    '《预付费扣款凭证》',
    [
      [
        'prepaid-bill',
        7,
        [
          '换到预付账户订阅，读者仍签订阅合同。',
          '内容提供方照常开出 39 元账单。',
        ],
        [
          'Now the reader uses a prepaid account.',
          'The publisher still bills ¥39 under the subscription.',
        ],
      ],
      [
        'prepaid-account',
        9,
        ['先开立账户并确认缴存。', '读者针对这笔账单申请扣款。'],
        [
          'The reader opens and funds the account.',
          'The reader requests a debit for this specific bill.',
        ],
      ],
      [
        'prepaid-proof',
        8,
        [
          '发行方出具扣款凭证，注明对应的账单。',
          '只看金额还不够，订阅方要据此登记到账。',
        ],
        [
          'The issuer links the debit receipt to the bill.',
          'The subscriber records receipt using that proof.',
        ],
      ],
      [
        'prepaid-access',
        6,
        [
          '扣款成功后，仍要核验到账和开通申请。',
          '看到开通回执，才知道读者可以阅读了。',
        ],
        [
          'The publisher checks payment and the access request.',
          'The access receipt confirms the reader can begin.',
        ],
      ],
    ],
  ),
];

const late = '超时后才支付专栏订阅款';
const whatIf = [
  shot(
    'deadline-window',
    10,
    [
      '离线推演 · 第三方代付晚了怎么办？',
      '8 月 10 日 09:00 发出申请，24 小时后截止。',
    ],
    [
      'Offline simulation · What if a transfer is late?',
      'The 24-hour window starts on Aug 10 at 09:00 UTC.',
    ],
    async (d) => {
      await checkDeadlineExport(d);
      await selectJourney(d, thirdParty, '第三方代付订阅', transfer);
      await documentStep(d, ...bill, {
        heading: 'author-onboarding-and-royalty-bill-1',
        pauses: { 发起时间: 2400, 截止时间: 2400 },
      });
    },
  ),
  shot(
    'on-time-confirmation',
    7,
    '正常流程中，订阅方当天 10:15 登记到账。',
    'Normally the reader records receipt at 10:15 that morning.',
    (d) =>
      documentStep(d, paid, '已登记', paidFields, {
        pauses: { 到账金额: 2000, 确认时间: 2200 },
      }),
  ),
  shot(
    'deadline-options',
    9,
    ['回到账单，打开违约与超时选项。', '这次要看截止后才提交确认的情形。'],
    [
      'Return to the bill to explore a missed deadline.',
      'Choose confirmation after the deadline.',
    ],
    async (d) => {
      await documentStep(d, ...bill);
      await d.click(
        d.story.getByRole('button', { name: '如果这一步出现违约或超时？' }),
      );
      const trigger = d.story.getByRole('button', { name: late, exact: true });
      await trigger
        .getByText(
          '订阅方在 2026年8月11日 09:00 之后才提交《订阅款到账确认》',
          { exact: true },
        )
        .waitFor();
      await trigger.scrollIntoViewIfNeeded();
      if (d.manifest.mode !== 'verify') await trigger.hover({ steps: 16 });
    },
  ),
  shot(
    'late-confirmation',
    11,
    [
      '推演列出第 3 步代付委托书和第 8 步到账确认。',
      '第 9 步开通申请和第 10 步开通回执也中断。',
    ],
    [
      'The simulation flags the mandate and payment confirmation.',
      'The access request and grant also stop.',
    ],
    async (d) => {
      await d.check('subscribe-core#bill-1 · late_confirmation', async () => {
        await d.click(d.story.getByRole('button', { name: late, exact: true }));
        await d.story
          .getByRole('button', { name: late, pressed: true })
          .waitFor();
        const items = await assertInterrupted(d, [
          '第 3 步 · 代付委托书',
          '第 8 步 · 订阅款到账确认',
          '第 9 步 · 专栏开通申请',
          '第 10 步 · 阅读权限开通回执',
        ]);
        const panel = d.story.getByRole('region', { name: '后续故事中断' });
        for (const item of [items[1], items[3]]) {
          const line = panel.getByRole('listitem').filter({ hasText: item });
          await line.scrollIntoViewIfNeeded();
          if (d.manifest.mode !== 'verify') await line.hover({ steps: 16 });
          await d.hold(3500);
        }
        return items;
      });
    },
  ),
  shot(
    'restore-flow',
    8,
    [
      '这里仅推演中断，没有执行退款。',
      '点击恢复正常流，核对中断提示是否消失。',
    ],
    [
      'This simulation issues no refund.',
      'Restore the normal flow and check the warning clears.',
    ],
    async (d) => {
      await d.hold(3000);
      await d.check('恢复正常流', async () => {
        await d.click(d.story.getByRole('button', { name: '恢复正常流' }));
        await d.story
          .getByRole('region', { name: '后续故事中断' })
          .waitFor({ state: 'detached' });
        await d.story
          .getByRole('button', { name: late, pressed: false })
          .waitFor();
      });
    },
  ),
  shot(
    'restored-payment',
    8,
    '再次核对原来的 39 元到账确认和登记时间。',
    'Check the original ¥39 confirmation and its timestamp.',
    (d) =>
      documentStep(d, paid, '已登记', paidFields, {
        pauses: { 到账金额: 2400, 确认时间: 2400 },
      }),
  ),
  shot(
    'restored-access',
    7,
    '正常流程恢复，原开通回执仍在。',
    'Back in the normal flow, the access receipt is intact.',
    (d) =>
      documentStep(d, ...grant, {
        pauses: { 确认时间: 2200, 开通的专栏编号: 2200 },
      }),
  ),
];
const monthlyRoyalty = [
  shot(
    'royalty-receipts',
    14,
    [
      '8 月 10 日，第一笔订阅款 39 元到账。',
      '8 月 12 日，另一笔 39 元到账。两笔合计 78 元。',
    ],
    [
      'The first ¥39 arrives on August 10.',
      'Another ¥39 arrives on August 12, bringing the total to ¥78.',
    ],
    async (d) => {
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

      const first = await documentStep(d, paid, '已登记', paidFields, {
        time: confirmation,
        pauses: { 到账金额: 2200, 确认时间: 2900 },
      });
      const secondTime = '2026年8月12日 10:15 UTC';
      const second = await documentStep(
        d,
        paid,
        '已登记',
        { 到账金额: '¥39.00', 确认时间: secondTime },
        { time: secondTime, pauses: { 到账金额: 2200, 确认时间: 3000 } },
      );
      await d.check('两笔不同到账', async () => {
        assert.notEqual(first, second);
        return [first, second];
      });
    },
  ),
  shot(
    'royalty-rate',
    9,
    ['回看作者创作协议。', '协议约定 3000 个基点，作者分得 30%。'],
    [
      'Check the author agreement.',
      'It sets the author’s share at 3,000 basis points, or 30%.',
    ],
    async (d) => {
      await documentStep(
        d,
        '立项策划编辑签署《作者创作协议书》',
        '已签署',
        {
          签约专栏编号: 'column-system-design',
          分成比例基点: '3000',
        },
        { pauses: { 签约专栏编号: 2200, 分成比例基点: 2500 } },
      );
    },
  ),
  shot(
    'royalty-advance',
    8,
    '平台已向作者预付 15 元，结算时要扣除。',
    'The publisher already paid a ¥15 advance.',
    async (d) => {
      await documentStep(d, '平台签约方出具《预付稿费支付凭证》', '已出具', {
        实付预付稿费: '¥15.00',
      });
    },
  ),
  shot(
    'royalty-settlement',
    18,
    [
      '作者按两笔实收合计 78 元申请结算。',
      '78 元乘以 30%，税前毛分成是 23.40 元。',
      '扣除预付的 15 元，还应付 8.40 元。',
    ],
    [
      'The author claims royalties on the ¥78 received.',
      'At 30%, the gross royalty is ¥23.40.',
      'After the ¥15 advance, the balance due is ¥8.40.',
    ],
    async (d) => {
      await documentStep(
        d,
        '签约作者提交《专栏分成结算申请》',
        '已提交',
        {
          周期订阅实收总额: '¥78.00',
          税前毛分成金额: '¥23.40',
          预付款抵扣金额: '¥15.00',
          盈余实付分成金额: '¥8.40',
        },
        {
          pauses: {
            周期订阅实收总额: 4300,
            税前毛分成金额: 4700,
            预付款抵扣金额: 2400,
            盈余实付分成金额: 2200,
          },
        },
      );
    },
  ),
  shot(
    'royalty-paid',
    11,
    ['最后看平台出具的结算回执。', '9 月 2 日，平台实付作者 8.40 元。'],
    [
      'Now check the settlement receipt.',
      'On September 2 the publisher paid the author ¥8.40.',
    ],
    async (d) => {
      await documentStep(
        d,
        '平台签约方出具《专栏分成结算回执》',
        '已出具',
        {
          实付分成金额: '¥8.40',
          确认时间: '2026年9月2日 10:00 UTC',
        },
        { pauses: { 实付分成金额: 3400, 确认时间: 3000 } },
      );
    },
  ),
];

const discontinuedRefund = [
  shot(
    'chapter-deadline',
    10,
    [
      '作者断更，平台和读者各自能追索什么？',
      '这份交稿申请的截止时间是 8 月 14 日 09:00 UTC。',
    ],
    [
      'What can the publisher and reader each claim?',
      'The chapter was due on August 14 at 09:00 UTC.',
    ],
    async (d) => {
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

      await documentStep(d, '平台签约方发出《章节交稿申请》', '已发出', {
        交稿截止时间: '2026年8月14日 09:00 UTC',
      });
    },
  ),
  shot(
    'author-agreement',
    9,
    '先看创作协议。这份专栏合同约定了 100 元断更违约金。',
    'The author agreement sets a ¥100 penalty for missing updates.',
    (d) =>
      documentStep(
        d,
        '立项策划编辑签署《作者创作协议书》',
        '已签署',
        { 签约专栏编号: 'column-system-design', 断更违约金: '¥100.00' },
        { pauses: { 签约专栏编号: 2400, 断更违约金: 3000 } },
      ),
  ),
  shot(
    'author-penalty',
    10,
    [
      '平台依据逾期的交稿申请向作者索赔。',
      '8 月 20 日，平台申请收取 100 元违约金。',
    ],
    [
      'The publisher cites the missed chapter deadline.',
      'On August 20 it claims ¥100 from the author.',
    ],
    async (d) => {
      await documentStep(
        d,
        '平台签约方发起《作者断更违约金申请》',
        '已发起',
        {
          违约交稿申请编号: '《章节交稿申请》',
          应付违约金: '¥100.00',
          发起时间: '2026年8月20日 09:00 UTC',
        },
        {
          pauses: { 违约交稿申请编号: 2400, 应付违约金: 2100, 发起时间: 2200 },
        },
      );
    },
  ),
  shot(
    'author-payment',
    9,
    [
      '8 月 21 日，作者出具违约金回执。',
      '作者向平台实付 100 元。读者的退款要另查。',
    ],
    [
      'On August 21 the author issues a receipt.',
      'The author paid ¥100 to the publisher. What about the reader?',
    ],
    async (d) => {
      await documentStep(
        d,
        '签约作者出具《作者断更违约金回执》',
        '已出具',
        {
          实付违约金: '¥100.00',
          确认时间: '2026年8月21日 09:00 UTC',
        },
        { pauses: { 实付违约金: 2500, 确认时间: 2400 } },
      );
    },
  ),
  shot(
    'reader-contract',
    10,
    ['读者的权利来自另一份合同。', '核对专栏编号和 39 元订阅账单。'],
    [
      'The reader has a separate subscription contract.',
      'Check the column ID and the original ¥39 bill.',
    ],
    async (d) => {
      await documentStep(d, ...subscription, {
        pauses: { 订阅标价: 1500, 订阅专栏编号: 1800 },
      });
      await documentStep(d, ...bill);
    },
  ),
  shot(
    'reader-debit',
    8,
    '预付账户发行方凭这张账单扣款 39 元。',
    'The prepaid account issuer debited ¥39 for this bill.',
    (d) =>
      documentStep(d, ...debit, {
        pauses: { 实际扣款金额: 2000, 对应订阅款申请编号: 2100 },
      }),
  ),
  shot(
    'reader-confirmation',
    9,
    ['找到订阅方登记的原始到账确认。', '这笔 39 元到账是读者申请退款的依据。'],
    [
      'Find the reader’s original payment confirmation.',
      'That ¥39 payment supports the refund claim.',
    ],
    (d) =>
      documentStep(
        d,
        paid,
        '已登记',
        { ...paidFields, 原代付回执编号: '《预付费扣款凭证》' },
        { pauses: { 到账金额: 2200, 确认时间: 1800, 原代付回执编号: 1800 } },
      ),
  ),
  shot(
    'reader-refund',
    11,
    [
      '8 月 29 日，读者引用原到账确认申请退款。',
      '10:00 申请退还 39 元，接下来还要看回执。',
    ],
    [
      'On August 29 the reader cites that confirmation.',
      'At 10:00 the reader requests ¥39 back. Check the receipt next.',
    ],
    async (d) => {
      await documentStep(
        d,
        '订阅方提交《专栏断更退款申请》',
        '已提交',
        {
          原订阅款到账确认编号: '《订阅款到账确认》',
          应退订阅款金额: '¥39.00',
          发起时间: '2026年8月29日 10:00 UTC',
        },
        {
          pauses: {
            原订阅款到账确认编号: 2800,
            应退订阅款金额: 2100,
            发起时间: 2300,
          },
        },
      );
    },
  ),
  shot(
    'reader-refunded',
    14,
    [
      '内容提供方出具退款及免付回执。',
      '当天 12:00，读者实际收到退款 39 元。',
      '专栏再次上架时，这位读者可免费阅读。',
    ],
    [
      'The publisher issues a refund receipt.',
      'The reader receives ¥39 back at noon.',
      'If the column returns, the reader gets free access.',
    ],
    async (d) => {
      await documentStep(
        d,
        '内容提供方出具《断更退款及免付回执》',
        '已出具',
        {
          原订阅款到账确认编号: '《订阅款到账确认》',
          实退金额: '¥39.00',
          确认时间: '2026年8月29日 12:00 UTC',
          再次上架免费阅读资格: '是',
        },
        {
          pauses: {
            原订阅款到账确认编号: 2400,
            实退金额: 2100,
            确认时间: 2200,
            再次上架免费阅读资格: 2200,
          },
        },
      );
    },
  ),
];

function scene(id, evidence, journeys, shots) {
  return {
    id,
    example: 'column-subscription',
    cues: shots.map(({ cue }) => cue),
    async run(d) {
      d.manifest.source = {
        task: 'R2',
        snapshot: 'S0',
        evidence: [evidence],
        journeys,
        target: ['本地推演', '仅清单'],
      };
      await checkHandoffs(d);
      for (const { cue, action } of shots) await d.take(cue, () => action(d));
    },
  };
}

export const scenes = [
  scene('subscription-proof', 'E03', [thirdParty, prepaid], subscriptionProof),
  scene('story-whatif', 'E04', [thirdParty], whatIf),
  scene('royalty', 'E07', [royalty], monthlyRoyalty),
  scene('discontinued-refund', 'E07', [refund], discontinuedRefund),
];
