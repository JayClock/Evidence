const cues = [
  [
    'procurement-brief',
    12,
    [
      '在空白首页输入采购需求。',
      '采购 3 件商品，每件 15 元。',
      '申请交付后，供货方有 72 小时交齐。',
    ],
    [
      'Start with a blank purchase brief.',
      'Order three items at ¥15 each.',
      'The supplier has 72 hours\nfrom the delivery request.',
    ],
  ],
  [
    'draft-result',
    9,
    ['AI 实际起草，已剪短等待。', '接下来打开这份草稿的副本，核对业务单据。'],
    [
      'Live AI draft. Waiting time shortened.',
      'Open a copy of the saved draft\nto check the documents.',
    ],
  ],
  [
    'order-total',
    10,
    ['订单记录了数量和单价。', '3 件 × 15 元，系统核定总价 45 元。'],
    [
      'Check the order quantity and unit price.',
      'Three items at ¥15 each\ngive a calculated total of ¥45.',
    ],
  ],
  [
    'delivery-window',
    12,
    [
      '付款后，采购方发起交付申请。',
      '72 小时从申请发起时算起。',
      '核对申请时间和交付截止时间。',
    ],
    [
      'After payment, the buyer requests delivery.',
      'The 72-hour clock starts at that request.',
      'Compare the request time and deadline.',
    ],
  ],
  [
    'delivery-proof',
    10,
    ['供货方交货时还要提供发货单。', '核对交付凭证上记录的事实。'],
    [
      'The supplier must also provide\na dispatch note.',
      'Check what the delivery record proves.',
    ],
  ],
  [
    'pending-choice',
    10,
    ['AI 在草稿里暂定了一个业务口径。', '查看可选口径和它们对业务的影响。'],
    [
      'The draft includes a provisional choice.',
      'Review the alternatives\nand their business consequences.',
    ],
  ],
  [
    'confirm-choice',
    9,
    ['在演练副本中确认当前口径。', '只确认这一个判断，其他事实保持原样。'],
    [
      'Confirm the current choice in the demo copy.',
      'Only this decision changes.\nThe other facts stay intact.',
    ],
  ],
  [
    'reopen-copy',
    9,
    ['重新打开刚才保存的副本。', '拍板结果已保留，订单总价仍为 45 元。'],
    [
      'Reopen the saved copy.',
      'The decision persists.\nThe order still totals ¥45.',
    ],
  ],
].map(([id, seconds, zh, en]) => ({ id, seconds, zh, en }));
export default { id: 'draft-review', example: 'A0', cues };
