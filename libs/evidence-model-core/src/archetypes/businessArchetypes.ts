/** The fulfillment spines from the standard workspace examples. */
const archetypes = [
  [
    'commodity-rfp',
    '商品询价采购',
    '采购 询价 报价 quotation rfq procurement',
    '询价 → 报价 → 签约 → 到货验收',
    '以报价还是签单为价格依据',
  ],
  [
    'freight-dispatch',
    '货运派单',
    '货运 派单 司机 freight dispatch carrier',
    '发出运输委托 → 接单 → 签收',
    '承运方何时接受运输责任',
  ],
  [
    'insurance-claim',
    '保险理赔',
    '保险 理赔 保单 insurance claim',
    '保单生效 → 提交索赔 → 核赔 → 赔付',
    '谁有权确认事故证据',
  ],
  [
    'sprint-delivery',
    '迭代交付',
    '迭代 冲刺 交付 sprint backlog',
    '约定范围 → 请求交付 → 验收迭代',
    '按任务完成还是验收结果结算',
  ],
  [
    'video-vip-membership',
    '视频会员',
    '视频 会员 权益 video vip membership',
    '开通资格 → 支付 → 发放并确认权益',
    '会员权益以哪个时点开始',
  ],
  [
    'column-subscription',
    '专栏订阅',
    '订阅 专栏 内容 column subscription',
    '订阅 → 确认付款 → 开放内容',
    '退款后已开放内容如何处理',
  ],
  [
    'performance-agreement',
    '绩效协议',
    '绩效 考核 目标 performance target',
    '确认目标 → 提交成果 → 季度和年度核算',
    '同一凭证是否重复计入目标',
  ],
  [
    'multi-channel-retail',
    '多渠道零售',
    '零售 门店 电商 retail store channel',
    '下单 → 支付 → 出库 → 签收',
    '订单由销售渠道还是发货方承诺',
  ],
  [
    'venue-booking-cancellation',
    '场地预约与取消',
    '预约 场地 取消 venue booking cancellation',
    '锁定场期 → 确认预约 → 取消和退款',
    '以提出还是收到取消为截止口径',
  ],
  [
    'saas-usage-billing',
    '用量计费',
    '用量 计费 账单 saas usage billing',
    '约定价格 → 提交用量 → 确认账单',
    '计费按原始用量还是取整后的用量',
  ],
  [
    'home-renovation',
    '住宅装修',
    '装修 工程 施工 renovation construction',
    '签约 → 请求阶段工程 → 验收 → 阶段付款',
    '局部不合格是否阻止阶段付款',
  ],
  [
    'lab-testing-commission',
    '检测委托',
    '检测 实验室 样本 lab testing sample',
    '提交委托 → 接收样本 → 出具报告',
    '样本失格后重采还是退回委托',
  ],
] as const;

export function matchBusinessArchetype(summary: string) {
  const text = summary.toLowerCase();
  return archetypes
    .map(([example, title, terms, spine, assumption]) => ({
      example,
      title,
      spine,
      assumption,
      score: terms.split(' ').filter((term) => text.includes(term)).length,
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ example, title, spine, assumption }) => ({
      example,
      title,
      spine,
      assumption,
    }));
}
