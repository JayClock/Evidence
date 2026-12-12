# 业务故事

> 业务示例 · 非真实凭证

## 故事列表与分支

- **资金托管监管**
  - 质检争议 \(defect\-escalation\)
  - 验收后解付尾款 \(escrow\-release\)
  - 签署资金托管协议 \(escrow\-signing\)
  - 逾期交货 \(late\-delivery\)
- **智能装备采购**
  - 顺畅履约 \(happy\-path\)
    - 质检争议：智能装备采购 \(defect\-escalation\-ctx\-main\-procurement\) ← happy\-path\#step\-7
    - 逾期交货：智能装备采购 \(late\-delivery\-ctx\-main\-procurement\) ← happy\-path\#step\-7
  - 采购询价报价与签约 \(procurement\-signing\)
- **设备寻源比选**
  - 采购询价报价与签约：设备寻源比选 \(procurement\-signing\-ctx\-sourcing\)

## 资金托管监管

<a id="story-defect-escalation"></a>

### 质检争议

**端到端旅程** [质检争议](journeys.md#journey-defect-escalation)

**业务目标**：逐步核对质检争议中的单据流转、经办责任与履约依据。

#### 1. 资金托管委托人就「冻结托管资金」发起《托管冻结请求》

2026年2月12日 10:00 UTC · 资金托管委托人（领航智能装备） → 托管结算代理人（远东信托银行）

[`requestReqEscrowFreeze`](../delivery/release/paths/doc-escrow-agreements--contractId--req-escrow-freeze.json#/post) · 直接调用


这一步以《买方与托管行资金托管协议》、《国际海运多式联运提单签收确认》、《通标技术检验证书备案》为依据。

2026年2月12日 10:00 UTC，资金托管委托人以《国际海运多式联运提单签收确认》作为《质押凭单》，向托管结算代理人就「冻结托管资金」发起《托管冻结请求》。

##### 托管冻结请求

- 冻结申请开始：2026年2月12日 10:00 UTC
- 冻结办理期限：2026年2月15日 10:00 UTC

> **协同待办**：待托管结算代理人接续托管冻结确认。

#### 2. 托管结算代理人就「冻结托管资金」出具《托管冻结确认》

2026年2月12日 11:00 UTC · 托管结算代理人（远东信托银行） → 资金托管委托人（领航智能装备）

未绑定已发布操作

- **承接第 1 步**：资金托管委托人就「冻结托管资金」发起《托管冻结请求》

这一步以《托管冻结请求》为依据。

2026年2月12日 11:00 UTC，托管结算代理人向资金托管委托人就「冻结托管资金」出具《托管冻结确认》。

##### 托管冻结确认

- 资金冻结标志：是
- 冻结确认时刻：2026年2月12日 11:00 UTC

<a id="story-escrow-release"></a>

### 验收后解付尾款

**端到端旅程** [验收后解付尾款](journeys.md#journey-escrow-release)

**业务目标**：逐步核对验收后解付尾款中的单据流转、经办责任与履约依据。

#### 1. 资金托管委托人就「释放托管尾款」发起《验收合格后托管尾款放款请求》

2026年2月11日 09:00 UTC · 资金托管委托人（领航智能装备） → 托管结算代理人（远东信托银行）

[`requestReqEscrowRelease`](../delivery/release/paths/doc-escrow-agreements--contractId--req-escrow-release.json#/post) · `ev:request-req-escrow-release`


这一步以《买方与托管行资金托管协议》、《通标技术检验证书备案》为依据。

2026年2月11日 09:00 UTC，资金托管委托人向托管结算代理人就「释放托管尾款」发起《验收合格后托管尾款放款请求》。

##### 验收合格后托管尾款放款请求

- 尾款放款金额：¥700,000\.00
- 放款窗口开始：2026年2月11日 09:00 UTC
- 放款窗口截止：2026年2月15日 18:00 UTC

> **协同待办**：待托管结算代理人于2026年2月15日 18:00 UTC前接续托管尾款清算放款确认。

#### 2. 托管结算代理人就「释放托管尾款」出具《托管尾款清算放款确认》

2026年2月11日 10:00 UTC · 托管结算代理人（远东信托银行） → 资金托管委托人（领航智能装备）

[`confirmConfEscrowRelease`](../delivery/release/paths/doc-escrow-agreements--contractId--req-escrow-release--confirmation.json#/post) · `ev:confirm-conf-escrow-release`

- **承接第 1 步**：资金托管委托人就「释放托管尾款」发起《验收合格后托管尾款放款请求》

这一步以《验收合格后托管尾款放款请求》为依据。

2026年2月11日 10:00 UTC，托管结算代理人向资金托管委托人就「释放托管尾款」出具《托管尾款清算放款确认》。

##### 托管尾款清算放款确认

- 实际放款金额：¥700,000\.00
- 放款确认时刻：2026年2月11日 10:00 UTC

<a id="story-escrow-signing"></a>

### 签署资金托管协议

**端到端旅程** [质检争议](journeys.md#journey-defect-escalation-step-4) · [验收后解付尾款](journeys.md#journey-escrow-release-step-4) · [签署资金托管协议](journeys.md#journey-escrow-signing) · [顺畅履约](journeys.md#journey-happy-path-step-4) · [逾期交货](journeys.md#journey-late-delivery-step-4)

**业务目标**：逐步核对签署资金托管协议中的单据流转、经办责任与履约依据。

#### 1. 资金托管委托人签署《买方与托管行资金托管协议》

2026年1月4日 09:00 UTC · 资金托管委托人（领航智能装备） → 托管结算代理人（远东信托银行）

[`signDocEscrowAgreement`](../delivery/release/paths/doc-escrow-agreements.json#/post) · `ev:sign-doc-escrow-agreement`


这一步以《高端智能装备国际采购主买卖契约》为依据。

2026年1月4日 09:00 UTC，资金托管委托人向托管结算代理人签署《买方与托管行资金托管协议》。

##### 买方与托管行资金托管协议

- 托管账户冻结资金：¥1,000,000\.00
- 托管协议签署时刻：2026年1月4日 09:00 UTC

<a id="story-late-delivery"></a>

### 逾期交货

**端到端旅程** [逾期交货](journeys.md#journey-late-delivery)

**业务目标**：逐步核对逾期交货中的单据流转、经办责任与履约依据。

#### 1. 资金托管委托人就「释放托管尾款」发起《验收合格后托管尾款放款请求》

2026年2月14日 09:00 UTC · 资金托管委托人（领航智能装备） → 托管结算代理人（远东信托银行）

[`requestReqEscrowRelease`](../delivery/release/paths/doc-escrow-agreements--contractId--req-escrow-release.json#/post) · `ev:request-req-escrow-release`


这一步以《买方与托管行资金托管协议》、《通标技术检验证书备案》、《违约金抵扣与赔偿结清确认凭据》为依据。

2026年2月14日 09:00 UTC，资金托管委托人向托管结算代理人就「释放托管尾款」发起《验收合格后托管尾款放款请求》。

##### 验收合格后托管尾款放款请求

- 尾款放款金额：¥699,000\.00
- 放款窗口开始：2026年2月14日 09:00 UTC
- 放款窗口截止：2026年2月17日 18:00 UTC

> **协同待办**：待托管结算代理人于2026年2月17日 18:00 UTC前接续托管尾款清算放款确认。

#### 2. 托管结算代理人就「释放托管尾款」出具《托管尾款清算放款确认》

2026年2月14日 10:00 UTC · 托管结算代理人（远东信托银行） → 资金托管委托人（领航智能装备）

[`confirmConfEscrowRelease`](../delivery/release/paths/doc-escrow-agreements--contractId--req-escrow-release--confirmation.json#/post) · `ev:confirm-conf-escrow-release`

- **承接第 1 步**：资金托管委托人就「释放托管尾款」发起《验收合格后托管尾款放款请求》

这一步以《验收合格后托管尾款放款请求》为依据。

2026年2月14日 10:00 UTC，托管结算代理人向资金托管委托人就「释放托管尾款」出具《托管尾款清算放款确认》。

##### 托管尾款清算放款确认

- 实际放款金额：¥699,000\.00
- 放款确认时刻：2026年2月14日 10:00 UTC

## 智能装备采购

<a id="story-defect-escalation-ctx-main-procurement"></a>

### 质检争议：智能装备采购

**端到端旅程** [质检争议](journeys.md#journey-defect-escalation-step-8)

**业务目标**：逐步核对质检争议：智能装备采购中的单据流转、经办责任与履约依据。

#### 1. 卖方就「完成整机出厂与航运交付」出具《国际海运多式联运提单签收确认》

2026年2月9日 09:00 UTC · 卖方（顶峰高精数控） → 买方（领航智能装备）

[`confirmConfEquipmentDelivery`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--confirmation--conf-equipment-delivery.json#/post) · `ev:confirm-conf-equipment-delivery`


这一步以《整机出厂及航运交付催告请求》为依据。

2026年2月9日 09:00 UTC，卖方向买方就「完成整机出厂与航运交付」出具《国际海运多式联运提单签收确认》。

这份单据也作为《质押凭单》。

##### 国际海运多式联运提单签收确认（扮演：质押凭单）

- 码头卸货签收时刻：2026年2月9日 09:00 UTC
- 口岸到货检验状态：待技术核验

> **协同待办**：待卖方接续通标技术检验证书备案。

#### 2. 卖方登记《通标技术检验证书备案》

2026年2月12日 09:00 UTC · 卖方（顶峰高精数控） → 买方（领航智能装备）

[`confirmDocSgsInspectionCert`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--confirmation--doc-sgs-inspection-cert.json#/post) · `ev:confirm-doc-sgs-inspection-cert`

- **承接第 1 步**：卖方就「完成整机出厂与航运交付」出具《国际海运多式联运提单签收确认》

这一步以《国际海运多式联运提单签收确认》为依据，并以《通标技术检验报告》为佐证。

2026年2月12日 09:00 UTC，卖方向买方登记《通标技术检验证书备案》。

##### 通标技术检验证书备案

- 安全合规核验通过标志：否
- 证书备案时刻：2026年2月12日 09:00 UTC
- ISO执行标准号：ISO\-10218

<a id="story-happy-path"></a>

### 顺畅履约

**端到端旅程** [质检争议](journeys.md#journey-defect-escalation-step-5) · [验收后解付尾款](journeys.md#journey-escrow-release-step-5) · [顺畅履约](journeys.md#journey-happy-path) · [逾期交货](journeys.md#journey-late-delivery-step-5)

**业务目标**：逐步核对顺畅履约中的单据流转、经办责任与履约依据。

#### 1. 卖方就「支付首期生产预付款」发起《首期生产预付款支付请求》

2026年1月5日 09:00 UTC · 卖方（顶峰高精数控） → 买方（领航智能装备）

[`requestReqAdvancePayment`](../delivery/release/paths/doc-procurement-contracts--contractId--req-advance-payment.json#/post) · `ev:request-req-advance-payment`


这一步以《高端智能装备国际采购主买卖契约》、《买方与托管行资金托管协议》为依据。

2026年1月5日 09:00 UTC，卖方向买方就「支付首期生产预付款」发起《首期生产预付款支付请求》。

##### 首期生产预付款支付请求

- 应付首期金额：¥300,000\.00
- 催付开放时间：2026年1月5日 09:00 UTC
- 支付最迟截止时间：2026年1月7日 18:00 UTC

> **协同待办**：待买方于2026年1月7日 18:00 UTC前接续首期预付款到账回执登记。

#### 2. 买方就「支付首期生产预付款」出具《首期预付款到账回执登记》

2026年1月6日 09:00 UTC · 买方（领航智能装备） → 卖方（顶峰高精数控）

[`confirmConfAdvancePayment`](../delivery/release/paths/doc-procurement-contracts--contractId--req-advance-payment--confirmation.json#/post) · `ev:confirm-conf-advance-payment`

- **承接第 1 步**：卖方就「支付首期生产预付款」发起《首期生产预付款支付请求》

这一步以《首期生产预付款支付请求》为依据。

2026年1月6日 09:00 UTC，买方向卖方就「支付首期生产预付款」出具《首期预付款到账回执登记》。

##### 首期预付款到账回执登记

- 实付到账金额：¥300,000\.00
- 到账回执登记时刻：2026年1月6日 09:00 UTC

> **协同待办**：待买方接续整机出厂及航运交付催告请求。

#### 3. 买方就「完成整机出厂与航运交付」发起《整机出厂及航运交付催告请求》

2026年1月7日 09:00 UTC · 买方（领航智能装备） → 卖方（顶峰高精数控）

[`requestReqEquipmentDelivery`](../delivery/release/paths/doc-procurement-contracts--contractId--req-equipment-deliveries.json#/post) · `ev:request-req-equipment-delivery`

- **承接第 2 步**：买方就「支付首期生产预付款」出具《首期预付款到账回执登记》

这一步以《首期预付款到账回执登记》为依据。

2026年1月7日 09:00 UTC，买方向卖方就「完成整机出厂与航运交付」发起《整机出厂及航运交付催告请求》。

##### 整机出厂及航运交付催告请求

- 交付机组数量：2
- 提货窗口起始时间：2026年1月7日 09:00 UTC
- 交货合同最后时限：2026年2月10日 09:00 UTC

> **协同待办**：待卖方于2026年2月10日 09:00 UTC前接续国际海运多式联运提单签收确认、通标技术检验证书备案。

#### 4. 卖方就「完成整机出厂与航运交付」出具《国际海运多式联运提单签收确认》

2026年2月9日 09:00 UTC · 卖方（顶峰高精数控） → 买方（领航智能装备）

[`confirmConfEquipmentDelivery`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--confirmation--conf-equipment-delivery.json#/post) · `ev:confirm-conf-equipment-delivery`

- **承接第 3 步**：买方就「完成整机出厂与航运交付」发起《整机出厂及航运交付催告请求》

这一步以《整机出厂及航运交付催告请求》为依据。

2026年2月9日 09:00 UTC，卖方向买方就「完成整机出厂与航运交付」出具《国际海运多式联运提单签收确认》。

这份单据也作为《质押凭单》。

##### 国际海运多式联运提单签收确认（扮演：质押凭单）

- 码头卸货签收时刻：2026年2月9日 09:00 UTC
- 口岸到货检验状态：已到港

> **协同待办**：待卖方接续通标技术检验证书备案。

#### 5. 卖方登记《通标技术检验证书备案》

2026年2月10日 10:00 UTC · 卖方（顶峰高精数控） → 买方（领航智能装备）

[`confirmDocSgsInspectionCert`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--confirmation--doc-sgs-inspection-cert.json#/post) · `ev:confirm-doc-sgs-inspection-cert`

- **承接第 4 步**：卖方就「完成整机出厂与航运交付」出具《国际海运多式联运提单签收确认》

这一步以《国际海运多式联运提单签收确认》为依据，并以《通标技术检验报告》为佐证。

2026年2月10日 10:00 UTC，卖方向买方登记《通标技术检验证书备案》。

##### 通标技术检验证书备案

- 安全合规核验通过标志：是
- 证书备案时刻：2026年2月10日 10:00 UTC
- ISO执行标准号：ISO\-10218

<a id="story-late-delivery-ctx-main-procurement"></a>

### 逾期交货：智能装备采购

**端到端旅程** [逾期交货](journeys.md#journey-late-delivery-step-8)

**业务目标**：逐步核对逾期交货：智能装备采购中的单据流转、经办责任与履约依据。

#### 1. 卖方就「完成整机出厂与航运交付」出具《国际海运多式联运提单签收确认》

2026年2月12日 09:00 UTC · 卖方（顶峰高精数控） → 买方（领航智能装备）

[`confirmConfEquipmentDelivery`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--confirmation--conf-equipment-delivery.json#/post) · `ev:confirm-conf-equipment-delivery`


这一步以《整机出厂及航运交付催告请求》为依据。

2026年2月12日 09:00 UTC，卖方向买方就「完成整机出厂与航运交付」出具《国际海运多式联运提单签收确认》。

这份单据也作为《质押凭单》。

##### 国际海运多式联运提单签收确认（扮演：质押凭单）

- 码头卸货签收时刻：2026年2月12日 09:00 UTC
- 口岸到货检验状态：逾期到港

> **协同待办**：待接续交货逾期违约赔偿与滞纳金索赔请求、通标技术检验证书备案，责任方待明确。

#### 2. 买方就「赔付交货逾期违约金」发起《交货逾期违约赔偿与滞纳金索赔请求》

2026年2月12日 10:00 UTC · 买方（领航智能装备） → 卖方（顶峰高精数控）

[`branch-rel-breach-claims-overdueReqBreachPenalty`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--compensations--req-breach-penalty.json#/post) · `ev:compensate-req-breach-penalty`

- **承接第 1 步**：卖方就「完成整机出厂与航运交付」出具《国际海运多式联运提单签收确认》

这一步以《整机出厂及航运交付催告请求》、《国际海运多式联运提单签收确认》为依据。

2026年2月12日 10:00 UTC，买方向卖方就「赔付交货逾期违约金」发起《交货逾期违约赔偿与滞纳金索赔请求》。

##### 交货逾期违约赔偿与滞纳金索赔请求

- 实际逾期天数：2
- 索赔主张发起时间：2026年2月12日 10:00 UTC
- 清偿宽限期截止时间：2026年2月15日 18:00 UTC
- 索赔违约金总额：¥1,000\.00（按「按逾期天数与固定日费率核算违约金」自动核算）

> **协同待办**：待卖方接续违约金抵扣与赔偿结清确认凭据。

#### 3. 卖方登记《通标技术检验证书备案》

2026年2月13日 09:00 UTC · 卖方（顶峰高精数控） → 买方（领航智能装备）

[`confirmDocSgsInspectionCert`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--confirmation--doc-sgs-inspection-cert.json#/post) · `ev:confirm-doc-sgs-inspection-cert`

- **承接第 1 步**：卖方就「完成整机出厂与航运交付」出具《国际海运多式联运提单签收确认》

这一步以《国际海运多式联运提单签收确认》为依据，并以《通标技术检验报告》为佐证。

2026年2月13日 09:00 UTC，卖方向买方登记《通标技术检验证书备案》。

##### 通标技术检验证书备案

- 安全合规核验通过标志：是
- 证书备案时刻：2026年2月13日 09:00 UTC
- ISO执行标准号：ISO\-10218

#### 4. 卖方就「赔付交货逾期违约金」出具《违约金抵扣与赔偿结清确认凭据》

2026年2月13日 10:00 UTC · 卖方（顶峰高精数控） → 买方（领航智能装备）

未绑定已发布操作

- **承接第 2 步**：买方就「赔付交货逾期违约金」发起《交货逾期违约赔偿与滞纳金索赔请求》

这一步以《交货逾期违约赔偿与滞纳金索赔请求》为依据。

2026年2月13日 10:00 UTC，卖方向买方就「赔付交货逾期违约金」出具《违约金抵扣与赔偿结清确认凭据》。

##### 违约金抵扣与赔偿结清确认凭据

- 实际结清违约金额：¥1,000\.00
- 违约清结确认时刻：2026年2月13日 10:00 UTC

<a id="story-procurement-signing"></a>

### 采购询价报价与签约

**端到端旅程** [质检争议](journeys.md#journey-defect-escalation-step-3) · [验收后解付尾款](journeys.md#journey-escrow-release-step-3) · [签署资金托管协议](journeys.md#journey-escrow-signing-step-3) · [顺畅履约](journeys.md#journey-happy-path-step-3) · [逾期交货](journeys.md#journey-late-delivery-step-3) · [采购询价报价与签约](journeys.md#journey-procurement-signing)

**业务目标**：逐步核对采购询价报价与签约中的单据流转、经办责任与履约依据。

#### 1. 询价方签署《高端智能装备国际采购主买卖契约》

2026年1月3日 09:00 UTC · 询价方（领航智能装备） → 报价方（顶峰高精数控）

[`sign-from-doc-supplier-proposalDocProcurementContract`](../delivery/release/paths/doc-sourcing-rfps--rfpId--doc-supplier-proposal--doc-procurement-contracts.json#/post) · `ev:sign-doc-procurement-contract`


这一步以《顶峰数控智能制造装备竞标技术报价单》为依据。

2026年1月3日 09:00 UTC，询价方向报价方签署《高端智能装备国际采购主买卖契约》。

##### 高端智能装备国际采购主买卖契约

- 合同签约总价：¥1,000,000\.00
- 到港交付期限（天）：35
- 预付款比例：0\.3
- 日罚息基准费率：0\.0005
- 契约签署生效时刻：2026年1月3日 09:00 UTC

## 设备寻源比选

<a id="story-procurement-signing-ctx-sourcing"></a>

### 采购询价报价与签约：设备寻源比选

**端到端旅程** [质检争议](journeys.md#journey-defect-escalation-step-1) · [验收后解付尾款](journeys.md#journey-escrow-release-step-1) · [签署资金托管协议](journeys.md#journey-escrow-signing-step-1) · [顺畅履约](journeys.md#journey-happy-path-step-1) · [逾期交货](journeys.md#journey-late-delivery-step-1) · [采购询价报价与签约](journeys.md#journey-procurement-signing-step-1)

**业务目标**：逐步核对采购询价报价与签约：设备寻源比选中的单据流转、经办责任与履约依据。

#### 1. 询价方发出《智能装备全球采购招标建议书》

2026年1月1日 09:00 UTC · 询价方（领航智能装备） → 报价方（顶峰高精数控）

[`openDocSourcingRfp`](../delivery/release/paths/doc-sourcing-rfps.json#/post) · `ev:open-doc-sourcing-rfp`

2026年1月1日 09:00 UTC，询价方向报价方发出《智能装备全球采购招标建议书》。

##### 智能装备全球采购招标建议书

- 采购预算上限：¥1,200,000\.00
- 招标启动时间：2026年1月1日 09:00 UTC
- 截标时间：2026年1月2日 18:00 UTC

> **协同闭环待补**：待报价方于2026年1月2日 18:00 UTC前落实顶峰数控智能制造装备竞标技术报价单。

#### 2. 报价方提交《顶峰数控智能制造装备竞标技术报价单》

2026年1月2日 09:00 UTC · 报价方（顶峰高精数控） → 询价方（领航智能装备）

[`proposeDocSupplierProposal`](../delivery/release/paths/doc-sourcing-rfps--rfpId--doc-supplier-proposal.json#/post) · `ev:propose-doc-supplier-proposal`

- **承接第 1 步**：询价方发出《智能装备全球采购招标建议书》

这一步以《智能装备全球采购招标建议书》为依据。

2026年1月2日 09:00 UTC，报价方向询价方提交《顶峰数控智能制造装备竞标技术报价单》。

##### 顶峰数控智能制造装备竞标技术报价单

- 投标总报价：¥1,000,000\.00
- 报价承诺生效时间：2026年1月2日 09:00 UTC
- 报价有效截止日：2026年1月4日 18:00 UTC
