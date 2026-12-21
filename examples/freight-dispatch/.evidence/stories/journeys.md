# 端到端旅程

[业务故事](story.md) · [交互地图](../delivery/release/interaction-map.json) · [OpenAPI](../delivery/release/openapi.json)

## 异常与补救旅程

<a id="journey-journey-late-delivery-settlement"></a>

### 延迟送达与运费结算

起点故事 [`late-settlement`](story.md#story-late-settlement)

```mermaid
flowchart TD
  s1["1. 托运需求方 · 货源询价单"]
  s2["2. 承运报价方 · 司机运费报价"]
  s1 --> s2
  s3["3. 托运需求方 · 货物运单"]
  s2 --> s3
  s4["4. 托运方 · 撮合确认申请"]
  s3 --> s4
  s5["5. 撮合服务商 · 平台撮合回执"]
  s4 --> s5
  s6["6. 托运方 · 装货申请"]
  s5 --> s6
  s7["7. 承运方 · 装货打卡凭证"]
  s6 --> s7
  s8["8. 托运方 · 卸货送达申请"]
  s7 --> s8
  s9["9. 承运方 · 卸货送达回执"]
  s8 --> s9
  s10["10. 承运方 · 货物签收申请"]
  s9 --> s10
  s11["11. 托运方 · 货主签收回执"]
  s10 --> s11
  s12["12. 运费支付方 · 运费结算单"]
  s11 --> s12
  s13["13. 结算开票方 · 运费支付申请"]
  s12 --> s13
  s14["14. 运费支付方 · 运费支付回执"]
  s13 --> s14
  s15["15. 运费支付方 · 运费开票申请"]
  s14 --> s15
  s16["16. 结算开票方 · 运费发票"]
  s15 --> s16
```

| 步骤 | 上下文与故事 | 步骤引用 | 执行方与凭证 | operationId 与 HAL rel |
| --- | --- | --- | --- | --- |
| <a id="journey-journey-late-delivery-settlement-step-1"></a>1 | 货源撮合询价 · [货物托运与按期签收：货源撮合询价](story.md#story-waybill-fulfillment-freight-matching) | `waybill-fulfillment-freight-matching#post-load` | 托运需求方 · 货源询价单 | [`openRfpLoadOffer`](../delivery/release/openapi.json#/paths/~1load-offers/post) · `ev:open-load-offer` |
| <a id="journey-journey-late-delivery-settlement-step-2"></a>2 | 货源撮合询价 · [货物托运与按期签收：货源撮合询价](story.md#story-waybill-fulfillment-freight-matching) | `waybill-fulfillment-freight-matching#quote` | 承运报价方 · 司机运费报价 | [`proposeProposalFreightQuote`](../delivery/release/openapi.json#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post) · `ev:propose-freight-quote` |
| <a id="journey-journey-late-delivery-settlement-step-3"></a>3 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#waybill` | 托运需求方 · 货物运单 | [`sign-from-proposal.freight-quoteContractWaybill`](../delivery/release/openapi.json#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post) · `ev:sign-waybill` |
| <a id="journey-journey-late-delivery-settlement-step-4"></a>4 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#dispatch` | 托运方 · 撮合确认申请 | [`requestRequestDispatch`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post) · `ev:request-dispatch` |
| <a id="journey-journey-late-delivery-settlement-step-5"></a>5 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#matched` | 撮合服务商 · 平台撮合回执 | [`confirmConfirmationDispatch`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post) · `ev:confirm-dispatch` |
| <a id="journey-journey-late-delivery-settlement-step-6"></a>6 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#load` | 托运方 · 装货申请 | [`requestRequestLoading`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1loading/post) · `ev:request-loading` |
| <a id="journey-journey-late-delivery-settlement-step-7"></a>7 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#loaded` | 承运方 · 装货打卡凭证 | [`confirmConfirmationLoading`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post) · `ev:confirm-loading` |
| <a id="journey-journey-late-delivery-settlement-step-8"></a>8 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#unload` | 托运方 · 卸货送达申请 | [`requestRequestUnloading`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1unloading/post) · `ev:request-unloading` |
| <a id="journey-journey-late-delivery-settlement-step-9"></a>9 | 货物托运合同 · [货物延迟送达与签收](story.md#story-late-waybill-fulfillment) | `late-waybill-fulfillment#arrived` | 承运方 · 卸货送达回执 | [`confirmConfirmationUnloading`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post) · `ev:confirm-unloading` |
| <a id="journey-journey-late-delivery-settlement-step-10"></a>10 | 货物托运合同 · [货物延迟送达与签收](story.md#story-late-waybill-fulfillment) | `late-waybill-fulfillment#ask-signoff` | 承运方 · 货物签收申请 | [`requestRequestCargoSignoff`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post) · `ev:request-cargo-signoff` |
| <a id="journey-journey-late-delivery-settlement-step-11"></a>11 | 货物托运合同 · [货物延迟送达与签收](story.md#story-late-waybill-fulfillment) | `late-waybill-fulfillment#signed` | 托运方 · 货主签收回执 | [`confirmConfirmationCargoSignoff`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post) · `ev:confirm-cargo-signoff` |
| <a id="journey-journey-late-delivery-settlement-step-12"></a>12 | 运费结算与开票 · [延迟送达后的运费结算与开票](story.md#story-late-settlement) | `late-settlement#settle` | 运费支付方 · 运费结算单 | [`signContractFreightSettlement`](../delivery/release/openapi.json#/paths/~1freight-settlements/post) · `ev:sign-freight-settlement` |
| <a id="journey-journey-late-delivery-settlement-step-13"></a>13 | 运费结算与开票 · [延迟送达后的运费结算与开票](story.md#story-late-settlement) | `late-settlement#bill` | 结算开票方 · 运费支付申请 | [`requestRequestFreightPayment`](../delivery/release/openapi.json#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/post) · `ev:request-freight-payment` |
| <a id="journey-journey-late-delivery-settlement-step-14"></a>14 | 运费结算与开票 · [延迟送达后的运费结算与开票](story.md#story-late-settlement) | `late-settlement#paid` | 运费支付方 · 运费支付回执 | [`confirmConfirmationFreightPayment`](../delivery/release/openapi.json#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/post) · `ev:confirm-freight-payment` |
| <a id="journey-journey-late-delivery-settlement-step-15"></a>15 | 运费结算与开票 · [延迟送达后的运费结算与开票](story.md#story-late-settlement) | `late-settlement#invoice` | 运费支付方 · 运费开票申请 | [`requestRequestInvoice`](../delivery/release/openapi.json#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/post) · `ev:request-invoice` |
| <a id="journey-journey-late-delivery-settlement-step-16"></a>16 | 运费结算与开票 · [延迟送达后的运费结算与开票](story.md#story-late-settlement) | `late-settlement#issued` | 结算开票方 · 运费发票 | [`confirmConfirmationInvoice`](../delivery/release/openapi.json#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/post) · `ev:confirm-invoice` |

#### 端到端分幕总览

| 幕 | 短故事 | 上下文 | 步数 | 关键产出凭证 | 移交目标 |
| --- | --- | --- | --- | --- | --- |
| 1 | 货物托运与按期签收：货源撮合询价 | 货源撮合询价 | 2 | 司机运费报价（基础运费 ¥800\.00、装卸附加费 ¥50\.00） | 第 2 幕 |
| 2 | 货物托运与按期签收 | 货物托运合同 | 6 | 卸货送达申请 | 第 3 幕 |
| 3 | 货物延迟送达与签收 | 货物托运合同 | 3 | 卸货送达回执、货主签收回执 | 第 4 幕 |
| 4 | 延迟送达后的运费结算与开票 | 运费结算与开票 | 5 | 运费发票（票面运费 ¥800\.00） | — |

<details>
<summary>第 1 幕 · 货物托运与按期签收：货源撮合询价</summary>

#### 1. 托运需求方发布《货源询价单》

2026年8月1日 09:00 UTC · 托运需求方（托运货主） → 承运报价方（承运司机）

[`openRfpLoadOffer`](../delivery/release/openapi.json#/paths/~1load-offers/post) · `ev:open-load-offer`

托运需求方（托运货主）向承运报价方（承运司机）发布《货源询价单》，询问宁波到杭州的运价。询价有效至8月2日 09:00（UTC）。

##### 货源询价单

- 发起时间：2026年8月1日 09:00 UTC
- 卸货地：杭州
- 装货地：宁波
- 截止时间：2026年8月2日 09:00 UTC（按「货源询价单自发起起 24 小时有效」自动核算）

> **协同待办**：待承运报价方于2026年8月2日 09:00 UTC前接续司机运费报价。

#### 2. 承运报价方提交《司机运费报价》

2026年8月1日 10:00 UTC · 承运报价方（承运司机） → 托运需求方（托运货主）

[`proposeProposalFreightQuote`](../delivery/release/openapi.json#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post) · `ev:propose-freight-quote`

- **承接第 1 幕第 1 步**：托运需求方发布《货源询价单》

承运报价方就《货源询价单》向托运需求方报价，基础运费800元，装卸附加费50元。承诺送达时间为8月3日 09:00（UTC），这份《司机运费报价》有效至8月1日 22:00（UTC）。

##### 司机运费报价

- 基础运费：¥800\.00
- 装卸附加费：¥50\.00
- 发起时间：2026年8月1日 10:00 UTC
- 约定送达时间：2026年8月3日 09:00 UTC
- 截止时间：2026年8月1日 22:00 UTC（按「司机运费报价自发起起 12 小时有效」自动核算）

> **协同待办**：待托运需求方接续货物运单。

</details>

<details>
<summary>第 2 幕 · 货物托运与按期签收</summary>

#### 1. 托运需求方签发《货物运单》

2026年8月1日 11:00 UTC · 托运需求方（托运货主） → 承运报价方（承运司机）

[`sign-from-proposal.freight-quoteContractWaybill`](../delivery/release/openapi.json#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post) · `ev:sign-waybill`

- **承接第 1 幕第 2 步**：承运报价方提交《司机运费报价》

托运需求方在货运撮合渠道接受承运报价方的《司机运费报价》，签发《货物运单》，运费合计850元。运单约定8月3日 09:00（UTC）前送达，每逾期一天扣25元。

##### 货物运单

- 基础运费：¥800\.00
- 每逾期一天的扣款：¥25\.00
- 装卸附加费：¥50\.00
- 约定送达时间：2026年8月3日 09:00 UTC
- 签订时间：2026年8月1日 11:00 UTC
- 运单总运费：¥850\.00（按「运单总运费等于基础运费加附加费」自动核算）

> **协同待办**：待托运方接续撮合确认申请。

#### 2. 托运方提交《撮合确认申请》

2026年8月1日 12:00 UTC · 托运方（托运货主） → 承运方（承运司机）

[`requestRequestDispatch`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post) · `ev:request-dispatch`

- **承接第 2 幕第 1 步**：托运需求方签发《货物运单》

托运方凭《货物运单》向承运方提交《撮合确认申请》，请核实司机接单情况。申请有效至8月2日 12:00（UTC）。

##### 撮合确认申请

- 发起时间：2026年8月1日 12:00 UTC
- 截止时间：2026年8月2日 12:00 UTC（按「撮合确认申请自发起起 24 小时有效」自动核算）

> **协同待办**：待撮合服务商于2026年8月2日 12:00 UTC前接续平台撮合回执。

#### 3. 撮合服务商出具《平台撮合回执》

2026年8月1日 12:00 UTC · 撮合服务商 → 托运方（托运货主）

[`confirmConfirmationDispatch`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post) · `ev:confirm-dispatch`

- **承接第 2 幕第 2 步**：托运方提交《撮合确认申请》

撮合服务商响应《撮合确认申请》，确认司机接单，并将《平台撮合回执》回传给托运方。回执载明本次派车流水号 dispatch\-381。

##### 平台撮合回执

- 确认时间：2026年8月1日 12:00 UTC
- 平台派车流水号：dispatch\-381（由撮合服务商的「匹配运输运力」提供）

> **协同待办**：待托运方接续装货申请。

#### 4. 托运方发出《装货申请》

2026年8月1日 13:00 UTC · 托运方（托运货主） → 承运方（承运司机）

[`requestRequestLoading`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1loading/post) · `ev:request-loading`

- **承接第 2 幕第 3 步**：撮合服务商出具《平台撮合回执》

托运方凭《平台撮合回执》向承运方发出《装货申请》，安排司机装货。申请截止时间为8月2日 13:00（UTC）。

##### 装货申请

- 发起时间：2026年8月1日 13:00 UTC
- 截止时间：2026年8月2日 13:00 UTC（按「装货申请自发起起 24 小时有效」自动核算）

> **协同待办**：待承运方于2026年8月2日 13:00 UTC前接续装货打卡凭证。

#### 5. 承运方出具《装货打卡凭证》

2026年8月1日 14:00 UTC · 承运方（承运司机） → 托运方（托运货主）

[`confirmConfirmationLoading`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post) · `ev:confirm-loading`

- **承接第 2 幕第 4 步**：托运方发出《装货申请》

承运方按《装货申请》装货，向托运方出具《装货打卡凭证》。凭证记录了封签 seal\-381 和装货时间8月1日 14:00（UTC）。

##### 装货打卡凭证

- 装货封签号：seal\-381
- 确认时间：2026年8月1日 14:00 UTC

> **协同待办**：待托运方接续卸货送达申请。

#### 6. 托运方提交《卸货送达申请》

2026年8月1日 15:00 UTC · 托运方（托运货主） → 承运方（承运司机）

[`requestRequestUnloading`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1unloading/post) · `ev:request-unloading`

- **承接第 2 幕第 5 步**：承运方出具《装货打卡凭证》

托运方凭《装货打卡凭证》向承运方提交《卸货送达申请》。这票货物须在8月3日 09:00（UTC）前送达卸货。

##### 卸货送达申请

- 发起时间：2026年8月1日 15:00 UTC
- 截止时间：2026年8月3日 09:00 UTC（按「沿用签发运单约定的送达时刻」自动核算）

> **协同待办**：待承运方于2026年8月3日 09:00 UTC前接续卸货送达回执。

</details>

<details>
<summary>第 3 幕 · 货物延迟送达与签收</summary>

#### 1. 承运方出具《卸货送达回执》

2026年8月4日 11:00 UTC · 承运方（承运司机） → 托运方（托运货主）

[`confirmConfirmationUnloading`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post) · `ev:confirm-unloading`

- **承接第 2 幕第 6 步**：托运方提交《卸货送达申请》

承运方（承运司机）按《卸货送达申请》核对封签 seal\-381，在8月4日 11:00（UTC）向托运方（托运货主）出具《卸货送达回执》。本次卸货比申请截止时间晚26小时，回执记为逾期2天。

##### 卸货送达回执

- 卸货核验的封签号：seal\-381
- 确认时间：2026年8月4日 11:00 UTC
- 逾期天数：2（按「超过送达时刻后按每满或不足二十四小时计一天」自动核算）

> **协同待办**：待接续货物签收申请、运费结算单，责任方待明确。

#### 2. 承运方发出《货物签收申请》

2026年8月4日 11:00 UTC · 承运方（承运司机） → 托运方（托运货主）

[`requestRequestCargoSignoff`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post) · `ev:request-cargo-signoff`

- **承接第 3 幕第 1 步**：承运方出具《卸货送达回执》

承运方凭《卸货送达回执》向托运方发出《货物签收申请》，请核对封签并签收。签收申请有效至8月5日 11:00（UTC）。

##### 货物签收申请

- 发起时间：2026年8月4日 11:00 UTC
- 截止时间：2026年8月5日 11:00 UTC（按「货物签收申请自发起起 24 小时有效」自动核算）

> **协同待办**：待托运方于2026年8月5日 11:00 UTC前接续货主签收回执。

#### 3. 托运方签发《货主签收回执》

2026年8月4日 12:00 UTC · 托运方（托运货主） → 承运方（承运司机）

[`confirmConfirmationCargoSignoff`](../delivery/release/openapi.json#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post) · `ev:confirm-cargo-signoff`

- **承接第 3 幕第 2 步**：承运方发出《货物签收申请》

托运方按《货物签收申请》核对封签 seal\-381，向承运方签发《货主签收回执》。签收时间为8月4日 12:00（UTC）。

##### 货主签收回执

- 货主签收的封签号：seal\-381
- 确认时间：2026年8月4日 12:00 UTC

> **协同待办**：待运费支付方接续运费结算单。

</details>

<details open>
<summary>第 4 幕 · 延迟送达后的运费结算与开票</summary>

#### 1. 运费支付方签发《运费结算单》

2026年8月4日 13:00 UTC · 运费支付方（托运货主） → 结算开票方（货运撮合平台）

[`signContractFreightSettlement`](../delivery/release/openapi.json#/paths/~1freight-settlements/post) · `ev:sign-freight-settlement`

- **承接第 3 幕第 1 步**：承运方出具《卸货送达回执》
- **承接第 3 幕第 3 步**：托运方签发《货主签收回执》

运费支付方（托运货主）核对《货主签收回执》和《卸货送达回执》，向结算开票方（货运撮合平台）签发《运费结算单》。本票逾期2天，扣款50元，应付运费800元。

##### 运费结算单

- 货主签收回执编号：《货主签收回执》
- 签订时间：2026年8月4日 13:00 UTC
- 结算应付运费：¥800\.00（按「应付运费等于运单总运费减去逾期扣款」自动核算）
- 实际逾期扣款：¥50\.00（按「按逾期天数扣款，最多扣除本单总运费」自动核算）

> **协同待办**：待结算开票方接续运费支付申请。

#### 2. 结算开票方发出《运费支付申请》

2026年8月4日 13:00 UTC · 结算开票方（货运撮合平台） → 运费支付方（托运货主）

[`requestRequestFreightPayment`](../delivery/release/openapi.json#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/post) · `ev:request-freight-payment`

- **承接第 4 幕第 1 步**：运费支付方签发《运费结算单》

结算开票方按《运费结算单》向运费支付方发出《运费支付申请》，请付800元。付款申请有效至8月5日 13:00（UTC）。

##### 运费支付申请

- 发起时间：2026年8月4日 13:00 UTC
- 截止时间：2026年8月5日 13:00 UTC（按「运费支付申请自发起起 24 小时有效」自动核算）

> **协同待办**：待运费支付方于2026年8月5日 13:00 UTC前接续运费支付回执。

#### 3. 运费支付方出具《运费支付回执》

2026年8月4日 14:00 UTC · 运费支付方（托运货主） → 结算开票方（货运撮合平台）

[`confirmConfirmationFreightPayment`](../delivery/release/openapi.json#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/post) · `ev:confirm-freight-payment`

- **承接第 4 幕第 2 步**：结算开票方发出《运费支付申请》

运费支付方按《运费支付申请》向结算开票方付款，并出具《运费支付回执》。回执确认本次实付800元。

##### 运费支付回执

- 确认时间：2026年8月4日 14:00 UTC
- 结清运费：¥800\.00（按「按结算单应付运费结清」自动核算）

> **协同待办**：待运费支付方接续运费开票申请。

#### 4. 运费支付方提交《运费开票申请》

2026年8月4日 15:00 UTC · 运费支付方（托运货主） → 结算开票方（货运撮合平台）

[`requestRequestInvoice`](../delivery/release/openapi.json#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/post) · `ev:request-invoice`

- **承接第 4 幕第 3 步**：运费支付方出具《运费支付回执》

运费支付方凭《运费支付回执》向结算开票方提交《运费开票申请》，请按实付的800元开票。申请有效至8月6日 15:00（UTC）。

##### 运费开票申请

- 发起时间：2026年8月4日 15:00 UTC
- 截止时间：2026年8月6日 15:00 UTC（按「运费开票申请自发起起 48 小时有效」自动核算）

> **协同待办**：待结算开票方于2026年8月6日 15:00 UTC前接续运费发票。

#### 5. 结算开票方开具《运费发票》

2026年8月4日 16:00 UTC · 结算开票方（货运撮合平台） → 运费支付方（托运货主）

[`confirmConfirmationInvoice`](../delivery/release/openapi.json#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/post) · `ev:confirm-invoice`

- **承接第 4 幕第 4 步**：运费支付方提交《运费开票申请》

结算开票方按《运费开票申请》向运费支付方开具《运费发票》。发票号码为 INV\-882，票面金额为800元。

##### 运费发票

- 确认时间：2026年8月4日 16:00 UTC
- 发票号码：INV\-882
- 票面运费：¥800\.00（按「票面金额等于对应支付回执的结清运费」自动核算）

</details>
