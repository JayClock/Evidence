# 业务故事

> 业务示例 · 非真实凭证

## 故事列表与分支

- **定点医保结算**
  - 医保经办机构核定基金支付额 \(claim\-processing\)
  - 定点药店与经办机构约定结算服务 \(pharmacy\-agreement\)
- **门诊诊疗服务**
  - 医院审方后将处方流转至指定药店 \(external\-visit\)
  - 药师退回处方，止于审方意见 \(review\-returned\)
  - 两笔缴费后，凭同一张处方取药 \(visit\-to\-pickup\)
- **院外购药**
  - 药店复核、医保分担与个人缴费后发药 \(pharmacy\-purchase\)

## 定点医保结算

<a id="story-claim-processing"></a>

### 医保经办机构核定基金支付额

**端到端旅程** [院外取药：一张处方、三份约定、两笔分担](journeys.md#journey-insured-pickup-step-15)

**业务目标**：逐步核对医保经办机构核定基金支付额中的单据流转、经办责任与履约依据。

#### 1. 申报药店申报《医保费用申报》

2026年6月8日 09:51 UTC\+08:00 · 申报药店（定点零售药店） → 医保结算方（医保经办机构）

[`requestRequestClaim`](../delivery/release/openapi.json#/paths/~1insurances~1%7BcontractId%7D~1claims/post) · `ev:request-claim`

同一家药店以申报方身份，按协议 AGR\-01 申报 RX\-04 对应的 120 元药费。

##### 医保费用申报

- 药费总额（分）：12000
- 费用分担申请编号：ext\-coverage
- 发起时间：2026年6月8日 09:51 UTC\+08:00
- 定点药店编码：STORE\-A
- 处方号：RX\-04
- 演练截止时间：2026年6月8日 03:51 UTC（按「医保费用申报的演练时限为两小时」自动核算）

> **协同待办**：待医保结算方于2026年6月8日 03:51 UTC前接续医保结算回执。

#### 2. 医保结算方核定《医保结算回执》

2026年6月8日 09:52 UTC\+08:00 · 医保结算方（医保经办机构） → 申报药店（定点零售药店）

[`confirmConfirmationClaim`](../delivery/release/openapi.json#/paths/~1claim-requests~1%7BclaimRequestId%7D~1confirmation/post) · `ev:confirm-claim`

- **承接第 1 步**：申报药店申报《医保费用申报》

医保经办机构核定基金支付 80 元。结算回执 SET\-04 同时作为购药单的费用分担凭证，不表示药店已经收到拨款。

##### 医保结算回执（扮演：费用分担凭证）

- 基金支付额（分）：8000
- 确认时间：2026年6月8日 09:52 UTC\+08:00
- 结算流水号：SET\-04
- 药费总额（分）：12000（按「医保结算回执沿用医保费用申报的药费总额（分）」自动核算）
- 费用分担申请编号：ext\-coverage（按「医保结算回执沿用医保费用申报的费用分担申请编号」自动核算）
- 处方号：RX\-04（按「医保结算回执沿用医保费用申报的处方号」自动核算）

<a id="story-pharmacy-agreement"></a>

### 定点药店与经办机构约定结算服务

**端到端旅程** [院外取药：一张处方、三份约定、两笔分担](journeys.md#journey-insured-pickup-step-1)

**业务目标**：逐步核对定点药店与经办机构约定结算服务中的单据流转、经办责任与履约依据。

#### 1. 申报药店签订《定点药店医保服务协议》

2026年6月8日 07:00 UTC\+08:00 · 申报药店（定点零售药店） → 医保结算方（医保经办机构）

[`signContractInsurance`](../delivery/release/openapi.json#/paths/~1insurances/post) · `ev:sign-insurance`

定点药店 STORE\-A 与医保经办机构已签订服务协议 AGR\-01。这是药店的申报依据，不是患者的购药单。

##### 定点药店医保服务协议

- 成立时间：2026年6月8日 07:00 UTC\+08:00
- 协议号：AGR\-01
- 定点药店编码：STORE\-A

## 门诊诊疗服务

<a id="story-external-visit"></a>

### 医院审方后将处方流转至指定药店

**端到端旅程** [院外取药：一张处方、三份约定、两笔分担](journeys.md#journey-insured-pickup-step-2)

**业务目标**：逐步核对医院审方后将处方流转至指定药店中的单据流转、经办责任与履约依据。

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

- **承接第 1 步**：门诊患者挂号《门诊挂号单》

接诊医师开出检查单 EX\-04，医院据此向患者开具检查缴费单。

##### 检查缴费单

- 发起时间：2026年6月8日 08:12 UTC\+08:00
- 检查单号：EX\-04
- 演练截止时间：2026年6月8日 02:12 UTC（按「检查缴费单的演练时限为两小时」自动核算）

> **协同待办**：待门诊患者于2026年6月8日 02:12 UTC前接续检查费回执。

#### 3. 门诊患者出示《检查费回执》

2026年6月8日 08:15 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`confirmConfirmationExamFee`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam-fee~1confirmation/post) · `ev:confirm-exam-fee`

- **承接第 2 步**：医疗机构开具《检查缴费单》

患者支付检查费，出示回执 E\-PAY\-04。这笔钱只对应检查单 EX\-04。

##### 检查费回执

- 确认时间：2026年6月8日 08:15 UTC\+08:00
- 缴费回执号：E\-PAY\-04
- 检查单号：EX\-04（按「检查费回执沿用检查缴费单的检查单号」自动核算）

> **协同待办**：待门诊患者接续检查申请。

#### 4. 门诊患者申请《检查申请》

2026年6月8日 08:20 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`requestRequestExam`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam/post) · `ev:request-exam`

- **承接第 3 步**：门诊患者出示《检查费回执》

患者凭检查费回执到检查科室报到，科室核对检查单号 EX\-04。

##### 检查申请

- 发起时间：2026年6月8日 08:20 UTC\+08:00
- 检查单号：EX\-04
- 演练截止时间：2026年6月8日 02:20 UTC（按「检查申请的演练时限为两小时」自动核算）

> **协同待办**：待医疗机构于2026年6月8日 02:20 UTC前接续检查报告。

#### 5. 医疗机构签发《检查报告》

2026年6月8日 09:00 UTC\+08:00 · 医疗机构（接诊医院） → 门诊患者（登记就诊人）

[`confirmConfirmationExam`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam~1confirmation/post) · `ev:confirm-exam`

- **承接第 4 步**：门诊患者申请《检查申请》

检查科室签发报告 R\-04，患者回到诊室请医师看报告。

##### 检查报告

- 确认时间：2026年6月8日 09:00 UTC\+08:00
- 报告号：R\-04
- 检查单号：EX\-04（按「检查报告沿用检查申请的检查单号」自动核算）

> **协同待办**：待门诊患者接续处方送审单。

#### 6. 门诊患者送审《处方送审单》

2026年6月8日 09:15 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`requestRequestReview`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1review/post) · `ev:request-review`

- **承接第 5 步**：医疗机构签发《检查报告》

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

- **承接第 6 步**：门诊患者送审《处方送审单》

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

- **承接第 7 步**：医疗机构签署《药师审方意见》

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

- **承接第 8 步**：门诊患者申请《处方外配申请》

医院经电子处方中心流转处方，留存流水 TRACE\-04。流转完成不等于患者已经取药。

##### 外配流转回执

- 确认时间：2026年6月8日 09:24 UTC\+08:00
- 电子处方流转流水号：TRACE\-04
- 定点药店编码：STORE\-A（按「外配流转回执沿用处方外配申请的定点药店编码」自动核算）
- 处方号：RX\-04（按「外配流转回执沿用处方外配申请的处方号」自动核算）

<a id="story-review-returned"></a>

### 药师退回处方，止于审方意见

**业务目标**：逐步核对药师退回处方，止于审方意见中的单据流转、经办责任与履约依据。

#### 1. 门诊患者挂号《门诊挂号单》

2026年6月8日 08:00 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`signContractVisit`](../delivery/release/openapi.json#/paths/~1visits/post) · `ev:sign-visit`

医院受理挂号，患者取得就诊号 V\-03。这次门诊的检查和药房单据都归入这次挂号。

##### 门诊挂号单

- 挂号受理时间：2026年6月8日 08:00 UTC\+08:00
- 就诊号：V\-03

> **协同待办**：待医疗机构接续检查缴费单。

#### 2. 医疗机构开具《检查缴费单》

2026年6月8日 08:12 UTC\+08:00 · 医疗机构（接诊医院） → 门诊患者（登记就诊人）

[`requestRequestExamFee`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam-fee/post) · `ev:request-exam-fee`

- **承接第 1 步**：门诊患者挂号《门诊挂号单》

接诊医师开出检查单 EX\-03，医院据此向患者开具检查缴费单。

##### 检查缴费单

- 发起时间：2026年6月8日 08:12 UTC\+08:00
- 检查单号：EX\-03
- 演练截止时间：2026年6月8日 02:12 UTC（按「检查缴费单的演练时限为两小时」自动核算）

> **协同待办**：待门诊患者于2026年6月8日 02:12 UTC前接续检查费回执。

#### 3. 门诊患者出示《检查费回执》

2026年6月8日 08:15 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`confirmConfirmationExamFee`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam-fee~1confirmation/post) · `ev:confirm-exam-fee`

- **承接第 2 步**：医疗机构开具《检查缴费单》

患者支付检查费，出示回执 E\-PAY\-03。这笔钱只对应检查单 EX\-03。

##### 检查费回执

- 确认时间：2026年6月8日 08:15 UTC\+08:00
- 缴费回执号：E\-PAY\-03
- 检查单号：EX\-03（按「检查费回执沿用检查缴费单的检查单号」自动核算）

> **协同待办**：待门诊患者接续检查申请。

#### 4. 门诊患者申请《检查申请》

2026年6月8日 08:20 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`requestRequestExam`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam/post) · `ev:request-exam`

- **承接第 3 步**：门诊患者出示《检查费回执》

患者凭检查费回执到检查科室报到，科室核对检查单号 EX\-03。

##### 检查申请

- 发起时间：2026年6月8日 08:20 UTC\+08:00
- 检查单号：EX\-03
- 演练截止时间：2026年6月8日 02:20 UTC（按「检查申请的演练时限为两小时」自动核算）

> **协同待办**：待医疗机构于2026年6月8日 02:20 UTC前接续检查报告。

#### 5. 医疗机构签发《检查报告》

2026年6月8日 09:00 UTC\+08:00 · 医疗机构（接诊医院） → 门诊患者（登记就诊人）

[`confirmConfirmationExam`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam~1confirmation/post) · `ev:confirm-exam`

- **承接第 4 步**：门诊患者申请《检查申请》

检查科室签发报告 R\-03，患者回到诊室请医师看报告。

##### 检查报告

- 确认时间：2026年6月8日 09:00 UTC\+08:00
- 报告号：R\-03
- 检查单号：EX\-03（按「检查报告沿用检查申请的检查单号」自动核算）

> **协同待办**：待门诊患者接续处方送审单。

#### 6. 门诊患者送审《处方送审单》

2026年6月8日 09:15 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`requestRequestReview`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1review/post) · `ev:request-review`

