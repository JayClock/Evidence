export interface IngestionPreset {
  readonly id: string;
  readonly label: string;
  readonly content: string;
}

export const INGESTION_PRESETS: readonly IngestionPreset[] = [
  {
    id: 'saas_purchase',
    label: '软件采购开通',
    content:
      '我们给企业客户卖年费软件。销售谈好价格发报价单，客户确认后签合同，一般要求先付首款才给开账号。客户打完款会把转账截图发给财务，财务核对到账后通知实施同事开企业空间和管理员账号。要是我们这边拖太久没开通，客户可以要求退款。',
  },
  {
    id: 'design_outsourcing',
    label: '设计外包结款',
    content:
      '客户找我们做官网改版，先聊需求出报价和排期。谈拢后客户先付一半定金我们才开工，设计稿做完发给客户看，最多免费大改两轮，客户确认定稿后再结尾款，我们再交源文件。如果做到一半客户说不做了，定金不退；要是我们延期交稿，就按天扣尾款。',
  },
  {
    id: 'coaching_booking',
    label: '私教约课改期',
    content:
      '会员在小程序上约私教课，选好教练和时间段就会先扣掉一次课次。上课前一天以上可以免费改期或取消，临时放鸽子的话课次就不退了。如果教练临时有事来不了，除了把课次退回，还要补送会员一张体验券。',
  },
];
