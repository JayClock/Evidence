# 业务故事

> 业务示例 · 非真实凭证

## 故事列表与分支

- **单次事故财产保单**
  - 核赔通过，按保额封顶打款 \(approved\-claim\-payout\)
  - 初核拒赔，补足票据后复议打款 \(rejected\-and\-reconsidered\-claim\)

## 单次事故财产保单

<a id="story-approved-claim-payout"></a>

### 核赔通过，按保额封顶打款

**业务目标**：逐步核对核赔通过，按保额封顶打款中的单据流转、经办责任与履约依据。

#### 1. 申请理赔方签署《单次事故财产保单》

2026年9月1日 09:00 UTC · 申请理赔方（被保险企业） → 核赔员（保险公司）

[`signContractCoverage`](../delivery/release/openapi.json#/paths/~1coverages/post) · `ev:sign-coverage`

签发财产保险单：免赔 500 元，赔付比例 80%，单次赔付封顶 5000 元。

##### 单次事故财产保单

- 免赔额（分）：50000
- 本次赔付上限（分）：500000
- 险种代码：property\-standard
- 签订时间：2026年9月1日 09:00 UTC
- 赔付比例（百分数）：80（由核赔计算器的「按险种锁定比例」提供）

> **协同待办**：待接续事故报案登记申请、定损核验申请、维修票据核验申请，责任方待明确。

#### 2. 申请理赔方发起《事故报案登记申请》

2026年9月2日 09:00 UTC · 申请理赔方（被保险企业） → 核赔员（保险公司）

[`requestRequestIncidentRegistration`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1incident-registration/post) · `ev:request-incident-registration`

- **承接第 1 步**：申请理赔方签署《单次事故财产保单》

申请人提交事故报案。

##### 事故报案登记申请

- 发起时间：2026年9月2日 09:00 UTC
- 截止时间：2026年9月3日 09:00 UTC（按「事故报案登记申请的办理时限」自动核算）

> **协同待办**：待核赔员于2026年9月3日 09:00 UTC前接续报案凭证回执。

#### 3. 核赔员确认《报案凭证回执》

2026年9月2日 10:00 UTC · 核赔员（保险公司） → 申请理赔方（被保险企业）

[`confirmConfirmationIncidentRegistration`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1incident-registration~1confirmation/post) · `ev:confirm-incident-registration`

- **承接第 2 步**：申请理赔方发起《事故报案登记申请》

保险公司登记报案回执，保留原件编号与出证方。

##### 报案凭证回执

- 事故编号：incident\-001
- 外部材料编号：report\-050
- 确认时间：2026年9月2日 10:00 UTC
- 报案机关或当事人：现场管理员

> **协同待办**：待申请理赔方接续理赔申请。

#### 4. 申请理赔方发起《理赔申请》

2026年9月2日 11:00 UTC · 申请理赔方（被保险企业） → 核赔员（保险公司）

[`requestRequestClaim`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1claim/post) · `ev:request-claim`

- **承接第 3 步**：核赔员确认《报案凭证回执》

申请人为这次事故提交理赔申请。

##### 理赔申请

- 事故编号：incident\-001
- 发起时间：2026年9月2日 11:00 UTC
- 截止时间：2026年9月3日 11:00 UTC（按「理赔申请的办理时限」自动核算）

> **协同待办**：待核赔员于2026年9月3日 11:00 UTC前接续理赔受理回执。

#### 5. 核赔员确认《理赔受理回执》

2026年9月2日 12:00 UTC · 核赔员（保险公司） → 申请理赔方（被保险企业）

[`confirmConfirmationClaimIntake`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1claim~1confirmation/post) · `ev:confirm-claim-intake`

- **承接第 4 步**：申请理赔方发起《理赔申请》

保险公司确认受理，同一保单只允许受理本次事故。

##### 理赔受理回执

- 确认时间：2026年9月2日 12:00 UTC

> **协同待办**：待申请理赔方接续核赔审查申请、理赔打款申请。

#### 6. 申请理赔方发起《定损核验申请》

2026年9月3日 09:00 UTC · 申请理赔方（被保险企业） → 核赔员（保险公司）

[`requestRequestLossVerification`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1loss-verification/post) · `ev:request-loss-verification`

- **承接第 1 步**：申请理赔方签署《单次事故财产保单》

申请核验独立机构出具的定损单。

##### 定损核验申请

- 发起时间：2026年9月3日 09:00 UTC
- 截止时间：2026年9月4日 09:00 UTC（按「定损核验申请的办理时限」自动核算）

> **协同待办**：待核赔员于2026年9月4日 09:00 UTC前接续独立定损核验回执。

#### 7. 核赔员确认《独立定损核验回执》

2026年9月3日 09:00 UTC · 核赔员（保险公司） → 申请理赔方（被保险企业）

[`confirmConfirmationLossVerification`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1loss-verification~1confirmation/post) · `ev:confirm-loss-verification`

- **承接第 6 步**：申请理赔方发起《定损核验申请》

核赔员归档定损单编号，事故编号与报案一致。

##### 独立定损核验回执

- 核定损失（分）：820000
- 事故编号：incident\-001
- 外部材料编号：assessment\-802
- 确认时间：2026年9月3日 09:00 UTC
- 独立定损机构：独立定损机构

> **协同待办**：待申请理赔方接续核赔审查申请。

#### 8. 核赔员发起《维修票据核验申请》

2026年9月4日 09:00 UTC · 核赔员（保险公司） → 申请理赔方（被保险企业）

[`requestRequestInvoiceVerification`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1invoice-verification/post) · `ev:request-invoice-verification`

- **承接第 1 步**：申请理赔方签署《单次事故财产保单》

核赔员要求提交维修票据。

##### 维修票据核验申请

- 发起时间：2026年9月4日 09:00 UTC
- 截止时间：2026年9月5日 09:00 UTC（按「维修票据核验申请的办理时限」自动核算）

> **协同待办**：待申请理赔方于2026年9月5日 09:00 UTC前接续维修票据核验回执。

#### 9. 申请理赔方确认《维修票据核验回执》

2026年9月4日 09:00 UTC · 申请理赔方（被保险企业） → 核赔员（保险公司）

[`confirmConfirmationInvoiceVerification`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1invoice-verification~1confirmation/post) · `ev:confirm-invoice-verification`

- **承接第 8 步**：核赔员发起《维修票据核验申请》

申请人提交维修方出具的同事故票据。

##### 维修票据核验回执

- 票据核定金额（分）：800000
- 事故编号：incident\-001
- 外部材料编号：invoice\-392
- 确认时间：2026年9月4日 09:00 UTC
- 维修票据出具方：设备维修商

> **协同待办**：待申请理赔方接续核赔审查申请。

#### 10. 申请理赔方发起《核赔审查申请》

2026年9月4日 10:00 UTC · 申请理赔方（被保险企业） → 核赔员（保险公司）

[`requestRequestAssessment`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1assessments/post) · `ev:request-assessment`

- **承接第 5 步**：核赔员确认《理赔受理回执》
- **承接第 7 步**：核赔员确认《独立定损核验回执》
- **承接第 9 步**：申请理赔方确认《维修票据核验回执》

申请审查同次事故报案、定损和票据。

##### 核赔审查申请

- 发起时间：2026年9月4日 10:00 UTC
- 是否为补件复议：否
- 截止时间：2026年9月5日 10:00 UTC（按「核赔审查申请的办理时限」自动核算）

> **协同待办**：待核赔员于2026年9月5日 10:00 UTC前接续核赔决定书。

#### 11. 核赔员确认《核赔决定书》

2026年9月5日 09:00 UTC · 核赔员（保险公司） → 申请理赔方（被保险企业）

[`confirmConfirmationDecision`](../delivery/release/openapi.json#/paths/~1assessments~1%7BassessmentId%7D~1confirmation/post) · `ev:confirm-decision`

- **承接第 10 步**：申请理赔方发起《核赔审查申请》

按较低的 8000 元核定，扣 500 元免赔后按 80% 计 6000 元，最终封顶 5000 元。

##### 核赔决定书

- 确认时间：2026年9月5日 09:00 UTC
- 是否批准：是
- 核赔结论依据：材料齐备，按保单限额赔付
- 核准赔付（分）：500000（按「从定损和票据较低金额扣免赔，再按比例并封顶」自动核算）

> **协同待办**：待申请理赔方接续理赔打款申请。

#### 12. 申请理赔方发起《理赔打款申请》

2026年9月6日 09:00 UTC · 申请理赔方（被保险企业） → 核赔员（保险公司）

[`requestRequestPayout`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1payout/post) · `ev:request-payout`

- **承接第 5 步**：核赔员确认《理赔受理回执》
- **承接第 11 步**：核赔员确认《核赔决定书》

申请人凭批准决定申请打款。

##### 理赔打款申请

- 发起时间：2026年9月6日 09:00 UTC
- 截止时间：2026年9月7日 09:00 UTC（按「理赔打款申请的办理时限」自动核算）

> **协同待办**：待核赔员于2026年9月7日 09:00 UTC前接续赔款到账回执。

#### 13. 核赔员确认《赔款到账回执》

2026年9月6日 10:00 UTC · 核赔员（保险公司） → 申请理赔方（被保险企业）

[`confirmConfirmationPayout`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1payout~1confirmation/post) · `ev:confirm-payout`

- **承接第 12 步**：申请理赔方发起《理赔打款申请》

核赔员记录财务打款流水，到账金额与核准赔付相符。

##### 赔款到账回执

- 打款流水号：transfer\-150
- 确认时间：2026年9月6日 10:00 UTC
- 实际赔付（分）：500000（按「赔款不得超过核准赔付额」自动核算）

<a id="story-rejected-and-reconsidered-claim"></a>

### 初核拒赔，补足票据后复议打款

**业务目标**：逐步核对初核拒赔，补足票据后复议打款中的单据流转、经办责任与履约依据。

#### 1. 申请理赔方签署《单次事故财产保单》

2026年9月1日 09:00 UTC · 申请理赔方（被保险企业） → 核赔员（保险公司）

[`signContractCoverage`](../delivery/release/openapi.json#/paths/~1coverages/post) · `ev:sign-coverage`

签发财产保险单：免赔 500 元，赔付比例 80%，单次赔付封顶 5000 元。

##### 单次事故财产保单

- 免赔额（分）：50000
- 本次赔付上限（分）：500000
- 险种代码：property\-standard
- 签订时间：2026年9月1日 09:00 UTC
- 赔付比例（百分数）：80（由核赔计算器的「按险种锁定比例」提供）

> **协同待办**：待接续事故报案登记申请、定损核验申请、维修票据核验申请，责任方待明确。

#### 2. 申请理赔方发起《事故报案登记申请》

2026年9月2日 09:00 UTC · 申请理赔方（被保险企业） → 核赔员（保险公司）

[`requestRequestIncidentRegistration`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1incident-registration/post) · `ev:request-incident-registration`

- **承接第 1 步**：申请理赔方签署《单次事故财产保单》

申请人提交事故报案。

##### 事故报案登记申请

- 发起时间：2026年9月2日 09:00 UTC
- 截止时间：2026年9月3日 09:00 UTC（按「事故报案登记申请的办理时限」自动核算）

> **协同待办**：待核赔员于2026年9月3日 09:00 UTC前接续报案凭证回执。

#### 3. 核赔员确认《报案凭证回执》

2026年9月2日 10:00 UTC · 核赔员（保险公司） → 申请理赔方（被保险企业）

[`confirmConfirmationIncidentRegistration`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1incident-registration~1confirmation/post) · `ev:confirm-incident-registration`

- **承接第 2 步**：申请理赔方发起《事故报案登记申请》

保险公司登记报案回执，保留原件编号与出证方。

##### 报案凭证回执

- 事故编号：incident\-002
- 外部材料编号：report\-050
- 确认时间：2026年9月2日 10:00 UTC
- 报案机关或当事人：现场管理员

> **协同待办**：待申请理赔方接续理赔申请。

#### 4. 申请理赔方发起《理赔申请》

2026年9月2日 11:00 UTC · 申请理赔方（被保险企业） → 核赔员（保险公司）

[`requestRequestClaim`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1claim/post) · `ev:request-claim`

- **承接第 3 步**：核赔员确认《报案凭证回执》

申请人为这次事故提交理赔申请。

##### 理赔申请

- 事故编号：incident\-002
- 发起时间：2026年9月2日 11:00 UTC
- 截止时间：2026年9月3日 11:00 UTC（按「理赔申请的办理时限」自动核算）

> **协同待办**：待核赔员于2026年9月3日 11:00 UTC前接续理赔受理回执。

#### 5. 核赔员确认《理赔受理回执》

2026年9月2日 12:00 UTC · 核赔员（保险公司） → 申请理赔方（被保险企业）

[`confirmConfirmationClaimIntake`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1claim~1confirmation/post) · `ev:confirm-claim-intake`

- **承接第 4 步**：申请理赔方发起《理赔申请》

保险公司确认受理，同一保单只允许受理本次事故。

##### 理赔受理回执

- 确认时间：2026年9月2日 12:00 UTC

> **协同待办**：待申请理赔方接续核赔审查申请、理赔打款申请。

#### 6. 申请理赔方发起《定损核验申请》

2026年9月3日 09:00 UTC · 申请理赔方（被保险企业） → 核赔员（保险公司）

[`requestRequestLossVerification`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1loss-verification/post) · `ev:request-loss-verification`

- **承接第 1 步**：申请理赔方签署《单次事故财产保单》

申请核验独立机构出具的定损单。

##### 定损核验申请

- 发起时间：2026年9月3日 09:00 UTC
- 截止时间：2026年9月4日 09:00 UTC（按「定损核验申请的办理时限」自动核算）

> **协同待办**：待核赔员于2026年9月4日 09:00 UTC前接续独立定损核验回执。

#### 7. 核赔员确认《独立定损核验回执》

2026年9月3日 09:00 UTC · 核赔员（保险公司） → 申请理赔方（被保险企业）

[`confirmConfirmationLossVerification`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1loss-verification~1confirmation/post) · `ev:confirm-loss-verification`

- **承接第 6 步**：申请理赔方发起《定损核验申请》

核赔员归档定损单编号，事故编号与报案一致。

##### 独立定损核验回执

- 核定损失（分）：820000
- 事故编号：incident\-002
- 外部材料编号：assessment\-802
- 确认时间：2026年9月3日 09:00 UTC
- 独立定损机构：独立定损机构

> **协同待办**：待申请理赔方接续核赔审查申请。

#### 8. 申请理赔方发起《核赔审查申请》

2026年9月3日 10:00 UTC · 申请理赔方（被保险企业） → 核赔员（保险公司）

[`requestRequestAssessment`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1assessments/post) · `ev:request-assessment`

- **承接第 5 步**：核赔员确认《理赔受理回执》
- **承接第 7 步**：核赔员确认《独立定损核验回执》

报案和定损齐备，但维修方票据尚未收到。

##### 核赔审查申请

- 发起时间：2026年9月3日 10:00 UTC
- 是否为补件复议：否
- 截止时间：2026年9月4日 10:00 UTC（按「核赔审查申请的办理时限」自动核算）

> **协同待办**：待核赔员于2026年9月4日 10:00 UTC前接续核赔决定书。

#### 9. 核赔员确认《核赔决定书》

2026年9月3日 11:00 UTC · 核赔员（保险公司） → 申请理赔方（被保险企业）

[`confirmConfirmationDecision`](../delivery/release/openapi.json#/paths/~1assessments~1%7BassessmentId%7D~1confirmation/post) · `ev:confirm-decision`

- **承接第 8 步**：申请理赔方发起《核赔审查申请》

核赔员拒赔，要求补交同事故票据。

##### 核赔决定书

- 确认时间：2026年9月3日 11:00 UTC
- 是否批准：否
- 核赔结论依据：缺少费用票据
- 核准赔付（分）：0（按「从定损和票据较低金额扣免赔，再按比例并封顶」自动核算）

> **协同待办**：待申请理赔方接续核赔审查申请。

#### 10. 核赔员发起《维修票据核验申请》

2026年9月4日 09:00 UTC · 核赔员（保险公司） → 申请理赔方（被保险企业）

[`requestRequestInvoiceVerification`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1invoice-verification/post) · `ev:request-invoice-verification`

- **承接第 1 步**：申请理赔方签署《单次事故财产保单》

核赔员要求提交维修票据。

##### 维修票据核验申请

- 发起时间：2026年9月4日 09:00 UTC
- 截止时间：2026年9月5日 09:00 UTC（按「维修票据核验申请的办理时限」自动核算）

> **协同待办**：待申请理赔方于2026年9月5日 09:00 UTC前接续维修票据核验回执。

#### 11. 申请理赔方确认《维修票据核验回执》

2026年9月4日 09:00 UTC · 申请理赔方（被保险企业） → 核赔员（保险公司）

[`confirmConfirmationInvoiceVerification`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1invoice-verification~1confirmation/post) · `ev:confirm-invoice-verification`

- **承接第 10 步**：核赔员发起《维修票据核验申请》

申请人提交维修方出具的同事故票据。

##### 维修票据核验回执

- 票据核定金额（分）：400000
- 事故编号：incident\-002
- 外部材料编号：invoice\-392
- 确认时间：2026年9月4日 09:00 UTC
- 维修票据出具方：设备维修商

> **协同待办**：待申请理赔方接续核赔审查申请。

#### 12. 申请理赔方发起《核赔审查申请》

2026年9月4日 10:00 UTC · 申请理赔方（被保险企业） → 核赔员（保险公司）

[`requestRequestAssessment`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1assessments/post) · `ev:request-assessment`

- **承接第 5 步**：核赔员确认《理赔受理回执》
- **承接第 7 步**：核赔员确认《独立定损核验回执》
- **承接第 9 步**：核赔员确认《核赔决定书》
- **承接第 11 步**：申请理赔方确认《维修票据核验回执》

申请人引用原拒赔决定，补交同事故票据并请求复议。

##### 核赔审查申请

- 发起时间：2026年9月4日 10:00 UTC
- 是否为补件复议：是
- 截止时间：2026年9月5日 10:00 UTC（按「核赔审查申请的办理时限」自动核算）

> **协同待办**：待核赔员于2026年9月5日 10:00 UTC前接续核赔决定书。

#### 13. 核赔员确认《核赔决定书》

2026年9月5日 09:00 UTC · 核赔员（保险公司） → 申请理赔方（被保险企业）

[`confirmConfirmationDecision`](../delivery/release/openapi.json#/paths/~1assessments~1%7BassessmentId%7D~1confirmation/post) · `ev:confirm-decision`

- **承接第 12 步**：申请理赔方发起《核赔审查申请》

核赔员按 4000 元票据、500 元免赔和 80% 的比例核准赔付 2800 元。

##### 核赔决定书

- 确认时间：2026年9月5日 09:00 UTC
- 是否批准：是
- 核赔结论依据：补件有效
- 核准赔付（分）：280000（按「从定损和票据较低金额扣免赔，再按比例并封顶」自动核算）

> **协同待办**：待申请理赔方接续理赔打款申请。

#### 14. 申请理赔方发起《理赔打款申请》

2026年9月6日 09:00 UTC · 申请理赔方（被保险企业） → 核赔员（保险公司）

[`requestRequestPayout`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1payout/post) · `ev:request-payout`

- **承接第 5 步**：核赔员确认《理赔受理回执》
- **承接第 13 步**：核赔员确认《核赔决定书》

申请人凭批准决定申请打款。

##### 理赔打款申请

- 发起时间：2026年9月6日 09:00 UTC
- 截止时间：2026年9月7日 09:00 UTC（按「理赔打款申请的办理时限」自动核算）

> **协同待办**：待核赔员于2026年9月7日 09:00 UTC前接续赔款到账回执。

#### 15. 核赔员确认《赔款到账回执》

2026年9月6日 10:00 UTC · 核赔员（保险公司） → 申请理赔方（被保险企业）

[`confirmConfirmationPayout`](../delivery/release/openapi.json#/paths/~1coverages~1%7BcontractId%7D~1payout~1confirmation/post) · `ev:confirm-payout`

- **承接第 14 步**：申请理赔方发起《理赔打款申请》

核赔员记录财务打款流水，到账金额与核准赔付相符。

##### 赔款到账回执

- 打款流水号：transfer\-150
- 确认时间：2026年9月6日 10:00 UTC
- 实际赔付（分）：280000（按「赔款不得超过核准赔付额」自动核算）