- **承接第 5 步**：医疗机构签发《检查报告》

医师根据报告记录诊断 D\-03，开具处方 RX\-03。患者持医师签发的处方交药师审核。

##### 处方送审单

- 发起时间：2026年6月8日 09:15 UTC\+08:00
- 诊断记录号：D\-03
- 处方号：RX\-03
- 演练截止时间：2026年6月8日 03:15 UTC（按「处方送审单的演练时限为两小时」自动核算）

> **协同待办**：待医疗机构于2026年6月8日 03:15 UTC前接续药师审方意见。

#### 7. 医疗机构签署《药师审方意见》

2026年6月8日 09:21 UTC\+08:00 · 医疗机构（接诊医院） → 门诊患者（登记就诊人）

[`confirmConfirmationReview`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1review~1confirmation/post) · `ev:confirm-review`

- **承接第 6 步**：门诊患者送审《处方送审单》

药师未通过处方 RX\-03，记录意见并联系开方医师。此次送审结束，不开药费单，也不发药。

##### 药师审方意见

- 确认时间：2026年6月8日 09:21 UTC\+08:00
- 审核通过：否
- 选择外配：否
- 药师签章记录号：S\-03
- 处方号：RX\-03（按「药师审方意见沿用处方送审单的处方号」自动核算）

