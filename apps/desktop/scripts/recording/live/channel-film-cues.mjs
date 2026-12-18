export const opening = [
  {
    id: 'channel-request',
    seconds: 12,
    zh: [
      '已有第三方代付和预付账户。',
      '请 AI 接入云桥支付，保留原来的开通条件。',
    ],
    en: [
      'Readers can already pay by proxy or prepaid account.',
      'Ask AI to add Yunqiao without changing the access rules.',
    ],
  },
  {
    id: 'channel-result',
    seconds: 8,
    zh: ['真实起草，已剪短等待。', '接下来打开保存的模型，核对三条旅程。'],
    en: [
      'AI drafting time has been shortened.',
      'Reopen the saved model and check all three journeys.',
    ],
  },
];

export const cues = [
  ...opening,
  {
    id: 'existing-channels',
    seconds: 12,
    zh: ['原来的第三方代付仍能走完。', '预付账户也能开通，两条路径都保留了。'],
    en: [
      'The original third-party route still completes.',
      'The prepaid route also reaches activation.',
    ],
  },
  {
    id: 'channel-mandate',
    seconds: 12,
    zh: ['选择新增的云桥旅程。', '读者另签代付委托，再发出划款指令。'],
    en: [
      'Select the new Yunqiao journey.',
      'The reader signs a separate mandate and orders payment.',
    ],
  },
  {
    id: 'channel-proof',
    seconds: 12,
    zh: [
      '云桥实际划款后出具回执。',
      '核对同一张账单，实付 3900 分，即 39 元。',
    ],
    en: [
      'Yunqiao issues a receipt after the transfer.',
      'Check the bill reference and the ¥39 paid.',
    ],
  },
  {
    id: 'channel-confirmation',
    seconds: 12,
    zh: ['沿用原到账确认，回执编号规则仍待核实。', '付款期限仍以原账单为准。'],
    en: [
      'Same confirmation. The receipt ID rule needs review.',
      'The deadline still comes from the original bill.',
    ],
  },
  {
    id: 'channel-grant',
    seconds: 10,
    zh: ['读者凭本笔到账确认申请开通。', '内容提供方核对后开通专栏。'],
    en: [
      'The reader requests access using that confirmation.',
      'The publisher verifies it and grants access.',
    ],
  },
  {
    id: 'channel-contract',
    seconds: 12,
    zh: [
      '切到工程视角，查看交付契约。',
      '这里核对生成的接口，未连接订阅后端。',
    ],
    en: [
      'Switch to the engineering view and inspect the contract.',
      'These are generated APIs. No live backend was called.',
    ],
  },
];
