# 端到端旅程

[业务故事](story.md) · [交互地图](../delivery/release/interaction-map.json) · [OpenAPI](../delivery/release/openapi.json)

## 正常端到端旅程

<a id="journey-journey.redesign"></a>

### 官网改版从询价到源文件交付

起点故事 [`story.redesign-files`](story.md#story-story.redesign-files)

```mermaid
flowchart TD
  s1["1. 询价客户 · 官网改版需求单"]
  s2["2. 报价设计方 · 改版报价与排期单"]
  s1 --> s2
  s3["3. 询价客户 · 官网改版合同"]
  s2 --> s3
  s4["4. 设计方 · 定金付款通知"]
  s3 --> s4
  s5["5. 委托客户 · 定金到账凭证"]
  s4 --> s5
  s6["6. 委托客户 · 设计稿交付要求"]
  s5 --> s6
  s7["7. 设计方 · 设计稿送审记录"]
  s6 --> s7
  s8["8. 委托客户 · 免费大改要求"]
  s7 --> s8
  s9["9. 设计方 · 修订稿送审记录"]
  s8 --> s9
  s10["10. 委托客户 · 免费大改要求"]
  s9 --> s10
  s11["11. 设计方 · 修订稿送审记录"]
  s10 --> s11
  s12["12. 设计方 · 定稿确认请求"]
  s11 --> s12
  s13["13. 委托客户 · 客户定稿确认单"]
  s12 --> s13
  s14["14. 设计方 · 尾款结算单"]
  s13 --> s14
  s15["15. 委托客户 · 尾款到账凭证"]
  s14 --> s15
  s16["16. 委托客户 · 源文件交付要求"]
  s15 --> s16
  s17["17. 设计方 · 源文件交付记录"]
  s16 --> s17
```

| 步骤 | 上下文与故事 | 步骤引用 | 执行方与凭证 | operationId 与 HAL rel |
| --- | --- | --- | --- | --- |
| <a id="journey-journey.redesign-step-1"></a>1 | 改版询价与排期 · [询价与报价](story.md#story-story.redesign-quote) | `story.redesign-quote#brief` | 询价客户 · 官网改版需求单 | [`openRfpRedesignBrief`](../delivery/release/openapi.json#/paths/~1redesign-briefs/post) · `ev:open-redesign-brief` |
| <a id="journey-journey.redesign-step-2"></a>2 | 改版询价与排期 · [询价与报价](story.md#story-story.redesign-quote) | `story.redesign-quote#quote` | 报价设计方 · 改版报价与排期单 | [`proposeProposalRedesignQuote`](../delivery/release/openapi.json#/paths/~1redesign-briefs~1%7BbriefId%7D~1redesign-quotes/post) · `ev:propose-redesign-quote` |
| <a id="journey-journey.redesign-step-3"></a>3 | 官网改版委托 · [签约并支付定金](story.md#story-story.redesign-deposit) | `story.redesign-deposit#sign` | 询价客户 · 官网改版合同 | [`sign-from-proposal.redesign-quoteAgreementWebsiteRedesign`](../delivery/release/openapi.json#/paths/~1redesign-quotes~1%7BredesignQuoteId%7D~1website-redesigns/post) · `ev:sign-website-redesign` |
| <a id="journey-journey.redesign-step-4"></a>4 | 官网改版委托 · [签约并支付定金](story.md#story-story.redesign-deposit) | `story.redesign-deposit#deposit-request` | 设计方 · 定金付款通知 | [`requestRequestDeposit`](../delivery/release/openapi.json#/paths/~1website-redesigns~1%7BcontractId%7D~1deposits/post) · `ev:request-deposit` |
| <a id="journey-journey.redesign-step-5"></a>5 | 官网改版委托 · [签约并支付定金](story.md#story-story.redesign-deposit) | `story.redesign-deposit#deposit-received` | 委托客户 · 定金到账凭证 | [`confirmConfirmationDeposit`](../delivery/release/openapi.json#/paths/~1deposit-requests~1%7BdepositRequestId%7D~1deposits/post) · `ev:confirm-deposit` |
| <a id="journey-journey.redesign-step-6"></a>6 | 官网改版委托 · [定金到账后提交首稿](story.md#story-story.redesign-draft) | `story.redesign-draft#draft-request` | 委托客户 · 设计稿交付要求 | [`requestRequestDesignDraft`](../delivery/release/openapi.json#/paths/~1website-redesigns~1%7BcontractId%7D~1design-drafts/post) · `ev:request-design-draft` |
| <a id="journey-journey.redesign-step-7"></a>7 | 官网改版委托 · [定金到账后提交首稿](story.md#story-story.redesign-draft) | `story.redesign-draft#draft-delivered` | 设计方 · 设计稿送审记录 | [`confirmConfirmationDesignDraft`](../delivery/release/openapi.json#/paths/~1design-draft-requests~1%7BdesignDraftRequestId%7D~1design-drafts/post) · `ev:confirm-design-draft` |
| <a id="journey-journey.redesign-step-8"></a>8 | 官网改版委托 · [两轮免费大改与定稿](story.md#story-story.redesign-review) | `story.redesign-review#first-revision` | 委托客户 · 免费大改要求 | [`requestRequestMajorRevision`](../delivery/release/openapi.json#/paths/~1website-redesigns~1%7BcontractId%7D~1major-revisions/post) · `ev:request-major-revision` |
| <a id="journey-journey.redesign-step-9"></a>9 | 官网改版委托 · [两轮免费大改与定稿](story.md#story-story.redesign-review) | `story.redesign-review#first-revised` | 设计方 · 修订稿送审记录 | [`confirmConfirmationMajorRevision`](../delivery/release/openapi.json#/paths/~1major-revision-requests~1%7BmajorRevisionRequestId%7D~1major-revisions/post) · `ev:confirm-major-revision` |
| <a id="journey-journey.redesign-step-10"></a>10 | 官网改版委托 · [两轮免费大改与定稿](story.md#story-story.redesign-review) | `story.redesign-review#second-revision` | 委托客户 · 免费大改要求 | [`requestRequestMajorRevision`](../delivery/release/openapi.json#/paths/~1website-redesigns~1%7BcontractId%7D~1major-revisions/post) · `ev:request-major-revision` |
| <a id="journey-journey.redesign-step-11"></a>11 | 官网改版委托 · [两轮免费大改与定稿](story.md#story-story.redesign-review) | `story.redesign-review#second-revised` | 设计方 · 修订稿送审记录 | [`confirmConfirmationMajorRevision`](../delivery/release/openapi.json#/paths/~1major-revision-requests~1%7BmajorRevisionRequestId%7D~1major-revisions/post) · `ev:confirm-major-revision` |
| <a id="journey-journey.redesign-step-12"></a>12 | 官网改版委托 · [两轮免费大改与定稿](story.md#story-story.redesign-review) | `story.redesign-review#approval-request` | 设计方 · 定稿确认请求 | [`requestRequestFinalApproval`](../delivery/release/openapi.json#/paths/~1website-redesigns~1%7BcontractId%7D~1final-approvals/post) · `ev:request-final-approval` |
| <a id="journey-journey.redesign-step-13"></a>13 | 官网改版委托 · [两轮免费大改与定稿](story.md#story-story.redesign-review) | `story.redesign-review#approved` | 委托客户 · 客户定稿确认单 | [`confirmConfirmationFinalApproval`](../delivery/release/openapi.json#/paths/~1final-approval-requests~1%7BfinalApprovalRequestId%7D~1final-approvals/post) · `ev:confirm-final-approval` |
| <a id="journey-journey.redesign-step-14"></a>14 | 官网改版委托 · [定稿后结清尾款](story.md#story-story.redesign-balance) | `story.redesign-balance#balance-request` | 设计方 · 尾款结算单 | [`requestRequestBalance`](../delivery/release/openapi.json#/paths/~1website-redesigns~1%7BcontractId%7D~1balances/post) · `ev:request-balance` |
| <a id="journey-journey.redesign-step-15"></a>15 | 官网改版委托 · [定稿后结清尾款](story.md#story-story.redesign-balance) | `story.redesign-balance#balance-received` | 委托客户 · 尾款到账凭证 | [`confirmConfirmationBalance`](../delivery/release/openapi.json#/paths/~1balance-requests~1%7BbalanceRequestId%7D~1balances/post) · `ev:confirm-balance` |
| <a id="journey-journey.redesign-step-16"></a>16 | 官网改版委托 · [结清后交付可编辑源文件](story.md#story-story.redesign-files) | `story.redesign-files#files-request` | 委托客户 · 源文件交付要求 | [`requestRequestSourceFile`](../delivery/release/openapi.json#/paths/~1website-redesigns~1%7BcontractId%7D~1source-files/post) · `ev:request-source-file` |
| <a id="journey-journey.redesign-step-17"></a>17 | 官网改版委托 · [结清后交付可编辑源文件](story.md#story-story.redesign-files) | `story.redesign-files#files-delivered` | 设计方 · 源文件交付记录 | [`confirmConfirmationSourceFile`](../delivery/release/openapi.json#/paths/~1source-file-requests~1%7BsourceFileRequestId%7D~1source-files/post) · `ev:confirm-source-file` |

#### 端到端分幕总览

| 幕 | 短故事 | 上下文 | 步数 | 关键产出凭证 | 移交目标 |
| --- | --- | --- | --- | --- | --- |
| 1 | 询价与报价 | 改版询价与排期 | 2 | 改版报价与排期单 | 第 2 幕 |
| 2 | 签约并支付定金 | 官网改版委托 | 3 | 定金到账凭证 | 第 3 幕 |
| 3 | 定金到账后提交首稿 | 官网改版委托 | 2 | 设计稿送审记录 | 第 4 幕 |
| 4 | 两轮免费大改与定稿 | 官网改版委托 | 6 | 客户定稿确认单 | 第 5 幕 |
| 5 | 定稿后结清尾款 | 官网改版委托 | 2 | 尾款到账凭证（尾款实收额（分） ¥10,000\.00） | 第 6 幕 |
| 6 | 结清后交付可编辑源文件 | 官网改版委托 | 2 | 源文件交付记录 | — |

<details>
<summary>第 1 幕 · 询价与报价</summary>

#### 1. 询价客户提交《官网改版需求单》

2026年12月1日 09:00 UTC\+08:00 · 询价客户（委托企业） → 报价设计方（设计工作室）

[`openRfpRedesignBrief`](../delivery/release/openapi.json#/paths/~1redesign-briefs/post) · `ev:open-redesign-brief`

模拟演练中，12月1日9时，询价客户向报价设计方提交《官网改版需求单》，希望重新设计官网首页和产品页，取得可编辑源文件。客户希望33小时内收到报价和排期，最晚到12月2日18时。

##### 官网改版需求单

- 需求提出时间：2026年12月1日 09:00 UTC\+08:00
- 期望报价用时：33h
- 改版需求：官网首页和产品页改版设计，交付可编辑源文件
- 期望答复截止时间：2026年12月2日 10:00 UTC（按「官网改版需求单的截止时间按本次约定的时长计算」自动核算）

> **协同待办**：待报价设计方于2026年12月2日 10:00 UTC前接续改版报价与排期单。

#### 2. 报价设计方报价《改版报价与排期单》

2026年12月2日 10:00 UTC\+08:00 · 报价设计方（设计工作室） → 询价客户（委托企业）

[`proposeProposalRedesignQuote`](../delivery/release/openapi.json#/paths/~1redesign-briefs~1%7BbriefId%7D~1redesign-quotes/post) · `ev:propose-redesign-quote`

- **承接第 1 幕第 1 步**：询价客户提交《官网改版需求单》

模拟演练中，12月2日10时，报价设计方依据《官网改版需求单》向询价客户发出《改版报价与排期单》。两个页面合计报价20,000元，拟于12月11日18时前交稿，本次报价有效56小时，截止到12月4日18时。

##### 改版报价与排期单

- 改版报价（分）：2000000
- 报价发出时间：2026年12月2日 10:00 UTC\+08:00
- 拟交稿时间：2026年12月11日 18:00 UTC\+08:00
- 本次报价有效时长：56h
- 报价有效期截止时间：2026年12月4日 10:00 UTC（按「改版报价与排期单的截止时间按本次约定的时长计算」自动核算）

> **协同待办**：待询价客户接续官网改版合同。

</details>

<details>
<summary>第 2 幕 · 签约并支付定金</summary>

#### 1. 询价客户签署《官网改版合同》

2026年12月3日 09:00 UTC\+08:00 · 询价客户（委托企业） → 报价设计方（设计工作室）

[`sign-from-proposal.redesign-quoteAgreementWebsiteRedesign`](../delivery/release/openapi.json#/paths/~1redesign-quotes~1%7BredesignQuoteId%7D~1website-redesigns/post) · `ev:sign-website-redesign`

- **承接第 1 幕第 2 步**：报价设计方报价《改版报价与排期单》

模拟演练中，12月3日9时，询价客户接受《改版报价与排期单》，作为委托客户与设计方签署《官网改版合同》，约定首页和产品页设计及源文件总价20,000元，12月11日18时前交稿。客户先付一半定金，设计方再开工，最多免费大改两轮，客户确认定稿并结清尾款后交源文件。客户中途取消，定金不退，设计方延期交稿则按天扣尾款。

##### 官网改版合同

- 合同总价（分）：¥20,000\.00
- 约定交稿截止时间：2026年12月11日 18:00 UTC\+08:00
- 签约时间：2026年12月3日 09:00 UTC\+08:00
- 约定改版范围：官网首页和产品页改版设计，交付可编辑源文件

> **协同待办**：待设计方接续定金付款通知。

#### 2. 设计方发出《定金付款通知》

2026年12月3日 09:30 UTC\+08:00 · 设计方（设计工作室） → 委托客户（委托企业）

[`requestRequestDeposit`](../delivery/release/openapi.json#/paths/~1website-redesigns~1%7BcontractId%7D~1deposits/post) · `ev:request-deposit`

- **承接第 2 幕第 1 步**：询价客户签署《官网改版合同》

模拟演练中，12月3日9时30分，设计方依据《官网改版合同》向委托客户发出《定金付款通知》。定金为总价的一半，即10,000元，本次通知给出32小时30分钟的付款时间，截止到12月4日18时。

##### 定金付款通知

- 发起时间：2026年12月3日 09:30 UTC\+08:00
- 本次定金付款时限：32h30m
- 应付定金（分）：1000000（按「定金为合同总价的一半」自动核算）
- 履约截止时间：2026年12月4日 10:00 UTC（按「定金付款通知的截止时间按本次约定的时长计算」自动核算）

> **协同待办**：待委托客户于2026年12月4日 10:00 UTC前接续定金到账凭证。

#### 3. 委托客户支付《定金到账凭证》

2026年12月3日 11:00 UTC\+08:00 · 委托客户（委托企业） → 设计方（设计工作室）

[`confirmConfirmationDeposit`](../delivery/release/openapi.json#/paths/~1deposit-requests~1%7BdepositRequestId%7D~1deposits/post) · `ev:confirm-deposit`

- **承接第 2 幕第 2 步**：设计方发出《定金付款通知》

模拟演练中，委托客户按照《定金付款通知》向设计方支付定金，并提供《定金到账凭证》。12月3日11时，设计方核对入账记录，实收10,000元，定金已付清。

##### 定金到账凭证

- 定金实收额（分）：1000000
- 定金到账时间：2026年12月3日 11:00 UTC\+08:00

> **协同待办**：待委托客户接续设计稿交付要求。

</details>

<details>
<summary>第 3 幕 · 定金到账后提交首稿</summary>

#### 1. 委托客户要求交稿《设计稿交付要求》

2026年12月3日 11:30 UTC\+08:00 · 委托客户（委托企业） → 设计方（设计工作室）

[`requestRequestDesignDraft`](../delivery/release/openapi.json#/paths/~1website-redesigns~1%7BcontractId%7D~1design-drafts/post) · `ev:request-design-draft`

- **承接第 2 幕第 3 步**：委托客户支付《定金到账凭证》

模拟演练中，委托客户凭《定金到账凭证》向设计方发出《设计稿交付要求》。按《官网改版合同》，首页和产品页的首稿最晚应在 12 月 11 日 18 时送审。

##### 设计稿交付要求

- 发起时间：2026年12月3日 11:30 UTC\+08:00
- 履约截止时间：2026年12月11日 10:00 UTC（按「首稿须在合同约定的交稿时间前送审」自动核算）

> **协同待办**：待设计方于2026年12月11日 10:00 UTC前接续设计稿送审记录。

#### 2. 设计方提交首稿《设计稿送审记录》

2026年12月10日 15:00 UTC\+08:00 · 设计方（设计工作室） → 委托客户（委托企业）

[`confirmConfirmationDesignDraft`](../delivery/release/openapi.json#/paths/~1design-draft-requests~1%7BdesignDraftRequestId%7D~1design-drafts/post) · `ev:confirm-design-draft`

- **承接第 3 幕第 1 步**：委托客户要求交稿《设计稿交付要求》

12 月 10 日，设计方按《设计稿交付要求》将首页和产品页的首稿交给委托客户。双方在《设计稿送审记录》中把这份稿件记为 V1。

##### 设计稿送审记录

- 设计稿送审时间：2026年12月10日 15:00 UTC\+08:00
- 送审版本：V1

> **协同待办**：待委托客户接续免费大改要求。

</details>

<details>
<summary>第 4 幕 · 两轮免费大改与定稿</summary>

#### 1. 委托客户提出修改《免费大改要求》

2026年12月10日 16:00 UTC\+08:00 · 委托客户（委托企业） → 设计方（设计工作室）

[`requestRequestMajorRevision`](../delivery/release/openapi.json#/paths/~1website-redesigns~1%7BcontractId%7D~1major-revisions/post) · `ev:request-major-revision`

- **承接第 3 幕第 2 步**：设计方提交首稿《设计稿送审记录》

委托客户审阅《设计稿送审记录》中的 V1，要求把首页的产品入口放在更醒目的位置。双方约定第一轮免费大改在 24 小时内完成。

##### 免费大改要求

- 免费大改轮次：1
- 发起时间：2026年12月10日 16:00 UTC\+08:00
- 本轮大改意见：突出首页的产品入口
- 本轮改稿时限：24h
- 履约截止时间：2026年12月11日 08:00 UTC（按「免费大改要求的截止时间按本次约定的时长计算」自动核算）

> **协同待办**：待设计方于2026年12月11日 08:00 UTC前接续修订稿送审记录。

#### 2. 设计方送审《修订稿送审记录》

2026年12月11日 14:00 UTC\+08:00 · 设计方（设计工作室） → 委托客户（委托企业）

[`confirmConfirmationMajorRevision`](../delivery/release/openapi.json#/paths/~1major-revision-requests~1%7BmajorRevisionRequestId%7D~1major-revisions/post) · `ev:confirm-major-revision`

- **承接第 4 幕第 1 步**：委托客户提出修改《免费大改要求》

设计方按照第一轮《免费大改要求》调整首页，12 月 11 日 14 时提交 V2。委托客户收到这版《修订稿送审记录》。

##### 修订稿送审记录

- 修订稿送审时间：2026年12月11日 14:00 UTC\+08:00
- 修订稿版本：V2

> **协同待办**：待委托客户接续免费大改要求。

#### 3. 委托客户提出修改《免费大改要求》

2026年12月11日 15:00 UTC\+08:00 · 委托客户（委托企业） → 设计方（设计工作室）

[`requestRequestMajorRevision`](../delivery/release/openapi.json#/paths/~1website-redesigns~1%7BcontractId%7D~1major-revisions/post) · `ev:request-major-revision`

- **承接第 4 幕第 2 步**：设计方送审《修订稿送审记录》

委托客户核对 V2 的《修订稿送审记录》，提出在产品页增加规格对比区。双方约定第二轮免费大改也在 24 小时内完成。

##### 免费大改要求

- 免费大改轮次：2
- 发起时间：2026年12月11日 15:00 UTC\+08:00
- 本轮大改意见：在产品页增加规格对比区
- 本轮改稿时限：24h
- 履约截止时间：2026年12月12日 07:00 UTC（按「免费大改要求的截止时间按本次约定的时长计算」自动核算）

> **协同待办**：待设计方于2026年12月12日 07:00 UTC前接续修订稿送审记录。

#### 4. 设计方送审《修订稿送审记录》

2026年12月12日 10:00 UTC\+08:00 · 设计方（设计工作室） → 委托客户（委托企业）

[`confirmConfirmationMajorRevision`](../delivery/release/openapi.json#/paths/~1major-revision-requests~1%7BmajorRevisionRequestId%7D~1major-revisions/post) · `ev:confirm-major-revision`

- **承接第 4 幕第 3 步**：委托客户提出修改《免费大改要求》

设计方根据第二轮《免费大改要求》补上规格对比区，向委托客户提交 V3。《修订稿送审记录》载明交付时间为 12 月 12 日 10 时。

##### 修订稿送审记录

- 修订稿送审时间：2026年12月12日 10:00 UTC\+08:00
- 修订稿版本：V3

> **协同待办**：待设计方接续定稿确认请求。

#### 5. 设计方提请定稿《定稿确认请求》

2026年12月12日 10:30 UTC\+08:00 · 设计方（设计工作室） → 委托客户（委托企业）

[`requestRequestFinalApproval`](../delivery/release/openapi.json#/paths/~1website-redesigns~1%7BcontractId%7D~1final-approvals/post) · `ev:request-final-approval`

- **承接第 4 幕第 4 步**：设计方送审《修订稿送审记录》

设计方依据《修订稿送审记录》向委托客户发出《定稿确认请求》。这次送审的是 V3，请客户在 48 小时内明确答复。

##### 定稿确认请求

- 发起时间：2026年12月12日 10:30 UTC\+08:00
- 本次审阅时限：48h
- 提请定稿版本：V3
- 履约截止时间：2026年12月14日 02:30 UTC（按「定稿确认请求的截止时间按本次约定的时长计算」自动核算）

> **协同待办**：待委托客户于2026年12月14日 02:30 UTC前接续客户定稿确认单。

#### 6. 委托客户确认定稿《客户定稿确认单》

2026年12月12日 17:00 UTC\+08:00 · 委托客户（委托企业） → 设计方（设计工作室）

[`confirmConfirmationFinalApproval`](../delivery/release/openapi.json#/paths/~1final-approval-requests~1%7BfinalApprovalRequestId%7D~1final-approvals/post) · `ev:confirm-final-approval`

- **承接第 4 幕第 5 步**：设计方提请定稿《定稿确认请求》

委托客户核对《定稿确认请求》中的首页和产品页，确认 V3 可以定稿。12 月 12 日 17 时，客户向设计方出具《客户定稿确认单》。

##### 客户定稿确认单

- 客户确认定稿时间：2026年12月12日 17:00 UTC\+08:00
- 客户确认版本：V3

> **协同待办**：待设计方接续尾款结算单。

</details>

<details>
<summary>第 5 幕 · 定稿后结清尾款</summary>

#### 1. 设计方结算《尾款结算单》

2026年12月13日 09:00 UTC\+08:00 · 设计方（设计工作室） → 委托客户（委托企业）

[`requestRequestBalance`](../delivery/release/openapi.json#/paths/~1website-redesigns~1%7BcontractId%7D~1balances/post) · `ev:request-balance`

- **承接第 4 幕第 6 步**：委托客户确认定稿《客户定稿确认单》

设计方收到《客户定稿确认单》后核对《定金到账凭证》，合同总价 2 万元，已收定金 1 万元。本次首稿按期交付，延期扣减为零，设计方发出《尾款结算单》，请客户在 48 小时内支付余下的 1 万元。

##### 尾款结算单

- 延期扣减额（分）：¥0\.00
- 发起时间：2026年12月13日 09:00 UTC\+08:00
- 本次尾款支付时限：48h
- 应结尾款（分）：1000000（按「应付尾款为总价扣除实收定金和核定的延期扣减额」自动核算）
- 履约截止时间：2026年12月15日 01:00 UTC（按「尾款结算单的截止时间按本次约定的时长计算」自动核算）

> **协同待办**：待委托客户于2026年12月15日 01:00 UTC前接续尾款到账凭证。

#### 2. 委托客户结清《尾款到账凭证》

2026年12月13日 12:00 UTC\+08:00 · 委托客户（委托企业） → 设计方（设计工作室）

[`confirmConfirmationBalance`](../delivery/release/openapi.json#/paths/~1balance-requests~1%7BbalanceRequestId%7D~1balances/post) · `ev:confirm-balance`

- **承接第 5 幕第 1 步**：设计方结算《尾款结算单》

委托客户按《尾款结算单》付清余款。设计方核对《尾款到账凭证》，12 月 13 日 12 时实收 1 万元。

##### 尾款到账凭证

- 尾款实收额（分）：¥10,000\.00
- 尾款到账时间：2026年12月13日 12:00 UTC\+08:00

> **协同待办**：待委托客户接续源文件交付要求。

</details>

<details open>
<summary>第 6 幕 · 结清后交付可编辑源文件</summary>

#### 1. 委托客户要求交付《源文件交付要求》

2026年12月13日 13:00 UTC\+08:00 · 委托客户（委托企业） → 设计方（设计工作室）

[`requestRequestSourceFile`](../delivery/release/openapi.json#/paths/~1website-redesigns~1%7BcontractId%7D~1source-files/post) · `ev:request-source-file`

- **承接第 5 幕第 2 步**：委托客户结清《尾款到账凭证》

委托客户凭《尾款到账凭证》向设计方发出《源文件交付要求》。双方约定在 24 小时内交付 V3 的首页和产品页源文件。

##### 源文件交付要求

- 发起时间：2026年12月13日 13:00 UTC\+08:00
- 本次交付时限：24h
- 履约截止时间：2026年12月14日 05:00 UTC（按「源文件交付要求的截止时间按本次约定的时长计算」自动核算）

> **协同待办**：待设计方于2026年12月14日 05:00 UTC前接续源文件交付记录。

#### 2. 设计方交付《源文件交付记录》

2026年12月14日 09:00 UTC\+08:00 · 设计方（设计工作室） → 委托客户（委托企业）

[`confirmConfirmationSourceFile`](../delivery/release/openapi.json#/paths/~1source-file-requests~1%7BsourceFileRequestId%7D~1source-files/post) · `ev:confirm-source-file`

- **承接第 6 幕第 1 步**：委托客户要求交付《源文件交付要求》

设计方按《源文件交付要求》交付可编辑的首页和产品页设计文件。双方核对《源文件交付记录》，清单包含首页和产品页的 V3 文件各一份。

##### 源文件交付记录

- 源文件交付时间：2026年12月14日 09:00 UTC\+08:00
- 源文件清单：首页\-V3\.fig、产品页\-V3\.fig

</details>