<a id="story-visit-to-pickup"></a>

### 两笔缴费后，凭同一张处方取药

**业务目标**：逐步核对两笔缴费后，凭同一张处方取药中的单据流转、经办责任与履约依据。

#### 1. 门诊患者挂号《门诊挂号单》

2026年6月8日 08:00 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`signContractVisit`](../delivery/release/openapi.json#/paths/~1visits/post) · `ev:sign-visit`

医院受理挂号，患者取得就诊号 V\-01。这次门诊的检查和药房单据都归入这次挂号。

##### 门诊挂号单

- 挂号受理时间：2026年6月8日 08:00 UTC\+08:00
- 就诊号：V\-01

> **协同待办**：待医疗机构接续检查缴费单。

#### 2. 医疗机构开具《检查缴费单》

2026年6月8日 08:12 UTC\+08:00 · 医疗机构（接诊医院） → 门诊患者（登记就诊人）

[`requestRequestExamFee`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam-fee/post) · `ev:request-exam-fee`

- **承接第 1 步**：门诊患者挂号《门诊挂号单》

接诊医师开出检查单 EX\-01，医院据此向患者开具检查缴费单。

##### 检查缴费单

- 发起时间：2026年6月8日 08:12 UTC\+08:00
- 检查单号：EX\-01
- 演练截止时间：2026年6月8日 02:12 UTC（按「检查缴费单的演练时限为两小时」自动核算）

> **协同待办**：待门诊患者于2026年6月8日 02:12 UTC前接续检查费回执。

#### 3. 门诊患者出示《检查费回执》

2026年6月8日 08:15 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`confirmConfirmationExamFee`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam-fee~1confirmation/post) · `ev:confirm-exam-fee`

