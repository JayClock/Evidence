# 业务故事

> 业务示例 · 非真实凭证

## 故事列表与分支

- **家庭装修服务**
  - 两轮定制设计后签约开工 \(custom\-design\)
  - 按约定范围直接签约 \(direct\-signing\)
  - 选用整屋基础装修套餐 \(standard\-package\)
- **定制装修磋商**
  - 两轮定制设计后签约开工：定制装修磋商 \(custom\-design\-custom\-design\-bidding\)
- **装修套餐选购**
  - 选用整屋基础装修套餐：装修套餐选购 \(standard\-package\-package\-offering\)

## 家庭装修服务

<a id="story-custom-design"></a>

### 两轮定制设计后签约开工

**业务目标**：逐步核对两轮定制设计后签约开工中的单据流转、经办责任与履约依据。

#### 1. 委托设计方签署《装修服务合同》

2026年4月3日 09:00 UTC · 委托设计方（委托家庭） → 设计投标方（装修工作室）

[`sign-from-proposal.designContractRenovation`](../delivery/release/paths/designs--designId--renovations.json#/post) · `ev:sign-renovation`


委托设计方接受设计投标方的第二版《装修方案提案》，签署《装修服务合同》。双方约定的施工范围是厨房与卫生间翻新。

##### 装修服务合同

- 定制征询编号：《装修方案征询》
- 选定方案或套餐编号：《装修方案提案》
- 签订时间：2026年4月3日 09:00 UTC
- 约定施工范围：厨房与卫生间翻新

> **协同待办**：待业主接续开工申请。

#### 2. 业主发出《开工申请》

2026年4月4日 08:00 UTC · 业主（委托家庭） → 装修服务商（装修工作室）

[`requestRequestStartWork`](../delivery/release/paths/renovations--contractId--start-work.json#/post) · `ev:request-start-work`

- **承接第 1 步**：委托设计方签署《装修服务合同》

业主依《装修服务合同》向装修服务商发出《开工申请》，通知班组进场施工。开工申请有效至4月5日 08:00（UTC）。

##### 开工申请

- 发起时间：2026年4月4日 08:00 UTC
- 截止时间：2026年4月5日 08:00 UTC（按「开工申请自发起起 24 小时有效」自动核算）

> **协同待办**：待装修服务商于2026年4月5日 08:00 UTC前接续开工确认。

#### 3. 装修服务商出具《开工确认》

2026年4月4日 09:00 UTC · 装修服务商（装修工作室） → 业主（委托家庭）

[`confirmConfirmationStartWork`](../delivery/release/paths/renovations--contractId--start-work--confirmation.json#/post) · `ev:confirm-start-work`

- **承接第 2 步**：业主发出《开工申请》

装修服务商按《开工申请》安排班组进场，向业主出具《开工确认》。实际进场班组为 crew\-07，开工时间为4月4日 09:00（UTC）。

##### 开工确认

- 进场班组编号：crew\-07
- 确认时间：2026年4月4日 09:00 UTC

> **协同待办**：待装修服务商接续竣工交付申请。

#### 4. 装修服务商提交《竣工交付申请》

2026年4月20日 08:00 UTC · 装修服务商（装修工作室） → 业主（委托家庭）

[`requestRequestHandover`](../delivery/release/paths/renovations--contractId--handover.json#/post) · `ev:request-handover`

- **承接第 3 步**：装修服务商出具《开工确认》

装修服务商就《开工确认》对应的工程向业主提交《竣工交付申请》，请业主验收。申请截止时间为4月21日 08:00（UTC）。

##### 竣工交付申请

- 发起时间：2026年4月20日 08:00 UTC
- 截止时间：2026年4月21日 08:00 UTC（按「竣工交付申请自发起起 24 小时有效」自动核算）

> **协同待办**：待业主于2026年4月21日 08:00 UTC前接续竣工验收确认。

#### 5. 业主签发《竣工验收确认》

2026年4月20日 12:00 UTC · 业主（委托家庭） → 装修服务商（装修工作室）

[`confirmConfirmationHandover`](../delivery/release/paths/renovations--contractId--handover--confirmation.json#/post) · `ev:confirm-handover`

- **承接第 4 步**：装修服务商提交《竣工交付申请》

业主按《竣工交付申请》验收工程，向装修服务商签发《竣工验收确认》。本次验收通过的施工范围为厨房与卫生间翻新。

##### 竣工验收确认

- 确认时间：2026年4月20日 12:00 UTC
- 验收通过的施工范围：厨房与卫生间翻新

<a id="story-direct-signing"></a>

### 按约定范围直接签约

**业务目标**：逐步核对按约定范围直接签约中的单据流转、经办责任与履约依据。

#### 1. 业主签署《装修服务合同》

2026年4月3日 09:00 UTC · 业主（委托家庭） → 装修服务商（装修工作室）

[`signContractRenovation`](../delivery/release/paths/renovations.json#/post) · `ev:sign-renovation`

业主（委托家庭）与装修服务商（装修工作室）直接签署《装修服务合同》。双方约定的施工范围是客厅墙面翻新。

##### 装修服务合同

- 签订时间：2026年4月3日 09:00 UTC
- 约定施工范围：客厅墙面翻新

> **协同待办**：待业主接续开工申请。

#### 2. 业主发出《开工申请》

2026年4月4日 08:00 UTC · 业主（委托家庭） → 装修服务商（装修工作室）

[`requestRequestStartWork`](../delivery/release/paths/renovations--contractId--start-work.json#/post) · `ev:request-start-work`

- **承接第 1 步**：业主签署《装修服务合同》

业主依《装修服务合同》向装修服务商发出《开工申请》，通知班组进场施工。开工申请有效至4月5日 08:00（UTC）。

##### 开工申请

- 发起时间：2026年4月4日 08:00 UTC
- 截止时间：2026年4月5日 08:00 UTC（按「开工申请自发起起 24 小时有效」自动核算）

> **协同待办**：待装修服务商于2026年4月5日 08:00 UTC前接续开工确认。

#### 3. 装修服务商出具《开工确认》

2026年4月4日 09:00 UTC · 装修服务商（装修工作室） → 业主（委托家庭）

[`confirmConfirmationStartWork`](../delivery/release/paths/renovations--contractId--start-work--confirmation.json#/post) · `ev:confirm-start-work`

- **承接第 2 步**：业主发出《开工申请》

装修服务商按《开工申请》安排班组进场，向业主出具《开工确认》。实际进场班组为 crew\-07，开工时间为4月4日 09:00（UTC）。

##### 开工确认

- 进场班组编号：crew\-07
- 确认时间：2026年4月4日 09:00 UTC

> **协同待办**：待装修服务商接续竣工交付申请。

#### 4. 装修服务商提交《竣工交付申请》

2026年4月20日 08:00 UTC · 装修服务商（装修工作室） → 业主（委托家庭）

[`requestRequestHandover`](../delivery/release/paths/renovations--contractId--handover.json#/post) · `ev:request-handover`

- **承接第 3 步**：装修服务商出具《开工确认》

装修服务商就《开工确认》对应的工程向业主提交《竣工交付申请》，请业主验收。申请截止时间为4月21日 08:00（UTC）。

##### 竣工交付申请

- 发起时间：2026年4月20日 08:00 UTC
- 截止时间：2026年4月21日 08:00 UTC（按「竣工交付申请自发起起 24 小时有效」自动核算）

> **协同待办**：待业主于2026年4月21日 08:00 UTC前接续竣工验收确认。

#### 5. 业主签发《竣工验收确认》

2026年4月20日 12:00 UTC · 业主（委托家庭） → 装修服务商（装修工作室）

[`confirmConfirmationHandover`](../delivery/release/paths/renovations--contractId--handover--confirmation.json#/post) · `ev:confirm-handover`

- **承接第 4 步**：装修服务商提交《竣工交付申请》

业主按《竣工交付申请》验收工程，向装修服务商签发《竣工验收确认》。本次验收通过的施工范围为客厅墙面翻新。

##### 竣工验收确认

- 确认时间：2026年4月20日 12:00 UTC
- 验收通过的施工范围：客厅墙面翻新

<a id="story-standard-package"></a>

### 选用整屋基础装修套餐

**业务目标**：逐步核对选用整屋基础装修套餐中的单据流转、经办责任与履约依据。

#### 1. 套餐意向方签署《装修服务合同》

2026年4月3日 09:00 UTC · 套餐意向方（委托家庭） → 套餐提供方（装修工作室）

[`sign-from-proposal.packageContractRenovation`](../delivery/release/paths/packages--packageId--renovations.json#/post) · `ev:sign-renovation`


套餐意向方接受套餐提供方的《装修服务套餐》，签署《装修服务合同》。双方约定的施工范围是整屋基础装修。

##### 装修服务合同

- 选定方案或套餐编号：《装修服务套餐》
- 签订时间：2026年4月3日 09:00 UTC
- 约定施工范围：整屋基础装修

> **协同待办**：待业主接续开工申请。

#### 2. 业主发出《开工申请》

2026年4月4日 08:00 UTC · 业主（委托家庭） → 装修服务商（装修工作室）

[`requestRequestStartWork`](../delivery/release/paths/renovations--contractId--start-work.json#/post) · `ev:request-start-work`

- **承接第 1 步**：套餐意向方签署《装修服务合同》

业主依《装修服务合同》向装修服务商发出《开工申请》，通知班组进场施工。开工申请有效至4月5日 08:00（UTC）。

##### 开工申请

- 发起时间：2026年4月4日 08:00 UTC
- 截止时间：2026年4月5日 08:00 UTC（按「开工申请自发起起 24 小时有效」自动核算）

> **协同待办**：待装修服务商于2026年4月5日 08:00 UTC前接续开工确认。

#### 3. 装修服务商出具《开工确认》

2026年4月4日 09:00 UTC · 装修服务商（装修工作室） → 业主（委托家庭）

[`confirmConfirmationStartWork`](../delivery/release/paths/renovations--contractId--start-work--confirmation.json#/post) · `ev:confirm-start-work`

- **承接第 2 步**：业主发出《开工申请》

装修服务商按《开工申请》安排班组进场，向业主出具《开工确认》。实际进场班组为 crew\-07，开工时间为4月4日 09:00（UTC）。

##### 开工确认

- 进场班组编号：crew\-07
- 确认时间：2026年4月4日 09:00 UTC

> **协同待办**：待装修服务商接续竣工交付申请。

#### 4. 装修服务商提交《竣工交付申请》

2026年4月20日 08:00 UTC · 装修服务商（装修工作室） → 业主（委托家庭）

[`requestRequestHandover`](../delivery/release/paths/renovations--contractId--handover.json#/post) · `ev:request-handover`

- **承接第 3 步**：装修服务商出具《开工确认》

装修服务商就《开工确认》对应的工程向业主提交《竣工交付申请》，请业主验收。申请截止时间为4月21日 08:00（UTC）。

##### 竣工交付申请

- 发起时间：2026年4月20日 08:00 UTC
- 截止时间：2026年4月21日 08:00 UTC（按「竣工交付申请自发起起 24 小时有效」自动核算）

> **协同待办**：待业主于2026年4月21日 08:00 UTC前接续竣工验收确认。

#### 5. 业主签发《竣工验收确认》

2026年4月20日 12:00 UTC · 业主（委托家庭） → 装修服务商（装修工作室）

[`confirmConfirmationHandover`](../delivery/release/paths/renovations--contractId--handover--confirmation.json#/post) · `ev:confirm-handover`

- **承接第 4 步**：装修服务商提交《竣工交付申请》

业主按《竣工交付申请》验收工程，向装修服务商签发《竣工验收确认》。本次验收通过的施工范围为整屋基础装修。

##### 竣工验收确认

- 确认时间：2026年4月20日 12:00 UTC
- 验收通过的施工范围：整屋基础装修

## 定制装修磋商

<a id="story-custom-design-custom-design-bidding"></a>

### 两轮定制设计后签约开工：定制装修磋商

**业务目标**：逐步核对两轮定制设计后签约开工：定制装修磋商中的单据流转、经办责任与履约依据。

#### 1. 委托设计方发出《装修方案征询》

2026年4月1日 09:00 UTC · 委托设计方（委托家庭） → 设计投标方（装修工作室）

[`openRfpDesignBrief`](../delivery/release/paths/houses--houseId--design-briefs.json#/post) · `ev:open-design-brief`

委托设计方（委托家庭）向设计投标方（装修工作室）发出《装修方案征询》，请为已登记房屋的厨房与卫生间提出翻新方案。征询截止时间为4月8日 09:00（UTC）。

##### 装修方案征询

- 发起时间：2026年4月1日 09:00 UTC
- 约定施工范围：厨房与卫生间翻新
- 截止时间：2026年4月8日 09:00 UTC（按「装修方案征询自发起起 168 小时有效」自动核算）

> **协同待办**：待设计投标方于2026年4月8日 09:00 UTC前接续装修方案提案。

#### 2. 设计投标方提交《装修方案提案》

2026年4月2日 08:00 UTC · 设计投标方（装修工作室） → 委托设计方（委托家庭）

[`proposeProposalDesign`](../delivery/release/paths/design-briefs--briefId--designs.json#/post) · `ev:propose-design`

- **承接第 1 步**：委托设计方发出《装修方案征询》

设计投标方响应《装修方案征询》，向委托设计方提交第一版《装修方案提案》。这一版只覆盖厨房翻新，有效至4月5日 08:00（UTC）。

##### 装修方案提案

- 方案轮次：1
- 发起时间：2026年4月2日 08:00 UTC
- 约定施工范围：厨房翻新
- 截止时间：2026年4月5日 08:00 UTC（按「装修方案提案自发起起 72 小时有效」自动核算）

> **协同待办**：待设计投标方接续装修方案提案。

#### 3. 设计投标方修订《装修方案提案》

2026年4月2日 16:00 UTC · 设计投标方（装修工作室） → 委托设计方（委托家庭）

[`proposeProposalDesign`](../delivery/release/paths/design-briefs--briefId--designs.json#/post) · `ev:propose-design`

- **承接第 1 步**：委托设计方发出《装修方案征询》
- **承接第 2 步**：设计投标方提交《装修方案提案》

设计投标方对照《装修方案征询》修订第一版提案，向委托设计方提交第二版《装修方案提案》。施工范围从厨房扩大到厨房与卫生间，提案有效至4月5日 16:00（UTC）。

##### 装修方案提案

- 方案轮次：2
- 发起时间：2026年4月2日 16:00 UTC
- 约定施工范围：厨房与卫生间翻新
- 截止时间：2026年4月5日 16:00 UTC（按「装修方案提案自发起起 72 小时有效」自动核算）

## 装修套餐选购

<a id="story-standard-package-package-offering"></a>

### 选用整屋基础装修套餐：装修套餐选购

**业务目标**：逐步核对选用整屋基础装修套餐：装修套餐选购中的单据流转、经办责任与履约依据。

#### 1. 套餐提供方提供《装修服务套餐》

2026年4月1日 09:00 UTC · 套餐提供方（装修工作室） → 套餐意向方（委托家庭）

[`proposeProposalPackage`](../delivery/release/paths/packages.json#/post) · `ev:propose-package`

套餐提供方（装修工作室）向套餐意向方（委托家庭）提供《装修服务套餐》，内容为整屋基础装修。套餐有效至4月8日 09:00（UTC）。

##### 装修服务套餐

- 套餐编号：standard\-flat
- 发起时间：2026年4月1日 09:00 UTC
- 约定施工范围：整屋基础装修
- 截止时间：2026年4月8日 09:00 UTC（按「装修服务套餐自发起起 168 小时有效」自动核算）
