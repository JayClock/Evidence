export interface BusinessPreset {
  readonly id: string;
  readonly label: string;
  readonly content: string;
  readonly patternIds: readonly string[];
  readonly archetypeId?: string;
}

export const businessPresets: readonly BusinessPreset[] = [
  {
    id: 'saas_purchase',
    label: '软件采购开通',
    patternIds: ['request-quote', 'conditional-refund'],
    content:
      '我们给企业客户卖年费软件。销售谈好价格发报价单，客户确认后签合同，一般要求先付首款才给开账号。客户打完款会把转账截图发给财务，财务核对到账后通知实施同事开企业空间和管理员账号。要是我们这边拖太久没开通，客户可以要求退款。',
  },
  {
    id: 'design_outsourcing',
    label: '设计外包结款',
    patternIds: ['request-quote', 'staged-delivery'],
    content:
      '客户找我们做官网改版，先聊需求出报价和排期。谈拢后客户先付一半定金我们才开工，设计稿做完发给客户看，最多免费大改两轮，客户确认定稿后再结尾款，我们再交源文件。如果做到一半客户说不做了，定金不退；要是我们延期交稿，就按天扣尾款。',
  },
  {
    id: 'coaching_booking',
    label: '私教约课改期',
    patternIds: [],
    content:
      '会员在小程序上约私教课，选好教练和时间段就会先扣掉一次课次。上课前一天以上可以免费改期或取消，临时放鸽子的话课次就不退了。如果教练临时有事来不了，除了把课次退回，还要补送会员一张体验券。',
  },
  {
    id: 'batch_delivery',
    label: '设备分批交付验收',
    patternIds: ['itemized-delivery'],
    content:
      '我们向工厂客户供应定制设备，签采购合同后按约定期限分批发货。合同下只开一张交付请求单，各批都沿用这张单。每批到货后，客户仓库签发到货签收单；质量部拿这批签收单做通电检验，出终检合格单时注明对应的签收单，不再另开验收请求。所有批次都终检合格才算交付完成；有哪批不合格，客户可以要求我们限期免费换货。',
  },
  {
    id: 'monthly_settlement',
    label: '协议价月结对账',
    patternIds: ['periodic-billing'],
    content:
      '客户从我们的企业商品目录里选品下月结采购单，下单时按当时的目录单价锁定订单金额。当月每笔发货签收后，客户都提交一张独立的付款核销申请。月底客户财务把多笔款项合并打一笔银行转账，我们财务核对银行回执后出一张月度合并到账确认单，逐笔核销原来的申请，不另开汇总申请。逾期未结清的按天加收滞纳金。',
  },
  {
    id: 'escrow_payment',
    label: '第三方担保发货',
    patternIds: ['third-party-verification', 'conditional-refund'],
    content:
      '买家在平台下单买高价值器材，货款先打给第三方支付平台托管。有没有到账，以支付平台签发的托管到账回执为准。我们系统查支付网关拿到回执和实付金额，只留存收款凭证，不另行签发到账确认。仓库见到托管回执才给买家发货，由买家签收确认。要是收到托管回执后 48 小时还没发货，系统自动发起原路退款。',
  },
];