- **承接第 2 步**：医疗机构开具《检查缴费单》

患者支付检查费，出示回执 E\-PAY\-01。这笔钱只对应检查单 EX\-01。

##### 检查费回执

- 确认时间：2026年6月8日 08:15 UTC\+08:00
- 缴费回执号：E\-PAY\-01
- 检查单号：EX\-01（按「检查费回执沿用检查缴费单的检查单号」自动核算）

> **协同待办**：待门诊患者接续检查申请。

#### 4. 门诊患者申请《检查申请》

2026年6月8日 08:20 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`requestRequestExam`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam/post) · `ev:request-exam`

- **承接第 3 步**：门诊患者出示《检查费回执》

患者凭检查费回执到检查科室报到，科室核对检查单号 EX\-01。

##### 检查申请

- 发起时间：2026年6月8日 08:20 UTC\+08:00
- 检查单号：EX\-01
- 演练截止时间：2026年6月8日 02:20 UTC（按「检查申请的演练时限为两小时」自动核算）

> **协同待办**：待医疗机构于2026年6月8日 02:20 UTC前接续检查报告。

#### 5. 医疗机构签发《检查报告》

2026年6月8日 09:00 UTC\+08:00 · 医疗机构（接诊医院） → 门诊患者（登记就诊人）

[`confirmConfirmationExam`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1exam~1confirmation/post) · `ev:confirm-exam`

- **承接第 4 步**：门诊患者申请《检查申请》

检查科室签发报告 R\-01，患者回到诊室请医师看报告。

##### 检查报告

- 确认时间：2026年6月8日 09:00 UTC\+08:00
- 报告号：R\-01
- 检查单号：EX\-01（按「检查报告沿用检查申请的检查单号」自动核算）

> **协同待办**：待门诊患者接续处方送审单。

#### 6. 门诊患者送审《处方送审单》

2026年6月8日 09:15 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`requestRequestReview`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1review/post) · `ev:request-review`

- **承接第 5 步**：医疗机构签发《检查报告》

医师根据报告记录诊断 D\-01，开具处方 RX\-01。患者持医师签发的处方交药师审核。

##### 处方送审单

- 发起时间：2026年6月8日 09:15 UTC\+08:00
- 诊断记录号：D\-01
- 处方号：RX\-01
- 演练截止时间：2026年6月8日 03:15 UTC（按「处方送审单的演练时限为两小时」自动核算）

> **协同待办**：待医疗机构于2026年6月8日 03:15 UTC前接续药师审方意见。

#### 7. 医疗机构签署《药师审方意见》

2026年6月8日 09:21 UTC\+08:00 · 医疗机构（接诊医院） → 门诊患者（登记就诊人）

[`confirmConfirmationReview`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1review~1confirmation/post) · `ev:confirm-review`

- **承接第 6 步**：门诊患者送审《处方送审单》

药师签署审核通过意见。处方 RX\-01 可以划价，但患者还没有缴药费。

##### 药师审方意见

- 确认时间：2026年6月8日 09:21 UTC\+08:00
- 审核通过：是
- 选择外配：否
- 药师签章记录号：S\-01
- 处方号：RX\-01（按「药师审方意见沿用处方送审单的处方号」自动核算）

> **协同待办**：待接续药费缴费单、取药申请，责任方待明确。

#### 8. 医疗机构开具《药费缴费单》

2026年6月8日 09:22 UTC\+08:00 · 医疗机构（接诊医院） → 门诊患者（登记就诊人）

