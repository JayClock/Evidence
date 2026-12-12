# 端到端旅程

[业务故事](story.md) · [交互地图](../delivery/release/interaction-map.json) · [OpenAPI](../delivery/release/openapi.json)

<a id="journey-on-time-settlement"></a>

## 按期送达后的运费结算与开票

起点故事 [`on-time-settlement`](story.md#story-on-time-settlement)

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
| <a id="journey-on-time-settlement-step-1"></a>1 | 货源撮合询价 · [货物托运与按期签收：货源撮合询价](story.md#story-waybill-fulfillment-freight-matching) | `waybill-fulfillment-freight-matching#post-load` | 托运需求方 · 货源询价单 | [`openRfpLoadOffer`](../delivery/release/paths/load-offers.json#/post) · `ev:open-load-offer` |
| <a id="journey-on-time-settlement-step-2"></a>2 | 货源撮合询价 · [货物托运与按期签收：货源撮合询价](story.md#story-waybill-fulfillment-freight-matching) | `waybill-fulfillment-freight-matching#quote` | 承运报价方 · 司机运费报价 | [`proposeProposalFreightQuote`](../delivery/release/paths/load-offers--offerId--freight-quote.json#/post) · `ev:propose-freight-quote` |
| <a id="journey-on-time-settlement-step-3"></a>3 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#waybill` | 托运需求方 · 货物运单 | [`sign-from-proposal.freight-quoteContractWaybill`](../delivery/release/paths/load-offers--offerId--freight-quote--waybills.json#/post) · `ev:sign-waybill` |
| <a id="journey-on-time-settlement-step-4"></a>4 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#dispatch` | 托运方 · 撮合确认申请 | [`requestRequestDispatch`](../delivery/release/paths/waybills--contractId--dispatch.json#/post) · `ev:request-dispatch` |
| <a id="journey-on-time-settlement-step-5"></a>5 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#matched` | 撮合服务商 · 平台撮合回执 | [`confirmConfirmationDispatch`](../delivery/release/paths/waybills--contractId--dispatch--confirmation.json#/post) · `ev:confirm-dispatch` |
| <a id="journey-on-time-settlement-step-6"></a>6 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#load` | 托运方 · 装货申请 | [`requestRequestLoading`](../delivery/release/paths/waybills--contractId--loading.json#/post) · `ev:request-loading` |
| <a id="journey-on-time-settlement-step-7"></a>7 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#loaded` | 承运方 · 装货打卡凭证 | [`confirmConfirmationLoading`](../delivery/release/paths/waybills--contractId--loading--confirmation.json#/post) · `ev:confirm-loading` |
| <a id="journey-on-time-settlement-step-8"></a>8 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#unload` | 托运方 · 卸货送达申请 | [`requestRequestUnloading`](../delivery/release/paths/waybills--contractId--unloading.json#/post) · `ev:request-unloading` |
| <a id="journey-on-time-settlement-step-9"></a>9 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#arrived` | 承运方 · 卸货送达回执 | [`confirmConfirmationUnloading`](../delivery/release/paths/waybills--contractId--unloading--confirmation.json#/post) · `ev:confirm-unloading` |
| <a id="journey-on-time-settlement-step-10"></a>10 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#ask-signoff` | 承运方 · 货物签收申请 | [`requestRequestCargoSignoff`](../delivery/release/paths/waybills--contractId--cargo-signoff.json#/post) · `ev:request-cargo-signoff` |
| <a id="journey-on-time-settlement-step-11"></a>11 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#signed` | 托运方 · 货主签收回执 | [`confirmConfirmationCargoSignoff`](../delivery/release/paths/waybills--contractId--cargo-signoff--confirmation.json#/post) · `ev:confirm-cargo-signoff` |
| <a id="journey-on-time-settlement-step-12"></a>12 | 运费结算与开票 · [按期送达后的运费结算与开票](story.md#story-on-time-settlement) | `on-time-settlement#settle` | 运费支付方 · 运费结算单 | [`signContractFreightSettlement`](../delivery/release/paths/freight-settlements.json#/post) · `ev:sign-freight-settlement` |
| <a id="journey-on-time-settlement-step-13"></a>13 | 运费结算与开票 · [按期送达后的运费结算与开票](story.md#story-on-time-settlement) | `on-time-settlement#bill` | 结算开票方 · 运费支付申请 | [`requestRequestFreightPayment`](../delivery/release/paths/freight-settlements--contractId--freight-payment.json#/post) · `ev:request-freight-payment` |
| <a id="journey-on-time-settlement-step-14"></a>14 | 运费结算与开票 · [按期送达后的运费结算与开票](story.md#story-on-time-settlement) | `on-time-settlement#paid` | 运费支付方 · 运费支付回执 | [`confirmConfirmationFreightPayment`](../delivery/release/paths/freight-settlements--contractId--freight-payment--confirmation.json#/post) · `ev:confirm-freight-payment` |
| <a id="journey-on-time-settlement-step-15"></a>15 | 运费结算与开票 · [按期送达后的运费结算与开票](story.md#story-on-time-settlement) | `on-time-settlement#invoice` | 运费支付方 · 运费开票申请 | [`requestRequestInvoice`](../delivery/release/paths/freight-settlements--contractId--invoice.json#/post) · `ev:request-invoice` |
| <a id="journey-on-time-settlement-step-16"></a>16 | 运费结算与开票 · [按期送达后的运费结算与开票](story.md#story-on-time-settlement) | `on-time-settlement#issued` | 结算开票方 · 运费发票 | [`confirmConfirmationInvoice`](../delivery/release/paths/freight-settlements--contractId--invoice--confirmation.json#/post) · `ev:confirm-invoice` |

<a id="journey-waybill-fulfillment"></a>

## 货物托运与按期签收

起点故事 [`waybill-fulfillment`](story.md#story-waybill-fulfillment)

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
```

| 步骤 | 上下文与故事 | 步骤引用 | 执行方与凭证 | operationId 与 HAL rel |
| --- | --- | --- | --- | --- |
| <a id="journey-waybill-fulfillment-step-1"></a>1 | 货源撮合询价 · [货物托运与按期签收：货源撮合询价](story.md#story-waybill-fulfillment-freight-matching) | `waybill-fulfillment-freight-matching#post-load` | 托运需求方 · 货源询价单 | [`openRfpLoadOffer`](../delivery/release/paths/load-offers.json#/post) · `ev:open-load-offer` |
| <a id="journey-waybill-fulfillment-step-2"></a>2 | 货源撮合询价 · [货物托运与按期签收：货源撮合询价](story.md#story-waybill-fulfillment-freight-matching) | `waybill-fulfillment-freight-matching#quote` | 承运报价方 · 司机运费报价 | [`proposeProposalFreightQuote`](../delivery/release/paths/load-offers--offerId--freight-quote.json#/post) · `ev:propose-freight-quote` |
| <a id="journey-waybill-fulfillment-step-3"></a>3 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#waybill` | 托运需求方 · 货物运单 | [`sign-from-proposal.freight-quoteContractWaybill`](../delivery/release/paths/load-offers--offerId--freight-quote--waybills.json#/post) · `ev:sign-waybill` |
| <a id="journey-waybill-fulfillment-step-4"></a>4 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#dispatch` | 托运方 · 撮合确认申请 | [`requestRequestDispatch`](../delivery/release/paths/waybills--contractId--dispatch.json#/post) · `ev:request-dispatch` |
| <a id="journey-waybill-fulfillment-step-5"></a>5 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#matched` | 撮合服务商 · 平台撮合回执 | [`confirmConfirmationDispatch`](../delivery/release/paths/waybills--contractId--dispatch--confirmation.json#/post) · `ev:confirm-dispatch` |
| <a id="journey-waybill-fulfillment-step-6"></a>6 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#load` | 托运方 · 装货申请 | [`requestRequestLoading`](../delivery/release/paths/waybills--contractId--loading.json#/post) · `ev:request-loading` |
| <a id="journey-waybill-fulfillment-step-7"></a>7 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#loaded` | 承运方 · 装货打卡凭证 | [`confirmConfirmationLoading`](../delivery/release/paths/waybills--contractId--loading--confirmation.json#/post) · `ev:confirm-loading` |
| <a id="journey-waybill-fulfillment-step-8"></a>8 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#unload` | 托运方 · 卸货送达申请 | [`requestRequestUnloading`](../delivery/release/paths/waybills--contractId--unloading.json#/post) · `ev:request-unloading` |
| <a id="journey-waybill-fulfillment-step-9"></a>9 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#arrived` | 承运方 · 卸货送达回执 | [`confirmConfirmationUnloading`](../delivery/release/paths/waybills--contractId--unloading--confirmation.json#/post) · `ev:confirm-unloading` |
| <a id="journey-waybill-fulfillment-step-10"></a>10 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#ask-signoff` | 承运方 · 货物签收申请 | [`requestRequestCargoSignoff`](../delivery/release/paths/waybills--contractId--cargo-signoff.json#/post) · `ev:request-cargo-signoff` |
| <a id="journey-waybill-fulfillment-step-11"></a>11 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#signed` | 托运方 · 货主签收回执 | [`confirmConfirmationCargoSignoff`](../delivery/release/paths/waybills--contractId--cargo-signoff--confirmation.json#/post) · `ev:confirm-cargo-signoff` |

<a id="journey-journey-late-delivery-settlement"></a>

## 延迟送达与运费结算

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
| <a id="journey-journey-late-delivery-settlement-step-1"></a>1 | 货源撮合询价 · [货物托运与按期签收：货源撮合询价](story.md#story-waybill-fulfillment-freight-matching) | `waybill-fulfillment-freight-matching#post-load` | 托运需求方 · 货源询价单 | [`openRfpLoadOffer`](../delivery/release/paths/load-offers.json#/post) · `ev:open-load-offer` |
| <a id="journey-journey-late-delivery-settlement-step-2"></a>2 | 货源撮合询价 · [货物托运与按期签收：货源撮合询价](story.md#story-waybill-fulfillment-freight-matching) | `waybill-fulfillment-freight-matching#quote` | 承运报价方 · 司机运费报价 | [`proposeProposalFreightQuote`](../delivery/release/paths/load-offers--offerId--freight-quote.json#/post) · `ev:propose-freight-quote` |
| <a id="journey-journey-late-delivery-settlement-step-3"></a>3 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#waybill` | 托运需求方 · 货物运单 | [`sign-from-proposal.freight-quoteContractWaybill`](../delivery/release/paths/load-offers--offerId--freight-quote--waybills.json#/post) · `ev:sign-waybill` |
| <a id="journey-journey-late-delivery-settlement-step-4"></a>4 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#dispatch` | 托运方 · 撮合确认申请 | [`requestRequestDispatch`](../delivery/release/paths/waybills--contractId--dispatch.json#/post) · `ev:request-dispatch` |
| <a id="journey-journey-late-delivery-settlement-step-5"></a>5 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#matched` | 撮合服务商 · 平台撮合回执 | [`confirmConfirmationDispatch`](../delivery/release/paths/waybills--contractId--dispatch--confirmation.json#/post) · `ev:confirm-dispatch` |
| <a id="journey-journey-late-delivery-settlement-step-6"></a>6 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#load` | 托运方 · 装货申请 | [`requestRequestLoading`](../delivery/release/paths/waybills--contractId--loading.json#/post) · `ev:request-loading` |
| <a id="journey-journey-late-delivery-settlement-step-7"></a>7 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#loaded` | 承运方 · 装货打卡凭证 | [`confirmConfirmationLoading`](../delivery/release/paths/waybills--contractId--loading--confirmation.json#/post) · `ev:confirm-loading` |
| <a id="journey-journey-late-delivery-settlement-step-8"></a>8 | 货物托运合同 · [货物托运与按期签收](story.md#story-waybill-fulfillment) | `waybill-fulfillment#unload` | 托运方 · 卸货送达申请 | [`requestRequestUnloading`](../delivery/release/paths/waybills--contractId--unloading.json#/post) · `ev:request-unloading` |
| <a id="journey-journey-late-delivery-settlement-step-9"></a>9 | 货物托运合同 · [货物延迟送达与签收](story.md#story-late-waybill-fulfillment) | `late-waybill-fulfillment#arrived` | 承运方 · 卸货送达回执 | [`confirmConfirmationUnloading`](../delivery/release/paths/waybills--contractId--unloading--confirmation.json#/post) · `ev:confirm-unloading` |
| <a id="journey-journey-late-delivery-settlement-step-10"></a>10 | 货物托运合同 · [货物延迟送达与签收](story.md#story-late-waybill-fulfillment) | `late-waybill-fulfillment#ask-signoff` | 承运方 · 货物签收申请 | [`requestRequestCargoSignoff`](../delivery/release/paths/waybills--contractId--cargo-signoff.json#/post) · `ev:request-cargo-signoff` |
| <a id="journey-journey-late-delivery-settlement-step-11"></a>11 | 货物托运合同 · [货物延迟送达与签收](story.md#story-late-waybill-fulfillment) | `late-waybill-fulfillment#signed` | 托运方 · 货主签收回执 | [`confirmConfirmationCargoSignoff`](../delivery/release/paths/waybills--contractId--cargo-signoff--confirmation.json#/post) · `ev:confirm-cargo-signoff` |
| <a id="journey-journey-late-delivery-settlement-step-12"></a>12 | 运费结算与开票 · [延迟送达后的运费结算与开票](story.md#story-late-settlement) | `late-settlement#settle` | 运费支付方 · 运费结算单 | [`signContractFreightSettlement`](../delivery/release/paths/freight-settlements.json#/post) · `ev:sign-freight-settlement` |
| <a id="journey-journey-late-delivery-settlement-step-13"></a>13 | 运费结算与开票 · [延迟送达后的运费结算与开票](story.md#story-late-settlement) | `late-settlement#bill` | 结算开票方 · 运费支付申请 | [`requestRequestFreightPayment`](../delivery/release/paths/freight-settlements--contractId--freight-payment.json#/post) · `ev:request-freight-payment` |
| <a id="journey-journey-late-delivery-settlement-step-14"></a>14 | 运费结算与开票 · [延迟送达后的运费结算与开票](story.md#story-late-settlement) | `late-settlement#paid` | 运费支付方 · 运费支付回执 | [`confirmConfirmationFreightPayment`](../delivery/release/paths/freight-settlements--contractId--freight-payment--confirmation.json#/post) · `ev:confirm-freight-payment` |
| <a id="journey-journey-late-delivery-settlement-step-15"></a>15 | 运费结算与开票 · [延迟送达后的运费结算与开票](story.md#story-late-settlement) | `late-settlement#invoice` | 运费支付方 · 运费开票申请 | [`requestRequestInvoice`](../delivery/release/paths/freight-settlements--contractId--invoice.json#/post) · `ev:request-invoice` |
| <a id="journey-journey-late-delivery-settlement-step-16"></a>16 | 运费结算与开票 · [延迟送达后的运费结算与开票](story.md#story-late-settlement) | `late-settlement#issued` | 结算开票方 · 运费发票 | [`confirmConfirmationInvoice`](../delivery/release/paths/freight-settlements--contractId--invoice--confirmation.json#/post) · `ev:confirm-invoice` |
