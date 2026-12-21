# 端到端旅程

[业务故事](story.md) · [交互地图](../delivery/release/interaction-map.json) · [OpenAPI](../delivery/release/openapi.json)

## 正常端到端旅程

<a id="journey-insured-pickup"></a>

### 院外取药：一张处方、三份约定、两笔分担

起点故事 [`pharmacy-purchase`](story.md#story-pharmacy-purchase)

- 角色绑定 `pharmacy-purchase#proof` → [`claim-processing#settled`](story.md#story-claim-processing) · `agreement-input` ← `pharmacy-agreement#agreement` · `coverage-input` ← `coverage`

```mermaid
flowchart TD
  s1["1. 申报药店 · 定点药店医保服务协议"]
  s2["2. 门诊患者 · 门诊挂号单"]
  s1 --> s2
  s3["3. 医疗机构 · 检查缴费单"]
  s2 --> s3
  s4["4. 门诊患者 · 检查费回执"]
  s3 --> s4
  s5["5. 门诊患者 · 检查申请"]
  s4 --> s5
  s6["6. 医疗机构 · 检查报告"]
  s5 --> s6
  s7["7. 门诊患者 · 处方送审单"]
  s6 --> s7
  s8["8. 医疗机构 · 药师审方意见"]
  s7 --> s8
  s9["9. 门诊患者 · 处方外配申请"]
  s8 --> s9
  s10["10. 医疗机构 · 外配流转回执"]
  s9 --> s10
  s11["11. 参保购药人 · 外配购药单"]
  s10 --> s11
  s12["12. 参保购药人 · 到店核验申请"]
  s11 --> s12
  s13["13. 售药方 · 药店复核意见"]
  s12 --> s13
  s14["14. 参保购药人 · 费用分担申请"]
  s13 --> s14
  s15["15. 申报药店 · 医保费用申报"]
  s14 --> s15
  s16["16. 医保结算方 · 医保结算回执"]
  s15 --> s16
  s17["17. 售药方 · 个人缴费单"]
  s16 --> s17
  s18["18. 参保购药人 · 个人支付回执"]
  s17 --> s18
  s19["19. 参保购药人 · 到店取药申请"]
  s18 --> s19
  s20["20. 售药方 · 药店发药回执"]
  s19 --> s20
```

| 步骤 | 上下文与故事 | 步骤引用 | 执行方与凭证 | operationId 与 HAL rel |
| --- | --- | --- | --- | --- |
| <a id="journey-insured-pickup-step-1"></a>1 | 定点医保结算 · [定点药店与经办机构约定结算服务](story.md#story-pharmacy-agreement) | `pharmacy-agreement#agreement` | 申报药店 · 定点药店医保服务协议 | [`signContractInsurance`](../delivery/release/openapi.json#/paths/~1insurances/post) · `ev:sign-insurance` |
| <a id="journey-insured-pickup-step-2"></a>2 | 门诊诊疗服务 · [医院审方后将处方流转至指定药店](story.md#story-external-visit) | `external-visit#visit` | 门诊患者 · 门诊挂号单 | [`signContractVisit`](../delivery/release/openapi.json#/paths/~1visits/post) · `ev:sign-visit` |
| <a id="journey-insured-pickup-step-3"></a>3 | 门诊诊疗服务 · [医院审方后将处方流转至指定药店](story.md#story-external-visit) | `external-visit#exam-fee` | 医疗机构 · 检查缴费单 | [`requestRequestExamFee`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam-fee/post) · `ev:request-exam-fee` |
| <a id="journey-insured-pickup-step-4"></a>4 | 门诊诊疗服务 · [医院审方后将处方流转至指定药店](story.md#story-external-visit) | `external-visit#exam-paid` | 门诊患者 · 检查费回执 | [`confirmConfirmationExamFee`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam-fee~1confirmation/post) · `ev:confirm-exam-fee` |
| <a id="journey-insured-pickup-step-5"></a>5 | 门诊诊疗服务 · [医院审方后将处方流转至指定药店](story.md#story-external-visit) | `external-visit#exam` | 门诊患者 · 检查申请 | [`requestRequestExam`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam/post) · `ev:request-exam` |
| <a id="journey-insured-pickup-step-6"></a>6 | 门诊诊疗服务 · [医院审方后将处方流转至指定药店](story.md#story-external-visit) | `external-visit#report` | 医疗机构 · 检查报告 | [`confirmConfirmationExam`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam~1confirmation/post) · `ev:confirm-exam` |
| <a id="journey-insured-pickup-step-7"></a>7 | 门诊诊疗服务 · [医院审方后将处方流转至指定药店](story.md#story-external-visit) | `external-visit#review` | 门诊患者 · 处方送审单 | [`requestRequestReview`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1review/post) · `ev:request-review` |
| <a id="journey-insured-pickup-step-8"></a>8 | 门诊诊疗服务 · [医院审方后将处方流转至指定药店](story.md#story-external-visit) | `external-visit#reviewed` | 医疗机构 · 药师审方意见 | [`confirmConfirmationReview`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1review~1confirmation/post) · `ev:confirm-review` |
| <a id="journey-insured-pickup-step-9"></a>9 | 门诊诊疗服务 · [医院审方后将处方流转至指定药店](story.md#story-external-visit) | `external-visit#transfer` | 门诊患者 · 处方外配申请 | [`requestRequestTransfer`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1transfer/post) · `ev:request-transfer` |
| <a id="journey-insured-pickup-step-10"></a>10 | 门诊诊疗服务 · [医院审方后将处方流转至指定药店](story.md#story-external-visit) | `external-visit#transferred` | 医疗机构 · 外配流转回执 | [`confirmConfirmationTransfer`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1transfer~1confirmation/post) · `ev:confirm-transfer` |
| <a id="journey-insured-pickup-step-11"></a>11 | 院外购药 · [药店复核、医保分担与个人缴费后发药](story.md#story-pharmacy-purchase) | `pharmacy-purchase#purchase` | 参保购药人 · 外配购药单 | [`signContractPurchase`](../delivery/release/openapi.json#/paths/~1purchases/post) · `ev:sign-purchase` |
| <a id="journey-insured-pickup-step-12"></a>12 | 院外购药 · [药店复核、医保分担与个人缴费后发药](story.md#story-pharmacy-purchase) | `pharmacy-purchase#verify` | 参保购药人 · 到店核验申请 | [`requestRequestVerification`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1verification/post) · `ev:request-verification` |
| <a id="journey-insured-pickup-step-13"></a>13 | 院外购药 · [药店复核、医保分担与个人缴费后发药](story.md#story-pharmacy-purchase) | `pharmacy-purchase#verified` | 售药方 · 药店复核意见 | [`confirmConfirmationVerification`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1verification~1confirmation/post) · `ev:confirm-verification` |
| <a id="journey-insured-pickup-step-14"></a>14 | 院外购药 · [药店复核、医保分担与个人缴费后发药](story.md#story-pharmacy-purchase) | `pharmacy-purchase#coverage` | 参保购药人 · 费用分担申请 | [`requestRequestCoverage`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1coverage/post) · `ev:request-coverage` |
| <a id="journey-insured-pickup-step-15"></a>15 | 定点医保结算 · [医保经办机构核定基金支付额](story.md#story-claim-processing) | `pharmacy-purchase/@proof/claim-processing#claim` | 申报药店 · 医保费用申报 | [`requestRequestClaim`](../delivery/release/openapi.json#/paths/~1insurances~1%7BcontractId%7D~1claims/post) · `ev:request-claim` |
| <a id="journey-insured-pickup-step-16"></a>16 | 定点医保结算 · [医保经办机构核定基金支付额](story.md#story-claim-processing) | `pharmacy-purchase/@proof/claim-processing#settled` | 医保结算方 · 医保结算回执 | [`confirmConfirmationClaim`](../delivery/release/openapi.json#/paths/~1claim-requests~1%7BclaimRequestId%7D~1confirmation/post) · `ev:confirm-claim` |
| <a id="journey-insured-pickup-step-17"></a>17 | 院外购药 · [药店复核、医保分担与个人缴费后发药](story.md#story-pharmacy-purchase) | `pharmacy-purchase#copay` | 售药方 · 个人缴费单 | [`requestRequestCopay`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1copay/post) · `ev:request-copay` |
| <a id="journey-insured-pickup-step-18"></a>18 | 院外购药 · [药店复核、医保分担与个人缴费后发药](story.md#story-pharmacy-purchase) | `pharmacy-purchase#paid` | 参保购药人 · 个人支付回执 | [`confirmConfirmationCopay`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1copay~1confirmation/post) · `ev:confirm-copay` |
| <a id="journey-insured-pickup-step-19"></a>19 | 院外购药 · [药店复核、医保分担与个人缴费后发药](story.md#story-pharmacy-purchase) | `pharmacy-purchase#collect` | 参保购药人 · 到店取药申请 | [`requestRequestDispense`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1dispense/post) · `ev:request-dispense` |
| <a id="journey-insured-pickup-step-20"></a>20 | 院外购药 · [药店复核、医保分担与个人缴费后发药](story.md#story-pharmacy-purchase) | `pharmacy-purchase#issued` | 售药方 · 药店发药回执 | [`confirmConfirmationDispense`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1dispense~1confirmation/post) · `ev:confirm-dispense` |

#### 端到端分幕总览

| 幕 | 短故事 | 上下文 | 步数 | 关键产出凭证 | 移交目标 |
| --- | --- | --- | --- | --- | --- |
| 1 | 定点药店与经办机构约定结算服务 | 定点医保结算 | 1 | 定点药店医保服务协议 | 第 4 幕 |
| 2 | 医院审方后将处方流转至指定药店 | 门诊诊疗服务 | 9 | 外配流转回执 | 第 3 幕 |
| 3 | 药店复核、医保分担与个人缴费后发药 | 院外购药 | 8 | 费用分担申请、药店发药回执 | 第 4 幕 |
| 4 | 医保经办机构核定基金支付额（pharmacy\-purchase/@proof/） | 定点医保结算 | 2 | 医保结算回执 | 第 3 幕 |

<details>
<summary>第 1 幕 · 定点药店与经办机构约定结算服务</summary>

#### 1. 申报药店签订《定点药店医保服务协议》

2026年6月8日 07:00 UTC\+08:00 · 申报药店（定点零售药店） → 医保结算方（医保经办机构）

[`signContractInsurance`](../delivery/release/openapi.json#/paths/~1insurances/post) · `ev:sign-insurance`

定点药店 STORE\-A 与医保经办机构已签订服务协议 AGR\-01。这是药店的申报依据，不是患者的购药单。

##### 定点药店医保服务协议

- 成立时间：2026年6月8日 07:00 UTC\+08:00
- 协议号：AGR\-01
- 定点药店编码：STORE\-A

> **协同待办**：待申报药店接续医保费用申报。

</details>

<details>
<summary>第 2 幕 · 医院审方后将处方流转至指定药店</summary>

#### 1. 门诊患者挂号《门诊挂号单》

2026年6月8日 08:00 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`signContractVisit`](../delivery/release/openapi.json#/paths/~1visits/post) · `ev:sign-visit`

医院受理挂号，患者取得就诊号 V\-04。这次门诊的检查和药房单据都归入这次挂号。

##### 门诊挂号单

- 挂号受理时间：2026年6月8日 08:00 UTC\+08:00
- 就诊号：V\-04

> **协同待办**：待医疗机构接续检查缴费单。

#### 2. 医疗机构开具《检查缴费单》

2026年6月8日 08:12 UTC\+08:00 · 医疗机构（接诊医院） → 门诊患者（登记就诊人）

[`requestRequestExamFee`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam-fee/post) · `ev:request-exam-fee`

- **承接第 2 幕第 1 步**：门诊患者挂号《门诊挂号单》

接诊医师开出检查单 EX\-04，医院据此向患者开具检查缴费单。

##### 检查缴费单

- 发起时间：2026年6月8日 08:12 UTC\+08:00
- 检查单号：EX\-04
- 演练截止时间：2026年6月8日 02:12 UTC（按「检查缴费单的演练时限为两小时」自动核算）

> **协同待办**：待门诊患者于2026年6月8日 02:12 UTC前接续检查费回执。

#### 3. 门诊患者出示《检查费回执》

2026年6月8日 08:15 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`confirmConfirmationExamFee`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam-fee~1confirmation/post) · `ev:confirm-exam-fee`

- **承接第 2 幕第 2 步**：医疗机构开具《检查缴费单》

患者支付检查费，出示回执 E\-PAY\-04。这笔钱只对应检查单 EX\-04。

##### 检查费回执

- 确认时间：2026年6月8日 08:15 UTC\+08:00
- 缴费回执号：E\-PAY\-04
- 检查单号：EX\-04（按「检查费回执沿用检查缴费单的检查单号」自动核算）

> **协同待办**：待门诊患者接续检查申请。

#### 4. 门诊患者申请《检查申请》

2026年6月8日 08:20 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`requestRequestExam`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam/post) · `ev:request-exam`

- **承接第 2 幕第 3 步**：门诊患者出示《检查费回执》

患者凭检查费回执到检查科室报到，科室核对检查单号 EX\-04。

##### 检查申请

- 发起时间：2026年6月8日 08:20 UTC\+08:00
- 检查单号：EX\-04
- 演练截止时间：2026年6月8日 02:20 UTC（按「检查申请的演练时限为两小时」自动核算）

> **协同待办**：待医疗机构于2026年6月8日 02:20 UTC前接续检查报告。

#### 5. 医疗机构签发《检查报告》

2026年6月8日 09:00 UTC\+08:00 · 医疗机构（接诊医院） → 门诊患者（登记就诊人）

[`confirmConfirmationExam`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam~1confirmation/post) · `ev:confirm-exam`

- **承接第 2 幕第 4 步**：门诊患者申请《检查申请》

检查科室签发报告 R\-04，患者回到诊室请医师看报告。

##### 检查报告

- 确认时间：2026年6月8日 09:00 UTC\+08:00
- 报告号：R\-04
- 检查单号：EX\-04（按「检查报告沿用检查申请的检查单号」自动核算）

> **协同待办**：待门诊患者接续处方送审单。

#### 6. 门诊患者送审《处方送审单》

2026年6月8日 09:15 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`requestRequestReview`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1review/post) · `ev:request-review`

- **承接第 2 幕第 5 步**：医疗机构签发《检查报告》

医师根据报告记录诊断 D\-04，开具处方 RX\-04。患者持医师签发的处方交药师审核。

##### 处方送审单

- 发起时间：2026年6月8日 09:15 UTC\+08:00
- 诊断记录号：D\-04
- 处方号：RX\-04
- 演练截止时间：2026年6月8日 03:15 UTC（按「处方送审单的演练时限为两小时」自动核算）

> **协同待办**：待医疗机构于2026年6月8日 03:15 UTC前接续药师审方意见。

#### 7. 医疗机构签署《药师审方意见》

2026年6月8日 09:21 UTC\+08:00 · 医疗机构（接诊医院） → 门诊患者（登记就诊人）

[`confirmConfirmationReview`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1review~1confirmation/post) · `ev:confirm-review`

- **承接第 2 幕第 6 步**：门诊患者送审《处方送审单》

医院药师审核通过 RX\-04。患者选择外配，不再由院内药房收费发药。

##### 药师审方意见

- 确认时间：2026年6月8日 09:21 UTC\+08:00
- 审核通过：是
- 选择外配：是
- 药师签章记录号：S\-04
- 处方号：RX\-04（按「药师审方意见沿用处方送审单的处方号」自动核算）

> **协同待办**：待门诊患者接续处方外配申请。

#### 8. 门诊患者申请《处方外配申请》

2026年6月8日 09:22 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`requestRequestTransfer`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1transfer/post) · `ev:request-transfer`

- **承接第 2 幕第 7 步**：医疗机构签署《药师审方意见》

患者确认外配，选择定点药店 STORE\-A。

##### 处方外配申请

- 发起时间：2026年6月8日 09:22 UTC\+08:00
- 定点药店编码：STORE\-A
- 处方号：RX\-04
- 演练截止时间：2026年6月8日 03:22 UTC（按「处方外配申请的演练时限为两小时」自动核算）

> **协同待办**：待医疗机构于2026年6月8日 03:22 UTC前接续外配流转回执。

#### 9. 医疗机构登记《外配流转回执》

2026年6月8日 09:24 UTC\+08:00 · 医疗机构（接诊医院） → 门诊患者（登记就诊人）

[`confirmConfirmationTransfer`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1transfer~1confirmation/post) · `ev:confirm-transfer`

- **承接第 2 幕第 8 步**：门诊患者申请《处方外配申请》

医院经电子处方中心流转处方，留存流水 TRACE\-04。流转完成不等于患者已经取药。

##### 外配流转回执

- 确认时间：2026年6月8日 09:24 UTC\+08:00
- 电子处方流转流水号：TRACE\-04
- 定点药店编码：STORE\-A（按「外配流转回执沿用处方外配申请的定点药店编码」自动核算）
- 处方号：RX\-04（按「外配流转回执沿用处方外配申请的处方号」自动核算）

> **协同待办**：待参保购药人接续外配购药单。

</details>

<details open>
<summary>第 3 幕 · 药店复核、医保分担与个人缴费后发药</summary>

#### 1. 参保购药人确认《外配购药单》

2026年6月8日 09:45 UTC\+08:00 · 参保购药人（登记就诊人） → 售药方（定点零售药店）

[`signContractPurchase`](../delivery/release/openapi.json#/paths/~1purchases/post) · `ev:sign-purchase`

- **承接第 2 幕第 9 步**：医疗机构登记《外配流转回执》

购药人到 STORE\-A，药店核对医院外配回执及处方号 RX\-04，双方确认购药单。

##### 外配购药单

- 外配回执编号：《外配流转回执》
- 成立时间：2026年6月8日 09:45 UTC\+08:00
- 定点药店编码：STORE\-A
- 处方号：RX\-04

> **协同待办**：待参保购药人接续到店核验申请。

#### 2. 参保购药人提交《到店核验申请》

2026年6月8日 09:46 UTC\+08:00 · 参保购药人（登记就诊人） → 售药方（定点零售药店）

[`requestRequestVerification`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1verification/post) · `ev:request-verification`

- **承接第 3 幕第 1 步**：参保购药人确认《外配购药单》

购药人出示本人医保就医凭证，请药店核验身份和外配处方。

##### 到店核验申请

- 发起时间：2026年6月8日 09:46 UTC\+08:00
- 演练截止时间：2026年6月8日 03:46 UTC（按「到店核验申请的演练时限为两小时」自动核算）
- 处方号：RX\-04（按「药店按购药单上的处方号复核」自动核算）

> **协同待办**：待售药方于2026年6月8日 03:46 UTC前接续药店复核意见。

#### 3. 售药方签署《药店复核意见》

2026年6月8日 09:48 UTC\+08:00 · 售药方（定点零售药店） → 参保购药人（登记就诊人）

[`confirmConfirmationVerification`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1verification~1confirmation/post) · `ev:confirm-verification`

- **承接第 3 幕第 2 步**：参保购药人提交《到店核验申请》

药店药师复核通过，留存签章 PH\-04。医院审方意见不能代替这次复核。

##### 药店复核意见

- 确认时间：2026年6月8日 09:48 UTC\+08:00
- 复核通过：是
- 药师签章记录号：PH\-04
- 处方号：RX\-04（按「药店复核意见沿用到店核验申请的处方号」自动核算）

> **协同待办**：待参保购药人接续费用分担申请。

#### 4. 参保购药人申请《费用分担申请》

2026年6月8日 09:50 UTC\+08:00 · 参保购药人（登记就诊人） → 售药方（定点零售药店）

[`requestRequestCoverage`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1coverage/post) · `ev:request-coverage`

- **承接第 3 幕第 3 步**：售药方签署《药店复核意见》

购药人确认药费共 120 元，申请医保结算。不包含已经在医院缴清的检查费。

##### 费用分担申请

- 药费总额（分）：12000
- 发起时间：2026年6月8日 09:50 UTC\+08:00
- 演练截止时间：2026年6月8日 03:50 UTC（按「费用分担申请的演练时限为两小时」自动核算）
- 定点药店编码：STORE\-A（按「申报药店来自购药单」自动核算）
- 处方号：RX\-04（按「分担申请沿用购药单处方号」自动核算）

> **协同待办**：待医保结算方于2026年6月8日 03:50 UTC前接续费用分担凭证（由《医保结算回执》提供）。

#### 5. 售药方开具《个人缴费单》

2026年6月8日 09:53 UTC\+08:00 · 售药方（定点零售药店） → 参保购药人（登记就诊人）

[`requestRequestCopay`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1copay/post) · `ev:request-copay`

- **承接第 4 幕第 2 步**：医保结算方核定《医保结算回执》

药店凭结算回执开单：120 元扣除基金支付的 80 元，个人还应支付 40 元。

##### 个人缴费单

- 费用分担申请编号：《费用分担申请》
- 发起时间：2026年6月8日 09:53 UTC\+08:00
- 个人应付额（分）：4000（按「个人应付为购药总额减去本次核定的基金支付额」自动核算）
- 演练截止时间：2026年6月8日 03:53 UTC（按「个人缴费单的演练时限为两小时」自动核算）

> **协同待办**：待参保购药人于2026年6月8日 03:53 UTC前接续个人支付回执。

#### 6. 参保购药人出示《个人支付回执》

2026年6月8日 09:54 UTC\+08:00 · 参保购药人（登记就诊人） → 售药方（定点零售药店）

[`confirmConfirmationCopay`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1copay~1confirmation/post) · `ev:confirm-copay`

- **承接第 3 幕第 5 步**：售药方开具《个人缴费单》

购药人支付 40 元，出示个人支付回执 CASH\-04。

##### 个人支付回执

- 个人实付额（分）：4000
- 确认时间：2026年6月8日 09:54 UTC\+08:00
- 个人缴费流水号：CASH\-04
- 费用分担申请编号：《费用分担申请》（按「个人支付回执沿用个人缴费单的费用分担申请编号」自动核算）

> **协同待办**：待参保购药人接续到店取药申请。

#### 7. 参保购药人申请《到店取药申请》

2026年6月8日 09:55 UTC\+08:00 · 参保购药人（登记就诊人） → 售药方（定点零售药店）

[`requestRequestDispense`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1dispense/post) · `ev:request-dispense`

- **承接第 3 幕第 6 步**：参保购药人出示《个人支付回执》

购药人凭结清记录申请领取 RX\-04 对应的药品。

##### 到店取药申请

- 发起时间：2026年6月8日 09:55 UTC\+08:00
- 处方号：RX\-04
- 演练截止时间：2026年6月8日 03:55 UTC（按「到店取药申请的演练时限为两小时」自动核算）

> **协同待办**：待售药方于2026年6月8日 03:55 UTC前接续药店发药回执。

#### 8. 售药方交付《药店发药回执》

2026年6月8日 09:58 UTC\+08:00 · 售药方（定点零售药店） → 参保购药人（登记就诊人）

[`confirmConfirmationDispense`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1dispense~1confirmation/post) · `ev:confirm-dispense`

- **承接第 3 幕第 7 步**：参保购药人申请《到店取药申请》

药师核对后交付药品并签章，药店登记处方核销流水 USED\-04。

##### 药店发药回执

- 确认时间：2026年6月8日 09:58 UTC\+08:00
- 处方核销流水号：USED\-04
- 药师签章记录号：DISP\-04
- 处方号：RX\-04（按「药店发药回执沿用到店取药申请的处方号」自动核算）

</details>

<details>
<summary>第 4 幕 · 医保经办机构核定基金支付额（pharmacy-purchase/@proof/）</summary>

#### 1. 申报药店申报《医保费用申报》

2026年6月8日 09:51 UTC\+08:00 · 申报药店（定点零售药店） → 医保结算方（医保经办机构）

[`requestRequestClaim`](../delivery/release/openapi.json#/paths/~1insurances~1%7BcontractId%7D~1claims/post) · `ev:request-claim`

- **承接第 1 幕第 1 步**：申报药店签订《定点药店医保服务协议》
- **承接第 3 幕第 4 步**：参保购药人申请《费用分担申请》

同一家药店以申报方身份，按协议 AGR\-01 申报 RX\-04 对应的 120 元药费。

##### 医保费用申报

- 药费总额（分）：12000
- 费用分担申请编号：《费用分担申请》
- 发起时间：2026年6月8日 09:51 UTC\+08:00
- 定点药店编码：STORE\-A
- 处方号：RX\-04
- 演练截止时间：2026年6月8日 03:51 UTC（按「医保费用申报的演练时限为两小时」自动核算）

> **协同待办**：待医保结算方于2026年6月8日 03:51 UTC前接续医保结算回执。

#### 2. 医保结算方核定《医保结算回执》

2026年6月8日 09:52 UTC\+08:00 · 医保结算方（医保经办机构） → 申报药店（定点零售药店）

[`confirmConfirmationClaim`](../delivery/release/openapi.json#/paths/~1claim-requests~1%7BclaimRequestId%7D~1confirmation/post) · `ev:confirm-claim`

- **承接第 4 幕第 1 步**：申报药店申报《医保费用申报》

医保经办机构核定基金支付 80 元。结算回执 SET\-04 同时作为购药单的费用分担凭证，不表示药店已经收到拨款。

##### 医保结算回执（扮演：费用分担凭证）

- 基金支付额（分）：8000
- 确认时间：2026年6月8日 09:52 UTC\+08:00
- 结算流水号：SET\-04
- 药费总额（分）：12000（按「医保结算回执沿用医保费用申报的药费总额（分）」自动核算）
- 费用分担申请编号：《费用分担申请》（按「医保结算回执沿用医保费用申报的费用分担申请编号」自动核算）
- 处方号：RX\-04（按「医保结算回执沿用医保费用申报的处方号」自动核算）

> **协同待办**：待售药方接续个人缴费单。

</details>