[`requestRequestDrugFee`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1drug-fee/post) · `ev:request-drug-fee`

- **承接第 7 步**：医疗机构签署《药师审方意见》

医院核对 RX\-01 的审方意见，单独开具药费缴费单。

##### 药费缴费单

- 发起时间：2026年6月8日 09:22 UTC\+08:00
- 处方号：RX\-01
- 演练截止时间：2026年6月8日 03:22 UTC（按「药费缴费单的演练时限为两小时」自动核算）

> **协同待办**：待门诊患者于2026年6月8日 03:22 UTC前接续药费回执。

#### 9. 门诊患者出示《药费回执》

2026年6月8日 09:25 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`confirmConfirmationDrugFee`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1drug-fee~1confirmation/post) · `ev:confirm-drug-fee`

- **承接第 8 步**：医疗机构开具《药费缴费单》

患者缴清药费，出示 RX\-PAY\-01。回执沿用缴费单上的处方号 RX\-01。

##### 药费回执

- 确认时间：2026年6月8日 09:25 UTC\+08:00
- 缴费回执号：RX\-PAY\-01
- 处方号：RX\-01（按「药费回执沿用药费缴费单的处方号」自动核算）

> **协同待办**：待门诊患者接续取药申请。

#### 10. 门诊患者申请《取药申请》

2026年6月8日 09:30 UTC\+08:00 · 门诊患者（登记就诊人） → 医疗机构（接诊医院）

[`requestRequestPickup`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1pickup/post) · `ev:request-pickup`

- **承接第 7 步**：医疗机构签署《药师审方意见》
- **承接第 9 步**：门诊患者出示《药费回执》

患者到门诊药房取药。药房核对 RX\-01 的审方意见和药费回执，不以检查费回执代替。

##### 取药申请

- 发起时间：2026年6月8日 09:30 UTC\+08:00
- 处方号：RX\-01
- 演练截止时间：2026年6月8日 03:30 UTC（按「取药申请的演练时限为两小时」自动核算）

> **协同待办**：待医疗机构于2026年6月8日 03:30 UTC前接续药品出库单。

#### 11. 医疗机构登记《药品出库单》

2026年6月8日 09:38 UTC\+08:00 · 医疗机构（接诊医院） → 门诊患者（登记就诊人）

