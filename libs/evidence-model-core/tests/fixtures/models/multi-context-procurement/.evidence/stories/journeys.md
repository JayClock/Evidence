# 端到端旅程

[业务故事](story.md) · [交互地图](../delivery/release/interaction-map.json) · [OpenAPI](../delivery/release/openapi.json)

<a id="journey-defect-escalation"></a>

## 质检争议

起点故事 [`defect-escalation`](story.md#story-defect-escalation)

```mermaid
flowchart TD
  s1["1. 询价方 · 智能装备全球采购招标建议书"]
  s2["2. 报价方 · 顶峰数控智能制造装备竞标技术报价单"]
  s1 --> s2
  s3["3. 询价方 · 高端智能装备国际采购主买卖契约"]
  s2 --> s3
  s4["4. 资金托管委托人 · 买方与托管行资金托管协议"]
  s3 --> s4
  s5["5. 卖方 · 首期生产预付款支付请求"]
  s4 --> s5
  s6["6. 买方 · 首期预付款到账回执登记"]
  s5 --> s6
  s7["7. 买方 · 整机出厂及航运交付催告请求"]
  s6 --> s7
  s8["8. 卖方 · 国际海运多式联运提单签收确认"]
  s7 --> s8
  s9["9. 卖方 · 通标技术检验证书备案"]
  s8 --> s9
  s10["10. 资金托管委托人 · 托管冻结请求"]
  s9 --> s10
  s11["11. 托管结算代理人 · 托管冻结确认"]
  s10 --> s11
```

| 步骤 | 上下文与故事 | 步骤引用 | 执行方与凭证 | operationId 与 HAL rel |
| --- | --- | --- | --- | --- |
| <a id="journey-defect-escalation-step-1"></a>1 | 设备寻源比选 · [采购询价报价与签约：设备寻源比选](story.md#story-procurement-signing-ctx-sourcing) | `procurement-signing-ctx-sourcing#step-1` | 询价方 · 智能装备全球采购招标建议书 | [`openDocSourcingRfp`](../delivery/release/paths/doc-sourcing-rfps.json#/post) · `ev:open-doc-sourcing-rfp` |
| <a id="journey-defect-escalation-step-2"></a>2 | 设备寻源比选 · [采购询价报价与签约：设备寻源比选](story.md#story-procurement-signing-ctx-sourcing) | `procurement-signing-ctx-sourcing#step-2` | 报价方 · 顶峰数控智能制造装备竞标技术报价单 | [`proposeDocSupplierProposal`](../delivery/release/paths/doc-sourcing-rfps--rfpId--doc-supplier-proposal.json#/post) · `ev:propose-doc-supplier-proposal` |
| <a id="journey-defect-escalation-step-3"></a>3 | 智能装备采购 · [采购询价报价与签约](story.md#story-procurement-signing) | `procurement-signing#step-3` | 询价方 · 高端智能装备国际采购主买卖契约 | [`sign-from-doc-supplier-proposalDocProcurementContract`](../delivery/release/paths/doc-sourcing-rfps--rfpId--doc-supplier-proposal--doc-procurement-contracts.json#/post) · `ev:sign-doc-procurement-contract` |
| <a id="journey-defect-escalation-step-4"></a>4 | 资金托管监管 · [签署资金托管协议](story.md#story-escrow-signing) | `escrow-signing#step-4` | 资金托管委托人 · 买方与托管行资金托管协议 | [`signDocEscrowAgreement`](../delivery/release/paths/doc-escrow-agreements.json#/post) · `ev:sign-doc-escrow-agreement` |
| <a id="journey-defect-escalation-step-5"></a>5 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-5` | 卖方 · 首期生产预付款支付请求 | [`requestReqAdvancePayment`](../delivery/release/paths/doc-procurement-contracts--contractId--req-advance-payment.json#/post) · `ev:request-req-advance-payment` |
| <a id="journey-defect-escalation-step-6"></a>6 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-6` | 买方 · 首期预付款到账回执登记 | [`confirmConfAdvancePayment`](../delivery/release/paths/doc-procurement-contracts--contractId--req-advance-payment--confirmation.json#/post) · `ev:confirm-conf-advance-payment` |
| <a id="journey-defect-escalation-step-7"></a>7 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-7` | 买方 · 整机出厂及航运交付催告请求 | [`requestReqEquipmentDelivery`](../delivery/release/paths/doc-procurement-contracts--contractId--req-equipment-deliveries.json#/post) · `ev:request-req-equipment-delivery` |
| <a id="journey-defect-escalation-step-8"></a>8 | 智能装备采购 · [质检争议：智能装备采购](story.md#story-defect-escalation-ctx-main-procurement) | `defect-escalation-ctx-main-procurement#step-8` | 卖方 · 国际海运多式联运提单签收确认 | [`confirmConfEquipmentDelivery`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--confirmation--conf-equipment-delivery.json#/post) · `ev:confirm-conf-equipment-delivery` |
| <a id="journey-defect-escalation-step-9"></a>9 | 智能装备采购 · [质检争议：智能装备采购](story.md#story-defect-escalation-ctx-main-procurement) | `defect-escalation-ctx-main-procurement#step-9` | 卖方 · 通标技术检验证书备案 | [`confirmDocSgsInspectionCert`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--confirmation--doc-sgs-inspection-cert.json#/post) · `ev:confirm-doc-sgs-inspection-cert` |
| <a id="journey-defect-escalation-step-10"></a>10 | 资金托管监管 · [质检争议](story.md#story-defect-escalation) | `defect-escalation#step-10` | 资金托管委托人 · 托管冻结请求 | [`requestReqEscrowFreeze`](../delivery/release/paths/doc-escrow-agreements--contractId--req-escrow-freeze.json#/post) · 直接调用 |
| <a id="journey-defect-escalation-step-11"></a>11 | 资金托管监管 · [质检争议](story.md#story-defect-escalation) | `defect-escalation#step-11` | 托管结算代理人 · 托管冻结确认 | 未绑定已发布操作 |

<a id="journey-escrow-release"></a>

## 验收后解付尾款

起点故事 [`escrow-release`](story.md#story-escrow-release)

```mermaid
flowchart TD
  s1["1. 询价方 · 智能装备全球采购招标建议书"]
  s2["2. 报价方 · 顶峰数控智能制造装备竞标技术报价单"]
  s1 --> s2
  s3["3. 询价方 · 高端智能装备国际采购主买卖契约"]
  s2 --> s3
  s4["4. 资金托管委托人 · 买方与托管行资金托管协议"]
  s3 --> s4
  s5["5. 卖方 · 首期生产预付款支付请求"]
  s4 --> s5
  s6["6. 买方 · 首期预付款到账回执登记"]
  s5 --> s6
  s7["7. 买方 · 整机出厂及航运交付催告请求"]
  s6 --> s7
  s8["8. 卖方 · 国际海运多式联运提单签收确认"]
  s7 --> s8
  s9["9. 卖方 · 通标技术检验证书备案"]
  s8 --> s9
  s10["10. 资金托管委托人 · 验收合格后托管尾款放款请求"]
  s9 --> s10
  s11["11. 托管结算代理人 · 托管尾款清算放款确认"]
  s10 --> s11
```

| 步骤 | 上下文与故事 | 步骤引用 | 执行方与凭证 | operationId 与 HAL rel |
| --- | --- | --- | --- | --- |
| <a id="journey-escrow-release-step-1"></a>1 | 设备寻源比选 · [采购询价报价与签约：设备寻源比选](story.md#story-procurement-signing-ctx-sourcing) | `procurement-signing-ctx-sourcing#step-1` | 询价方 · 智能装备全球采购招标建议书 | [`openDocSourcingRfp`](../delivery/release/paths/doc-sourcing-rfps.json#/post) · `ev:open-doc-sourcing-rfp` |
| <a id="journey-escrow-release-step-2"></a>2 | 设备寻源比选 · [采购询价报价与签约：设备寻源比选](story.md#story-procurement-signing-ctx-sourcing) | `procurement-signing-ctx-sourcing#step-2` | 报价方 · 顶峰数控智能制造装备竞标技术报价单 | [`proposeDocSupplierProposal`](../delivery/release/paths/doc-sourcing-rfps--rfpId--doc-supplier-proposal.json#/post) · `ev:propose-doc-supplier-proposal` |
| <a id="journey-escrow-release-step-3"></a>3 | 智能装备采购 · [采购询价报价与签约](story.md#story-procurement-signing) | `procurement-signing#step-3` | 询价方 · 高端智能装备国际采购主买卖契约 | [`sign-from-doc-supplier-proposalDocProcurementContract`](../delivery/release/paths/doc-sourcing-rfps--rfpId--doc-supplier-proposal--doc-procurement-contracts.json#/post) · `ev:sign-doc-procurement-contract` |
| <a id="journey-escrow-release-step-4"></a>4 | 资金托管监管 · [签署资金托管协议](story.md#story-escrow-signing) | `escrow-signing#step-4` | 资金托管委托人 · 买方与托管行资金托管协议 | [`signDocEscrowAgreement`](../delivery/release/paths/doc-escrow-agreements.json#/post) · `ev:sign-doc-escrow-agreement` |
| <a id="journey-escrow-release-step-5"></a>5 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-5` | 卖方 · 首期生产预付款支付请求 | [`requestReqAdvancePayment`](../delivery/release/paths/doc-procurement-contracts--contractId--req-advance-payment.json#/post) · `ev:request-req-advance-payment` |
| <a id="journey-escrow-release-step-6"></a>6 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-6` | 买方 · 首期预付款到账回执登记 | [`confirmConfAdvancePayment`](../delivery/release/paths/doc-procurement-contracts--contractId--req-advance-payment--confirmation.json#/post) · `ev:confirm-conf-advance-payment` |
| <a id="journey-escrow-release-step-7"></a>7 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-7` | 买方 · 整机出厂及航运交付催告请求 | [`requestReqEquipmentDelivery`](../delivery/release/paths/doc-procurement-contracts--contractId--req-equipment-deliveries.json#/post) · `ev:request-req-equipment-delivery` |
| <a id="journey-escrow-release-step-8"></a>8 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-8` | 卖方 · 国际海运多式联运提单签收确认 | [`confirmConfEquipmentDelivery`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--confirmation--conf-equipment-delivery.json#/post) · `ev:confirm-conf-equipment-delivery` |
| <a id="journey-escrow-release-step-9"></a>9 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-9` | 卖方 · 通标技术检验证书备案 | [`confirmDocSgsInspectionCert`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--confirmation--doc-sgs-inspection-cert.json#/post) · `ev:confirm-doc-sgs-inspection-cert` |
| <a id="journey-escrow-release-step-10"></a>10 | 资金托管监管 · [验收后解付尾款](story.md#story-escrow-release) | `escrow-release#step-10` | 资金托管委托人 · 验收合格后托管尾款放款请求 | [`requestReqEscrowRelease`](../delivery/release/paths/doc-escrow-agreements--contractId--req-escrow-release.json#/post) · `ev:request-req-escrow-release` |
| <a id="journey-escrow-release-step-11"></a>11 | 资金托管监管 · [验收后解付尾款](story.md#story-escrow-release) | `escrow-release#step-11` | 托管结算代理人 · 托管尾款清算放款确认 | [`confirmConfEscrowRelease`](../delivery/release/paths/doc-escrow-agreements--contractId--req-escrow-release--confirmation.json#/post) · `ev:confirm-conf-escrow-release` |

<a id="journey-escrow-signing"></a>

## 签署资金托管协议

起点故事 [`escrow-signing`](story.md#story-escrow-signing)

```mermaid
flowchart TD
  s1["1. 询价方 · 智能装备全球采购招标建议书"]
  s2["2. 报价方 · 顶峰数控智能制造装备竞标技术报价单"]
  s1 --> s2
  s3["3. 询价方 · 高端智能装备国际采购主买卖契约"]
  s2 --> s3
  s4["4. 资金托管委托人 · 买方与托管行资金托管协议"]
  s3 --> s4
```

| 步骤 | 上下文与故事 | 步骤引用 | 执行方与凭证 | operationId 与 HAL rel |
| --- | --- | --- | --- | --- |
| <a id="journey-escrow-signing-step-1"></a>1 | 设备寻源比选 · [采购询价报价与签约：设备寻源比选](story.md#story-procurement-signing-ctx-sourcing) | `procurement-signing-ctx-sourcing#step-1` | 询价方 · 智能装备全球采购招标建议书 | [`openDocSourcingRfp`](../delivery/release/paths/doc-sourcing-rfps.json#/post) · `ev:open-doc-sourcing-rfp` |
| <a id="journey-escrow-signing-step-2"></a>2 | 设备寻源比选 · [采购询价报价与签约：设备寻源比选](story.md#story-procurement-signing-ctx-sourcing) | `procurement-signing-ctx-sourcing#step-2` | 报价方 · 顶峰数控智能制造装备竞标技术报价单 | [`proposeDocSupplierProposal`](../delivery/release/paths/doc-sourcing-rfps--rfpId--doc-supplier-proposal.json#/post) · `ev:propose-doc-supplier-proposal` |
| <a id="journey-escrow-signing-step-3"></a>3 | 智能装备采购 · [采购询价报价与签约](story.md#story-procurement-signing) | `procurement-signing#step-3` | 询价方 · 高端智能装备国际采购主买卖契约 | [`sign-from-doc-supplier-proposalDocProcurementContract`](../delivery/release/paths/doc-sourcing-rfps--rfpId--doc-supplier-proposal--doc-procurement-contracts.json#/post) · `ev:sign-doc-procurement-contract` |
| <a id="journey-escrow-signing-step-4"></a>4 | 资金托管监管 · [签署资金托管协议](story.md#story-escrow-signing) | `escrow-signing#step-4` | 资金托管委托人 · 买方与托管行资金托管协议 | [`signDocEscrowAgreement`](../delivery/release/paths/doc-escrow-agreements.json#/post) · `ev:sign-doc-escrow-agreement` |

<a id="journey-happy-path"></a>

## 顺畅履约

起点故事 [`happy-path`](story.md#story-happy-path)

```mermaid
flowchart TD
  s1["1. 询价方 · 智能装备全球采购招标建议书"]
  s2["2. 报价方 · 顶峰数控智能制造装备竞标技术报价单"]
  s1 --> s2
  s3["3. 询价方 · 高端智能装备国际采购主买卖契约"]
  s2 --> s3
  s4["4. 资金托管委托人 · 买方与托管行资金托管协议"]
  s3 --> s4
  s5["5. 卖方 · 首期生产预付款支付请求"]
  s4 --> s5
  s6["6. 买方 · 首期预付款到账回执登记"]
  s5 --> s6
  s7["7. 买方 · 整机出厂及航运交付催告请求"]
  s6 --> s7
  s8["8. 卖方 · 国际海运多式联运提单签收确认"]
  s7 --> s8
  s9["9. 卖方 · 通标技术检验证书备案"]
  s8 --> s9
```

| 步骤 | 上下文与故事 | 步骤引用 | 执行方与凭证 | operationId 与 HAL rel |
| --- | --- | --- | --- | --- |
| <a id="journey-happy-path-step-1"></a>1 | 设备寻源比选 · [采购询价报价与签约：设备寻源比选](story.md#story-procurement-signing-ctx-sourcing) | `procurement-signing-ctx-sourcing#step-1` | 询价方 · 智能装备全球采购招标建议书 | [`openDocSourcingRfp`](../delivery/release/paths/doc-sourcing-rfps.json#/post) · `ev:open-doc-sourcing-rfp` |
| <a id="journey-happy-path-step-2"></a>2 | 设备寻源比选 · [采购询价报价与签约：设备寻源比选](story.md#story-procurement-signing-ctx-sourcing) | `procurement-signing-ctx-sourcing#step-2` | 报价方 · 顶峰数控智能制造装备竞标技术报价单 | [`proposeDocSupplierProposal`](../delivery/release/paths/doc-sourcing-rfps--rfpId--doc-supplier-proposal.json#/post) · `ev:propose-doc-supplier-proposal` |
| <a id="journey-happy-path-step-3"></a>3 | 智能装备采购 · [采购询价报价与签约](story.md#story-procurement-signing) | `procurement-signing#step-3` | 询价方 · 高端智能装备国际采购主买卖契约 | [`sign-from-doc-supplier-proposalDocProcurementContract`](../delivery/release/paths/doc-sourcing-rfps--rfpId--doc-supplier-proposal--doc-procurement-contracts.json#/post) · `ev:sign-doc-procurement-contract` |
| <a id="journey-happy-path-step-4"></a>4 | 资金托管监管 · [签署资金托管协议](story.md#story-escrow-signing) | `escrow-signing#step-4` | 资金托管委托人 · 买方与托管行资金托管协议 | [`signDocEscrowAgreement`](../delivery/release/paths/doc-escrow-agreements.json#/post) · `ev:sign-doc-escrow-agreement` |
| <a id="journey-happy-path-step-5"></a>5 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-5` | 卖方 · 首期生产预付款支付请求 | [`requestReqAdvancePayment`](../delivery/release/paths/doc-procurement-contracts--contractId--req-advance-payment.json#/post) · `ev:request-req-advance-payment` |
| <a id="journey-happy-path-step-6"></a>6 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-6` | 买方 · 首期预付款到账回执登记 | [`confirmConfAdvancePayment`](../delivery/release/paths/doc-procurement-contracts--contractId--req-advance-payment--confirmation.json#/post) · `ev:confirm-conf-advance-payment` |
| <a id="journey-happy-path-step-7"></a>7 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-7` | 买方 · 整机出厂及航运交付催告请求 | [`requestReqEquipmentDelivery`](../delivery/release/paths/doc-procurement-contracts--contractId--req-equipment-deliveries.json#/post) · `ev:request-req-equipment-delivery` |
| <a id="journey-happy-path-step-8"></a>8 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-8` | 卖方 · 国际海运多式联运提单签收确认 | [`confirmConfEquipmentDelivery`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--confirmation--conf-equipment-delivery.json#/post) · `ev:confirm-conf-equipment-delivery` |
| <a id="journey-happy-path-step-9"></a>9 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-9` | 卖方 · 通标技术检验证书备案 | [`confirmDocSgsInspectionCert`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--confirmation--doc-sgs-inspection-cert.json#/post) · `ev:confirm-doc-sgs-inspection-cert` |

<a id="journey-late-delivery"></a>

## 逾期交货

起点故事 [`late-delivery`](story.md#story-late-delivery)

```mermaid
flowchart TD
  s1["1. 询价方 · 智能装备全球采购招标建议书"]
  s2["2. 报价方 · 顶峰数控智能制造装备竞标技术报价单"]
  s1 --> s2
  s3["3. 询价方 · 高端智能装备国际采购主买卖契约"]
  s2 --> s3
  s4["4. 资金托管委托人 · 买方与托管行资金托管协议"]
  s3 --> s4
  s5["5. 卖方 · 首期生产预付款支付请求"]
  s4 --> s5
  s6["6. 买方 · 首期预付款到账回执登记"]
  s5 --> s6
  s7["7. 买方 · 整机出厂及航运交付催告请求"]
  s6 --> s7
  s8["8. 卖方 · 国际海运多式联运提单签收确认"]
  s7 --> s8
  s9["9. 买方 · 交货逾期违约赔偿与滞纳金索赔请求"]
  s8 --> s9
  s10["10. 卖方 · 通标技术检验证书备案"]
  s9 --> s10
  s11["11. 卖方 · 违约金抵扣与赔偿结清确认凭据"]
  s10 --> s11
  s12["12. 资金托管委托人 · 验收合格后托管尾款放款请求"]
  s11 --> s12
  s13["13. 托管结算代理人 · 托管尾款清算放款确认"]
  s12 --> s13
```

| 步骤 | 上下文与故事 | 步骤引用 | 执行方与凭证 | operationId 与 HAL rel |
| --- | --- | --- | --- | --- |
| <a id="journey-late-delivery-step-1"></a>1 | 设备寻源比选 · [采购询价报价与签约：设备寻源比选](story.md#story-procurement-signing-ctx-sourcing) | `procurement-signing-ctx-sourcing#step-1` | 询价方 · 智能装备全球采购招标建议书 | [`openDocSourcingRfp`](../delivery/release/paths/doc-sourcing-rfps.json#/post) · `ev:open-doc-sourcing-rfp` |
| <a id="journey-late-delivery-step-2"></a>2 | 设备寻源比选 · [采购询价报价与签约：设备寻源比选](story.md#story-procurement-signing-ctx-sourcing) | `procurement-signing-ctx-sourcing#step-2` | 报价方 · 顶峰数控智能制造装备竞标技术报价单 | [`proposeDocSupplierProposal`](../delivery/release/paths/doc-sourcing-rfps--rfpId--doc-supplier-proposal.json#/post) · `ev:propose-doc-supplier-proposal` |
| <a id="journey-late-delivery-step-3"></a>3 | 智能装备采购 · [采购询价报价与签约](story.md#story-procurement-signing) | `procurement-signing#step-3` | 询价方 · 高端智能装备国际采购主买卖契约 | [`sign-from-doc-supplier-proposalDocProcurementContract`](../delivery/release/paths/doc-sourcing-rfps--rfpId--doc-supplier-proposal--doc-procurement-contracts.json#/post) · `ev:sign-doc-procurement-contract` |
| <a id="journey-late-delivery-step-4"></a>4 | 资金托管监管 · [签署资金托管协议](story.md#story-escrow-signing) | `escrow-signing#step-4` | 资金托管委托人 · 买方与托管行资金托管协议 | [`signDocEscrowAgreement`](../delivery/release/paths/doc-escrow-agreements.json#/post) · `ev:sign-doc-escrow-agreement` |
| <a id="journey-late-delivery-step-5"></a>5 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-5` | 卖方 · 首期生产预付款支付请求 | [`requestReqAdvancePayment`](../delivery/release/paths/doc-procurement-contracts--contractId--req-advance-payment.json#/post) · `ev:request-req-advance-payment` |
| <a id="journey-late-delivery-step-6"></a>6 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-6` | 买方 · 首期预付款到账回执登记 | [`confirmConfAdvancePayment`](../delivery/release/paths/doc-procurement-contracts--contractId--req-advance-payment--confirmation.json#/post) · `ev:confirm-conf-advance-payment` |
| <a id="journey-late-delivery-step-7"></a>7 | 智能装备采购 · [顺畅履约](story.md#story-happy-path) | `happy-path#step-7` | 买方 · 整机出厂及航运交付催告请求 | [`requestReqEquipmentDelivery`](../delivery/release/paths/doc-procurement-contracts--contractId--req-equipment-deliveries.json#/post) · `ev:request-req-equipment-delivery` |
| <a id="journey-late-delivery-step-8"></a>8 | 智能装备采购 · [逾期交货：智能装备采购](story.md#story-late-delivery-ctx-main-procurement) | `late-delivery-ctx-main-procurement#step-8` | 卖方 · 国际海运多式联运提单签收确认 | [`confirmConfEquipmentDelivery`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--confirmation--conf-equipment-delivery.json#/post) · `ev:confirm-conf-equipment-delivery` |
| <a id="journey-late-delivery-step-9"></a>9 | 智能装备采购 · [逾期交货：智能装备采购](story.md#story-late-delivery-ctx-main-procurement) | `late-delivery-ctx-main-procurement#step-9` | 买方 · 交货逾期违约赔偿与滞纳金索赔请求 | [`branch-rel-breach-claims-overdueReqBreachPenalty`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--compensations--req-breach-penalty.json#/post) · `ev:compensate-req-breach-penalty` |
| <a id="journey-late-delivery-step-10"></a>10 | 智能装备采购 · [逾期交货：智能装备采购](story.md#story-late-delivery-ctx-main-procurement) | `late-delivery-ctx-main-procurement#step-10` | 卖方 · 通标技术检验证书备案 | [`confirmDocSgsInspectionCert`](../delivery/release/paths/req-equipment-deliveries--reqEquipmentDeliveryId--confirmation--doc-sgs-inspection-cert.json#/post) · `ev:confirm-doc-sgs-inspection-cert` |
| <a id="journey-late-delivery-step-11"></a>11 | 智能装备采购 · [逾期交货：智能装备采购](story.md#story-late-delivery-ctx-main-procurement) | `late-delivery-ctx-main-procurement#step-11` | 卖方 · 违约金抵扣与赔偿结清确认凭据 | 未绑定已发布操作 |
| <a id="journey-late-delivery-step-12"></a>12 | 资金托管监管 · [逾期交货](story.md#story-late-delivery) | `late-delivery#step-12` | 资金托管委托人 · 验收合格后托管尾款放款请求 | [`requestReqEscrowRelease`](../delivery/release/paths/doc-escrow-agreements--contractId--req-escrow-release.json#/post) · `ev:request-req-escrow-release` |
| <a id="journey-late-delivery-step-13"></a>13 | 资金托管监管 · [逾期交货](story.md#story-late-delivery) | `late-delivery#step-13` | 托管结算代理人 · 托管尾款清算放款确认 | [`confirmConfEscrowRelease`](../delivery/release/paths/doc-escrow-agreements--contractId--req-escrow-release--confirmation.json#/post) · `ev:confirm-conf-escrow-release` |

<a id="journey-procurement-signing"></a>

## 采购询价报价与签约

起点故事 [`procurement-signing`](story.md#story-procurement-signing)

```mermaid
flowchart TD
  s1["1. 询价方 · 智能装备全球采购招标建议书"]
  s2["2. 报价方 · 顶峰数控智能制造装备竞标技术报价单"]
  s1 --> s2
  s3["3. 询价方 · 高端智能装备国际采购主买卖契约"]
  s2 --> s3
```

| 步骤 | 上下文与故事 | 步骤引用 | 执行方与凭证 | operationId 与 HAL rel |
| --- | --- | --- | --- | --- |
| <a id="journey-procurement-signing-step-1"></a>1 | 设备寻源比选 · [采购询价报价与签约：设备寻源比选](story.md#story-procurement-signing-ctx-sourcing) | `procurement-signing-ctx-sourcing#step-1` | 询价方 · 智能装备全球采购招标建议书 | [`openDocSourcingRfp`](../delivery/release/paths/doc-sourcing-rfps.json#/post) · `ev:open-doc-sourcing-rfp` |
| <a id="journey-procurement-signing-step-2"></a>2 | 设备寻源比选 · [采购询价报价与签约：设备寻源比选](story.md#story-procurement-signing-ctx-sourcing) | `procurement-signing-ctx-sourcing#step-2` | 报价方 · 顶峰数控智能制造装备竞标技术报价单 | [`proposeDocSupplierProposal`](../delivery/release/paths/doc-sourcing-rfps--rfpId--doc-supplier-proposal.json#/post) · `ev:propose-doc-supplier-proposal` |
| <a id="journey-procurement-signing-step-3"></a>3 | 智能装备采购 · [采购询价报价与签约](story.md#story-procurement-signing) | `procurement-signing#step-3` | 询价方 · 高端智能装备国际采购主买卖契约 | [`sign-from-doc-supplier-proposalDocProcurementContract`](../delivery/release/paths/doc-sourcing-rfps--rfpId--doc-supplier-proposal--doc-procurement-contracts.json#/post) · `ev:sign-doc-procurement-contract` |
