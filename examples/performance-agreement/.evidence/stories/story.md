# 业务故事

> 业务示例 · 非真实凭证

## 故事列表与分支

- **年度与季度销售绩效协议**
  - 一份大客户签约凭证同时核销季度与年度销售指标 \(credit\-quarter\-and\-year\)

## 年度与季度销售绩效协议

<a id="story-credit-quarter-and-year"></a>

### 一份大客户签约凭证同时核销季度与年度销售指标

**业务目标**：逐步核对一份大客户签约凭证同时核销季度与年度销售指标中的单据流转、经办责任与履约依据。

#### 1. 销售经理签署《年度销售绩效承诺书》

2026年1月1日 09:00 UTC · 销售经理（销售管理组） → 一线销售（大客户销售组）

[`signContractPerformanceAgreement`](../delivery/release/openapi.json#/paths/~1performance-agreements/post) · `ev:sign-performance-agreement`

销售经理（销售管理组）与一线销售（大客户销售组）签署《年度销售绩效承诺书》，约定 2026 年的考核时间。季度考核分别截止于 3 月、6 月、9 月和 12 月的最后一天 23:59（UTC），年度考核截止于 12 月 31 日 23:59（UTC）。

##### 年度销售绩效承诺书

- 考核年度：2026
- 年度截止时间：2026年12月31日 23:59 UTC
- 签订时间：2026年1月1日 09:00 UTC
- 四个季度的考核截止时间：2026年3月31日 23:59 UTC、2026年6月30日 23:59 UTC、2026年9月30日 23:59 UTC、2026年12月31日 23:59 UTC

> **协同待办**：待销售经理接续年度指标申请、季度指标申请。

#### 2. 销售经理提交《年度指标申请》

2026年1月1日 10:00 UTC · 销售经理（销售管理组） → 一线销售（大客户销售组）

[`requestRequestAnnualTarget`](../delivery/release/openapi.json#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target/post) · `ev:request-annual-target`

- **承接第 1 步**：销售经理签署《年度销售绩效承诺书》

销售经理依据《年度销售绩效承诺书》向一线销售下达《年度指标申请》：年内至少完成并登记一笔大客户签约，截止时间为 12 月 31 日 23:59（UTC）。

##### 年度指标申请

- 年度签约目标数：1
- 发起时间：2026年1月1日 10:00 UTC
- 截止时间：2026年12月31日 23:59 UTC（按「年度指标适用年度考核截止时间」自动核算）

> **协同待办**：待一线销售于2026年12月31日 23:59 UTC前接续年度指标确认、大客户签约凭证。

#### 3. 销售经理提交《季度指标申请》

2026年1月1日 10:00 UTC · 销售经理（销售管理组） → 一线销售（大客户销售组）

[`requestRequestQuarterlyTarget`](../delivery/release/openapi.json#/paths/~1performance-agreements~1%7BcontractId%7D~1quarterly-targets/post) · `ev:request-quarterly-target`

- **承接第 1 步**：销售经理签署《年度销售绩效承诺书》

销售经理向一线销售下达《季度指标申请》：首季至少完成并登记一笔大客户签约，截止时间为 3 月 31 日 23:59（UTC）。

##### 季度指标申请

- 季度序号：1
- 季度签约目标数：1
- 发起时间：2026年1月1日 10:00 UTC
- 截止时间：2026年3月31日 23:59 UTC（按「季度指标适用本季度考核截止时间」自动核算）

> **协同待办**：待一线销售于2026年3月31日 23:59 UTC前接续季度指标确认、大客户签约凭证、季度锁账回执。

#### 4. 一线销售签发《年度指标确认》

2026年1月2日 09:00 UTC · 一线销售（大客户销售组） → 销售经理（销售管理组）

[`confirmConfirmationAnnualTarget`](../delivery/release/openapi.json#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target~1confirmation/post) · `ev:confirm-annual-target`

- **承接第 2 步**：销售经理提交《年度指标申请》

一线销售签发《年度指标确认》，向销售经理确认领下全年签约目标，同时记下对应的申请编号。

##### 年度指标确认

- 确认时间：2026年1月2日 09:00 UTC
- 年度指标申请编号：《年度指标申请》（按「年度指标确认记录对应的申请编号」自动核算）

> **协同待办**：待一线销售接续大客户签约凭证。

#### 5. 一线销售签发《季度指标确认》

2026年1月2日 09:00 UTC · 一线销售（大客户销售组） → 销售经理（销售管理组）

[`confirmConfirmationQuarterlyTarget`](../delivery/release/openapi.json#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarterly-target/post) · `ev:confirm-quarterly-target`

- **承接第 3 步**：销售经理提交《季度指标申请》

一线销售签发《季度指标确认》，向销售经理确认领下首季签约目标，同时记下对应的申请编号。

##### 季度指标确认

- 确认时间：2026年1月2日 09:00 UTC
- 季度指标申请编号：《季度指标申请》（按「季度指标确认记录对应的申请编号」自动核算）

> **协同待办**：待一线销售接续大客户签约凭证。

#### 6. 一线销售登记《大客户签约凭证》

2026年3月25日 09:00 UTC · 一线销售（大客户销售组） → 销售经理（销售管理组）

[`confirmConfirmationAchievement`](../delivery/release/openapi.json#/paths/~1performance-agreements~1%7BcontractId%7D~1confirmations~1achievements/post) · `ev:confirm-achievement`

- **承接第 4 步**：一线销售签发《年度指标确认》
- **承接第 5 步**：一线销售签发《季度指标确认》

一线销售跟进客户拜访中发现的商机，促成签约后向销售经理登记《大客户签约凭证》。凭证关联首季与年度两份指标申请，并归档对应的确认编号。

##### 大客户签约凭证

- 已签约的商机编号：key\-account\-opportunity\-001
- 共同核销的指标申请编号：《季度指标申请》、《年度指标申请》
- 确认时间：2026年3月25日 09:00 UTC
- 年度指标确认编号：《年度指标确认》（按「登记签约凭证时归档年度指标确认编号」自动核算）
- 季度指标确认编号：《季度指标确认》（按「登记签约凭证时归档季度指标确认编号」自动核算）

> **协同待办**：待一线销售接续季度复核申请。

#### 7. 一线销售提交《季度复核申请》

2026年3月28日 09:00 UTC · 一线销售（大客户销售组） → 销售经理（销售管理组）

[`requestRequestQuarterReview`](../delivery/release/openapi.json#/paths/~1performance-agreements~1%7BcontractId%7D~1quarter-reviews/post) · `ev:request-quarter-review`

- **承接第 3 步**：销售经理提交《季度指标申请》
- **承接第 6 步**：一线销售登记《大客户签约凭证》

一线销售向销售经理提交《季度复核申请》，附上首季《季度指标申请》和《大客户签约凭证》，请经理核对这笔签约能否计入首季。复核截止时间为 3 月 31 日 23:59（UTC）。

##### 季度复核申请

- 送审的签约凭证编号：《大客户签约凭证》
- 待核季度指标编号：《季度指标申请》
- 发起时间：2026年3月28日 09:00 UTC
- 截止时间：2026年3月31日 23:59 UTC（按「在季度考核截止前完成复核」自动核算）

> **协同待办**：待于2026年3月31日 23:59 UTC前接续季度复核回执、季度锁账回执，责任方待明确。

#### 8. 销售经理签发《季度复核回执》

2026年3月29日 09:00 UTC · 销售经理（销售管理组） → 一线销售（大客户销售组）

[`confirmConfirmationQuarterReview`](../delivery/release/openapi.json#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D~1confirmation/post) · `ev:confirm-quarter-review`

- **承接第 7 步**：一线销售提交《季度复核申请》

销售经理核验签约凭证的商机编号和季度归属，向一线销售签发《季度复核回执》。回执记载本次核验的签约凭证编号。

##### 季度复核回执

- 确认时间：2026年3月29日 09:00 UTC
- 已核验的签约凭证编号：《大客户签约凭证》（按「复核回执记录本次核验的签约凭证」自动核算）

> **协同待办**：待一线销售接续季度锁账回执。

#### 9. 一线销售签发《季度锁账回执》

2026年3月30日 09:00 UTC · 一线销售（大客户销售组） → 销售经理（销售管理组）

[`confirmConfirmationQuarterLock`](../delivery/release/openapi.json#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarter-lock/post) · `ev:confirm-quarter-lock`

- **承接第 3 步**：销售经理提交《季度指标申请》
- **承接第 8 步**：销售经理签发《季度复核回执》

一线销售凭首季《季度指标申请》和经理签发的《季度复核回执》确认锁账。《季度锁账回执》记载所依据的复核编号；年度指标仍可追溯这笔签约。

##### 季度锁账回执

- 确认时间：2026年3月30日 09:00 UTC
- 季度复核回执编号：《季度复核回执》（按「锁账须引用本次季度复核回执」自动核算）