[`confirmConfirmationPickup`](../delivery/release/openapi.json#/paths/~1visits~1%7BcontractId%7D~1pickup~1confirmation/post) · `ev:confirm-pickup`

- **承接第 10 步**：门诊患者申请《取药申请》

药师核对后发药并签章，药房登记出库单 OUT\-01。缴费和实际发药各有凭证。

##### 药品出库单

- 确认时间：2026年6月8日 09:38 UTC\+08:00
- 出库单号：OUT\-01
- 药师签章记录号：S\-02
- 处方号：RX\-01（按「药品出库单沿用取药申请的处方号」自动核算）

## 院外购药

<a id="story-pharmacy-purchase"></a>

### 药店复核、医保分担与个人缴费后发药

**端到端旅程** [院外取药：一张处方、三份约定、两笔分担](journeys.md#journey-insured-pickup-step-11)

**业务目标**：逐步核对药店复核、医保分担与个人缴费后发药中的单据流转、经办责任与履约依据。

#### 1. 参保购药人确认《外配购药单》

2026年6月8日 09:45 UTC\+08:00 · 参保购药人（登记就诊人） → 售药方（定点零售药店）

[`signContractPurchase`](../delivery/release/openapi.json#/paths/~1purchases/post) · `ev:sign-purchase`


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

- **承接第 1 步**：参保购药人确认《外配购药单》

购药人出示本人医保就医凭证，请药店核验身份和外配处方。

##### 到店核验申请

- 发起时间：2026年6月8日 09:46 UTC\+08:00
- 演练截止时间：2026年6月8日 03:46 UTC（按「到店核验申请的演练时限为两小时」自动核算）
- 处方号：RX\-04（按「药店按购药单上的处方号复核」自动核算）

> **协同待办**：待售药方于2026年6月8日 03:46 UTC前接续药店复核意见。

#### 3. 售药方签署《药店复核意见》

2026年6月8日 09:48 UTC\+08:00 · 售药方（定点零售药店） → 参保购药人（登记就诊人）

[`confirmConfirmationVerification`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1verification~1confirmation/post) · `ev:confirm-verification`

- **承接第 2 步**：参保购药人提交《到店核验申请》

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

- **承接第 3 步**：售药方签署《药店复核意见》

购药人确认药费共 120 元，申请医保结算。不包含已经在医院缴清的检查费。

##### 费用分担申请

- 药费总额（分）：12000
- 发起时间：2026年6月8日 09:50 UTC\+08:00
- 演练截止时间：2026年6月8日 03:50 UTC（按「费用分担申请的演练时限为两小时」自动核算）
- 定点药店编码：STORE\-A（按「申报药店来自购药单」自动核算）
- 处方号：RX\-04（按「分担申请沿用购药单处方号」自动核算）

> **协同待办**：待售药方于2026年6月8日 03:50 UTC前接续费用分担凭证。

#### 5. 申报药店取得《费用分担凭证》

2026年6月8日 09:52 UTC\+08:00 · 申报药店（定点零售药店）

旅程提供方 [`confirmConfirmationClaim`](../delivery/release/openapi.json#/paths/~1claim-requests~1%7BclaimRequestId%7D~1confirmation/post) · `ev:confirm-claim`

- **承接第 4 步**：参保购药人申请《费用分担申请》

这一步以《定点药店医保服务协议》、《费用分担申请》为依据。

2026年6月8日 09:52 UTC\+08:00，申报药店取得《费用分担凭证》。

##### 费用分担凭证

> **协同待办**：待售药方接续个人缴费单。

#### 6. 售药方开具《个人缴费单》

2026年6月8日 09:53 UTC\+08:00 · 售药方（定点零售药店） → 参保购药人（登记就诊人）

[`requestRequestCopay`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1copay/post) · `ev:request-copay`

- **承接第 5 步**：申报药店取得《费用分担凭证》

药店凭结算回执开单：120 元扣除基金支付的 80 元，个人还应支付 40 元。

##### 个人缴费单

- 费用分担申请编号：《费用分担申请》
- 发起时间：2026年6月8日 09:53 UTC\+08:00
- 演练截止时间：2026年6月8日 03:53 UTC（按「个人缴费单的演练时限为两小时」自动核算）

> **协同待办**：待参保购药人于2026年6月8日 03:53 UTC前接续个人支付回执。

#### 7. 参保购药人出示《个人支付回执》

2026年6月8日 09:54 UTC\+08:00 · 参保购药人（登记就诊人） → 售药方（定点零售药店）

[`confirmConfirmationCopay`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1copay~1confirmation/post) · `ev:confirm-copay`

- **承接第 6 步**：售药方开具《个人缴费单》

购药人支付 40 元，出示个人支付回执 CASH\-04。

##### 个人支付回执

- 个人实付额（分）：4000
- 确认时间：2026年6月8日 09:54 UTC\+08:00
- 个人缴费流水号：CASH\-04
- 费用分担申请编号：《费用分担申请》（按「个人支付回执沿用个人缴费单的费用分担申请编号」自动核算）

> **协同待办**：待参保购药人接续到店取药申请。

#### 8. 参保购药人申请《到店取药申请》

2026年6月8日 09:55 UTC\+08:00 · 参保购药人（登记就诊人） → 售药方（定点零售药店）

[`requestRequestDispense`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1dispense/post) · `ev:request-dispense`

- **承接第 7 步**：参保购药人出示《个人支付回执》

购药人凭结清记录申请领取 RX\-04 对应的药品。

##### 到店取药申请

- 发起时间：2026年6月8日 09:55 UTC\+08:00
- 处方号：RX\-04
- 演练截止时间：2026年6月8日 03:55 UTC（按「到店取药申请的演练时限为两小时」自动核算）

> **协同待办**：待售药方于2026年6月8日 03:55 UTC前接续药店发药回执。

#### 9. 售药方交付《药店发药回执》

2026年6月8日 09:58 UTC\+08:00 · 售药方（定点零售药店） → 参保购药人（登记就诊人）

[`confirmConfirmationDispense`](../delivery/release/openapi.json#/paths/~1purchases~1%7BcontractId%7D~1dispense~1confirmation/post) · `ev:confirm-dispense`

- **承接第 8 步**：参保购药人申请《到店取药申请》

药师核对后交付药品并签章，药店登记处方核销流水 USED\-04。

##### 药店发药回执

- 确认时间：2026年6月8日 09:58 UTC\+08:00
- 处方核销流水号：USED\-04
- 药师签章记录号：DISP\-04
- 处方号：RX\-04（按「药店发药回执沿用到店取药申请的处方号」自动核算）
