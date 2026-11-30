# 三方货运调度与托运履约

货主、司机和撮合平台如何就同一车货核对运费？运单记录装卸地点、交付截止时间和约定运价。平台根据卸货与签收回执结算，按实付运费开票。

| 协议或磋商 | 参与方 | 权责与凭证 |
| --- | --- | --- |
| 货源撮合询价 | 货主、司机 | 货主发布装卸地点，司机报出基础运价、附加费并承诺送达时间。 |
| 货物托运合同 | 货主、司机 | 按中选报价签发运单。平台回调确认派车，司机登记装货封签和卸货时间，货主核验后签收。 |
| 运费结算与开票 | 货主、撮合平台 | 以货主签收回执指定待结算运单。平台核对逾期扣款，收到运费后按实付金额开票。 |

## 故事演练

两条故事共享从发布货源到 `unload`（申请送达）的步骤。基础运费 800 元，装卸附加费 50 元，约定 8 月 3 日 09 时（UTC）前送达。逾期每开始一个 24 小时区间扣 25 元，累计以运单总运费为限。

| 故事 | 实际卸货 | 应付及票面金额 |
| --- | --- | --- |
| `on-time-settlement` | 提前 8 小时 | 运费 85,000 分，扣款 0 分，发票 85,000 分。 |
| `late-settlement` | 晚 26 小时 | 运费 85,000 分，按两天扣 5,000 分，发票 80,000 分。 |

Bruno 验收会检查撮合回调、实际送达时间、签收编号、扣款、付款及发票金额。自行填写 `paid_minor` 预期返回 HTTP 422，对同一申请重复开票预期返回 HTTP 409。

```sh
pnpm nx build cli
pnpm evidence check --workspace examples/freight-dispatch --scope context.waybill-fulfillment --scope context.freight-settlement
pnpm evidence story --workspace examples/freight-dispatch --flow late-settlement --no-ai
pnpm evidence export --workspace examples/freight-dispatch --verify
```

业务场景参考 [《基于合同的建模方法——以货运场景为例》](https://www.woshipm.com/pd/5707139.html)。
